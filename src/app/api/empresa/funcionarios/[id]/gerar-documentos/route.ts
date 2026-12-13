import { auth } from "@/auth";
import { bloqueioNaApi } from "@/lib/funcionalidadesServidor";
import { prisma } from "@/lib/prisma";
import { dataIsoParaUtc, hojeEmBrasilia } from "@/lib/formatadores";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { notificarPorEmail } from "@/lib/notificarPorEmail";
import { listarDocumentosEmpresa } from "@/lib/documentosEmpresa";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { gerarDocumento, validarDadosDocumento } from "@/lib/gerarDocumento";

interface TemplateRequisitado {
  templateId: string;
  dadosEntrada?: Record<string, unknown>;
}

interface Resultado {
  template: string;
  documentoId?: string;
  ok?: boolean;
  erro?: string;
  camposInvalidos?: Record<string, string>;
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id: funcionarioId } = await params;
  const corpo = await req.json();
  const templatesRequisitados: TemplateRequisitado[] = corpo.templates ?? [];

  // Uma data só pra todos os documentos desta geração; sem ela, hoje em Brasília
  // (new Date() em UTC viraria o dia seguinte depois das 21h).
  const dataAssinatura = dataIsoParaUtc(corpo.dataAssinatura ?? hojeEmBrasilia());
  if (!dataAssinatura) {
    return Response.json({ error: "Data da assinatura inválida." }, { status: 400 });
  }

  const funcionario = await prisma.funcionario.findUnique({ where: { id: funcionarioId } });
  if (!funcionario || !podeAgirPelaEmpresa(session, funcionario.empresaId)) {
    return Response.json({ error: "Funcionário não encontrado." }, { status: 404 });
  }
  const bloqueio = await bloqueioNaApi(funcionario.empresaId, (f) => f.trabalhista);
  if (bloqueio) return bloqueio;

  const empresa = await prisma.empresa.findUnique({ where: { id: funcionario.empresaId } });
  if (!empresa) {
    return Response.json({ error: "Empresa não encontrada." }, { status: 404 });
  }

  // Só o que está liberado pra esta empresa: sem isto, um id de template de
  // outro cliente seria gerado normalmente.
  // As pastas só organizam: dá para gerar qualquer combinação de documentos.
  const comBiblioteca = session.user.papel === "ADMIN";
  const documentosEmpresa = new Map(
    (await listarDocumentosEmpresa(empresa.id, "TRABALHISTA", { comBiblioteca })).map((d) => [d.id, d])
  );

  const usuarioId = session.user.id;
  const usuarioNome = session.user.nome ?? session.user.email ?? null;
  const dataGeracao = new Date();
  const resultados: Resultado[] = [];

  for (const { templateId, dadosEntrada } of templatesRequisitados) {
    const template = documentosEmpresa.has(templateId)
      ? await prisma.templateDocumento.findUnique({ where: { id: templateId } })
      : null;
    if (!template) {
      resultados.push({ template: "Documento", erro: "Documento não disponível para esta empresa." });
      continue;
    }

    const validacao = validarDadosDocumento(template, dadosEntrada);
    if (!validacao.ok) {
      resultados.push({ template: template.nome, erro: validacao.erro, camposInvalidos: validacao.camposInvalidos });
      continue;
    }

    const r = await gerarDocumento({
      template,
      funcionario,
      empresa,
      dadosDocumento: validacao.dados,
      dataGeracao,
      dataAssinatura,
      usuarioId,
      usuarioNome,
      horarioAjustado: typeof corpo.horarioAjustado === "string" ? corpo.horarioAjustado : undefined,
    });
    resultados.push(r.ok ? { template: template.nome, documentoId: r.documentoId, ok: true } : { template: template.nome, erro: r.erro });
  }

  const gerados = resultados.filter((r) => r.ok).map((r) => r.template);
  if (gerados.length > 0) {
    await prisma.funcionario.update({
      where: { id: funcionarioId },
      data: { statusDocumentacao: "COMPLETO", dataUltimaGeracao: dataGeracao },
    });

    const descricaoAtividade =
      gerados.length === 1
        ? `Documento "${gerados[0]}" gerado para ${funcionario.nomeCompleto}.`
        : `${gerados.length} documentos gerados para ${funcionario.nomeCompleto}: ${gerados.join(", ")}.`;

    await registrarAtividade({
      tipo: "GERACAO_DOCUMENTO",
      descricao: descricaoAtividade,
      entidade: "Funcionario",
      entidadeId: funcionarioId,
      empresaId: funcionario.empresaId,
      usuarioId: session.user.id,
    });
    await notificarPorEmail({ tipo: "GERACAO_DOCUMENTO", descricao: descricaoAtividade, empresaId: funcionario.empresaId });
  }

  return Response.json({ resultados });
}
