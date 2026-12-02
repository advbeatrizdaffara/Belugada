import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { dataIsoParaUtc } from "@/lib/formatadores";
import { LIMITE_MOTIVO_AFASTAMENTO } from "@/lib/afastamento";

type Contexto = { params: Promise<{ id: string }> };

async function carregar(id: string) {
  return prisma.funcionario.findUnique({
    where: { id },
    select: { id: true, empresaId: true, nomeCompleto: true, afastadoDesde: true, dataDesligamento: true },
  });
}

/** Registra ou atualiza o afastamento (contrato suspenso) e a data prevista de retorno. */
export async function PUT(req: Request, { params }: Contexto) {
  const session = await auth();
  const { id } = await params;
  const funcionario = await carregar(id);
  if (!session || !funcionario || !podeAgirPelaEmpresa(session, funcionario.empresaId)) {
    return Response.json({ error: "Funcionário não encontrado." }, { status: 404 });
  }
  if (funcionario.dataDesligamento) {
    return Response.json({ error: "Funcionário desligado não pode ser afastado." }, { status: 400 });
  }

  const corpo = await req.json().catch(() => ({}));
  const motivo = typeof corpo.motivo === "string" ? corpo.motivo.trim() : "";
  const desde = dataIsoParaUtc(corpo.afastadoDesde);
  const retorno = corpo.retornoPrevisto ? dataIsoParaUtc(corpo.retornoPrevisto) : null;
  const campos: Record<string, string> = {};
  if (!motivo) campos.motivo = "Informe o motivo do afastamento.";
  else if (motivo.length > LIMITE_MOTIVO_AFASTAMENTO) campos.motivo = `Use até ${LIMITE_MOTIVO_AFASTAMENTO} caracteres.`;
  if (!desde) campos.afastadoDesde = "Informe a data de início.";
  if (corpo.retornoPrevisto && !retorno) campos.retornoPrevisto = "Data de retorno inválida.";
  if (desde && retorno && retorno <= desde) campos.retornoPrevisto = "O retorno precisa ser depois do início.";
  if (Object.keys(campos).length > 0) {
    return Response.json({ error: Object.values(campos)[0], camposInvalidos: campos }, { status: 400 });
  }

  await prisma.funcionario.update({
    where: { id },
    data: { afastadoDesde: desde, retornoPrevisto: retorno, motivoAfastamento: motivo },
  });
  if (!funcionario.afastadoDesde) {
    await registrarAtividade({
      tipo: "EDICAO",
      descricao: `${funcionario.nomeCompleto} foi afastado(a): ${motivo}.`,
      entidade: "Funcionario",
      entidadeId: id,
      empresaId: funcionario.empresaId,
      usuarioId: session.user.id,
    });
  }
  return Response.json({ ok: true });
}

/** Encerra o afastamento: a pessoa voltou ao trabalho. */
export async function DELETE(_req: Request, { params }: Contexto) {
  const session = await auth();
  const { id } = await params;
  const funcionario = await carregar(id);
  if (!session || !funcionario || !podeAgirPelaEmpresa(session, funcionario.empresaId)) {
    return Response.json({ error: "Funcionário não encontrado." }, { status: 404 });
  }
  if (!funcionario.afastadoDesde) return Response.json({ ok: true });

  await prisma.funcionario.update({
    where: { id },
    data: { afastadoDesde: null, retornoPrevisto: null, motivoAfastamento: null },
  });
  await registrarAtividade({
    tipo: "EDICAO",
    descricao: `${funcionario.nomeCompleto} voltou do afastamento.`,
    entidade: "Funcionario",
    entidadeId: id,
    empresaId: funcionario.empresaId,
    usuarioId: session.user.id,
  });
  return Response.json({ ok: true });
}
