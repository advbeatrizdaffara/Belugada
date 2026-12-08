import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { carregarContrato, excluirContrato } from "@/lib/contratosServidor";
import { condicoesContratoSchema, condicoesParaBanco } from "@/lib/schemas/contratos";
import { mensagensPorCampo, primeiraMensagemDeErro } from "@/lib/schemas/comuns";
import { dataIsoParaUtc, formatarDataCurta } from "@/lib/formatadores";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { ROTULOS_SITUACAO } from "@/lib/contratos";

type Contexto = { params: Promise<{ id: string }> };

const ACOES = {
  assinar: "VIGENTE",
  encerrar: "ENCERRADO",
  rescindir: "RESCINDIDO",
  reativar: "VIGENTE",
} as const;

/**
 * Duas formas:
 * - { condicoes } edita objeto, valor, vigência e prazos;
 * - { acao, data } muda a situação: assinar (rascunho → vigente), encerrar,
 *   rescindir ou reativar.
 */
export async function PATCH(req: Request, { params }: Contexto) {
  const session = await auth();
  const { id } = await params;
  const contrato = await carregarContrato(session, id);
  if (!session || !contrato) return Response.json({ error: "Contrato não encontrado." }, { status: 404 });
  const corpo = await req.json().catch(() => ({}));

  if (typeof corpo.acao === "string") {
    const acao = corpo.acao as keyof typeof ACOES;
    if (!(acao in ACOES)) return Response.json({ error: "Ação inválida." }, { status: 400 });
    const data = corpo.data ? dataIsoParaUtc(corpo.data) : null;
    if ((acao === "assinar" || acao === "encerrar" || acao === "rescindir") && !data) {
      return Response.json({ error: "Informe a data.", campos: { data: "Informe a data." } }, { status: 400 });
    }
    const situacao = ACOES[acao];
    await prisma.contratoCivel.update({
      where: { id },
      data: {
        situacao,
        ...(acao === "assinar" ? { assinadoEm: data } : {}),
        ...(acao === "encerrar" || acao === "rescindir" ? { encerradoEm: data } : {}),
        ...(acao === "reativar" ? { encerradoEm: null } : {}),
      },
    });
    const quando = data ? ` em ${formatarDataCurta(data)}` : "";
    await registrarAtividade({
      tipo: "EDICAO",
      descricao: `Contrato com ${contrato.parte.nome} (${contrato.objeto}): ${
        acao === "assinar" ? `assinado${quando}` : `${ROTULOS_SITUACAO[situacao].toLowerCase()}${quando}`
      }.`,
      entidade: "ContratoCivel",
      entidadeId: id,
      empresaId: contrato.empresaId,
      usuarioId: session.user.id,
    });
    return Response.json({ ok: true });
  }

  const validado = condicoesContratoSchema.safeParse(corpo.condicoes ?? {});
  if (!validado.success) {
    return Response.json(
      { error: primeiraMensagemDeErro(validado.error), campos: mensagensPorCampo(validado.error) },
      { status: 400 }
    );
  }
  // CNPJ que assina: só muda quando a tela manda o campo
  let cnpj: { unidadeId: string | null } | undefined;
  if (typeof corpo.unidadeId === "string") {
    const unidadeId = corpo.unidadeId || null;
    if (unidadeId && !(await prisma.unidadeEmpresa.findFirst({ where: { id: unidadeId, empresaId: contrato.empresaId }, select: { id: true } }))) {
      return Response.json({ error: "CNPJ não encontrado nesta empresa." }, { status: 400 });
    }
    cnpj = { unidadeId };
  }
  await prisma.contratoCivel.update({ where: { id }, data: { ...condicoesParaBanco(validado.data), ...cnpj } });
  return Response.json({ ok: true });
}

/** Exclui o contrato e as minutas dele. */
export async function DELETE(_req: Request, { params }: Contexto) {
  const session = await auth();
  const { id } = await params;
  const contrato = await carregarContrato(session, id);
  if (!session || !contrato) return Response.json({ error: "Contrato não encontrado." }, { status: 404 });
  await excluirContrato(id);
  await registrarAtividade({
    tipo: "EXCLUSAO",
    descricao: `Contrato com ${contrato.parte.nome} excluído: ${contrato.objeto}.`,
    entidade: "ContratoCivel",
    entidadeId: id,
    empresaId: contrato.empresaId,
    usuarioId: session.user.id,
  });
  return Response.json({ ok: true });
}
