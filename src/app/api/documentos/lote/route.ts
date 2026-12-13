import { auth } from "@/auth";
import { bloqueioNaApi } from "@/lib/funcionalidadesServidor";
import { prisma } from "@/lib/prisma";
import { dataIsoParaUtc, hojeEmBrasilia } from "@/lib/formatadores";
import { listarDocumentosEmpresa } from "@/lib/documentosEmpresa";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { gerarDocumento, validarDadosDocumento } from "@/lib/gerarDocumento";

/** Por chamada. A tela manda os funcionários em grupos, pra nenhuma requisição estourar o tempo da hospedagem. */
const MAX_POR_CHAMADA = 5;

/**
 * Gera UM documento para alguns funcionários da mesma empresa. Os campos do
 * formulário e a data da assinatura valem para todos. Sem notificação aqui:
 * no fim do lote a tela chama /api/documentos/lote/concluir, que registra uma
 * atividade só (e um e-mail só).
 *
 * `validar: true` só confere os campos, sem gerar — a tela usa antes do
 * primeiro grupo, pra mostrar erro de preenchimento sem gerar nada.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const corpo = await req.json().catch(() => ({}));
  const empresaId: unknown = corpo.empresaId;
  const templateId: unknown = corpo.templateId;
  const funcionarioIds: unknown = corpo.funcionarioIds ?? [];

  if (typeof empresaId !== "string" || typeof templateId !== "string" || !Array.isArray(funcionarioIds)) {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }
  if (!podeAgirPelaEmpresa(session, empresaId)) {
    return Response.json({ error: "Empresa não encontrada." }, { status: 404 });
  }
  const bloqueio = await bloqueioNaApi(empresaId, (f) => f.trabalhista);
  if (bloqueio) return bloqueio;
  if (!corpo.validar && (funcionarioIds.length === 0 || funcionarioIds.length > MAX_POR_CHAMADA)) {
    return Response.json({ error: `Envie de 1 a ${MAX_POR_CHAMADA} funcionários por vez.` }, { status: 400 });
  }

  const dataAssinatura = dataIsoParaUtc(corpo.dataAssinatura ?? hojeEmBrasilia());
  if (!dataAssinatura) {
    return Response.json({ error: "Data da assinatura inválida." }, { status: 400 });
  }

  const liberado = (await listarDocumentosEmpresa(empresaId, "TRABALHISTA", { comBiblioteca: session.user.papel === "ADMIN" })).some((d) => d.id === templateId);
  const [empresa, template] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: empresaId } }),
    liberado ? prisma.templateDocumento.findUnique({ where: { id: templateId } }) : null,
  ]);
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });
  if (!template) return Response.json({ error: "Documento não disponível para esta empresa." }, { status: 404 });

  const validacao = validarDadosDocumento(template, corpo.dadosEntrada);
  if (!validacao.ok) {
    return Response.json({ error: validacao.erro, camposInvalidos: validacao.camposInvalidos }, { status: 400 });
  }
  if (corpo.validar) return Response.json({ ok: true });

  const ids = funcionarioIds.filter((id): id is string => typeof id === "string");
  const funcionarios = await prisma.funcionario.findMany({ where: { id: { in: ids }, empresaId, dataDesligamento: null } });
  const porId = new Map(funcionarios.map((f) => [f.id, f]));

  const usuarioNome = session.user.nome ?? session.user.email ?? null;
  const dataGeracao = new Date();
  const resultados = [];
  const ajustes = (corpo.ajustes ?? {}) as Record<string, unknown>;

  for (const id of ids) {
    const funcionario = porId.get(id);
    if (!funcionario) {
      resultados.push({ funcionarioId: id, ok: false, erro: "Funcionário não encontrado nesta empresa." });
      continue;
    }

    const r = await gerarDocumento({
      template,
      funcionario,
      empresa,
      dadosDocumento: validacao.dados,
      dataGeracao,
      dataAssinatura,
      usuarioId: session.user.id,
      usuarioNome,
      horarioAjustado: typeof ajustes[id] === "string" ? (ajustes[id] as string) : undefined,
    });
    if (r.ok) {
      await prisma.funcionario.update({
        where: { id },
        data: { statusDocumentacao: "COMPLETO", dataUltimaGeracao: dataGeracao },
      });
      resultados.push({ funcionarioId: id, ok: true, documentoId: r.documentoId });
    } else {
      resultados.push({ funcionarioId: id, ok: false, erro: r.erro });
    }
  }

  return Response.json({ resultados });
}
