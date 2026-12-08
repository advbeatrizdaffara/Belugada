import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { lerFuncionalidades } from "@/lib/funcionalidadesServidor";
import { empresaDaSessao, excluirContrato, gerarDocumentoContrato } from "@/lib/contratosServidor";
import { condicoesContratoSchema, condicoesParaBanco } from "@/lib/schemas/contratos";
import { mensagensPorCampo, primeiraMensagemDeErro } from "@/lib/schemas/comuns";
import { dataIsoParaUtc } from "@/lib/formatadores";
import { registrarAtividade } from "@/lib/registrarAtividade";

/**
 * Cria um contrato cível.
 * - origem MODELO (geração): nasce como rascunho e já sai com a minuta gerada
 *   a partir do modelo escolhido. Se a minuta falhar, nada fica gravado.
 * - origem CADASTRADO (gestão): contrato feito fora, registrado só para
 *   acompanhar os prazos. Nasce vigente, sem arquivo nenhum.
 */
export async function POST(req: Request) {
  const session = await auth();
  const corpo = await req.json().catch(() => ({}));
  const empresaId = empresaDaSessao(session, corpo.empresaId);
  if (!session || !empresaId) return Response.json({ error: "Não autorizado" }, { status: 403 });

  const origem = corpo.origem === "CADASTRADO" ? "CADASTRADO" : "MODELO";
  const funcionalidades = await lerFuncionalidades(empresaId);
  if (origem === "MODELO" ? !funcionalidades.geracaoCivel : !funcionalidades.gestaoCivel) {
    return Response.json({ error: "Esta funcionalidade não está contratada para a empresa." }, { status: 403 });
  }

  const parte = typeof corpo.parteId === "string"
    ? await prisma.parteContrato.findFirst({ where: { id: corpo.parteId, empresaId } })
    : null;
  if (!parte) return Response.json({ error: "Escolha com quem é o contrato.", campos: { parteId: "Escolha a parte." } }, { status: 400 });

  const unidadeId = typeof corpo.unidadeId === "string" && corpo.unidadeId ? corpo.unidadeId : null;
  if (unidadeId && !(await prisma.unidadeEmpresa.findFirst({ where: { id: unidadeId, empresaId }, select: { id: true } }))) {
    return Response.json({ error: "CNPJ não encontrado nesta empresa." }, { status: 400 });
  }

  const validado = condicoesContratoSchema.safeParse(corpo.condicoes ?? {});
  if (!validado.success) {
    return Response.json(
      { error: primeiraMensagemDeErro(validado.error), campos: mensagensPorCampo(validado.error) },
      { status: 400 }
    );
  }
  const assinadoEm = origem === "CADASTRADO" && corpo.assinadoEm ? dataIsoParaUtc(corpo.assinadoEm) : null;
  if (origem === "CADASTRADO" && corpo.assinadoEm && !assinadoEm) {
    return Response.json({ error: "Data de assinatura inválida.", campos: { assinadoEm: "Data inválida." } }, { status: 400 });
  }
  const dataAssinatura = origem === "MODELO" ? dataIsoParaUtc(corpo.dataAssinatura) ?? new Date() : null;
  if (origem === "MODELO" && typeof corpo.templateId !== "string") {
    return Response.json({ error: "Escolha o modelo do contrato." }, { status: 400 });
  }

  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId } });
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });

  const contrato = await prisma.contratoCivel.create({
    data: {
      empresaId,
      parteId: parte.id,
      unidadeId,
      origem,
      situacao: origem === "CADASTRADO" ? "VIGENTE" : "RASCUNHO",
      assinadoEm,
      ...condicoesParaBanco(validado.data),
    },
    include: { parte: true },
  });

  if (origem === "MODELO") {
    const gerado = await gerarDocumentoContrato({
      contrato,
      empresa,
      templateId: corpo.templateId,
      dadosDocumento: corpo.dadosDocumento,
      dataAssinatura: dataAssinatura!,
      usuarioId: session.user.id,
      comBiblioteca: session.user.papel === "ADMIN",
    });
    if (!gerado.ok) {
      await excluirContrato(contrato.id);
      return Response.json({ error: gerado.erro, camposDocumento: gerado.campos }, { status: 400 });
    }
  }

  await registrarAtividade({
    tipo: origem === "MODELO" ? "GERACAO_DOCUMENTO" : "CRIACAO",
    descricao:
      origem === "MODELO"
        ? `Contrato gerado com ${parte.nome}: ${contrato.objeto}.`
        : `Contrato com ${parte.nome} cadastrado para acompanhamento: ${contrato.objeto}.`,
    entidade: "ContratoCivel",
    entidadeId: contrato.id,
    empresaId,
    usuarioId: session.user.id,
  });

  return Response.json({ contratoId: contrato.id }, { status: 201 });
}
