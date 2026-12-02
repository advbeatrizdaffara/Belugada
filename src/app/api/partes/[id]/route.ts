import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { parteParaBanco, parteSchema } from "@/lib/schemas/contratos";
import { mensagensPorCampo, primeiraMensagemDeErro } from "@/lib/schemas/comuns";
import { registrarAtividade } from "@/lib/registrarAtividade";

type Contexto = { params: Promise<{ id: string }> };

async function carregar(id: string) {
  return prisma.parteContrato.findUnique({
    where: { id },
    select: { id: true, empresaId: true, nome: true, _count: { select: { contratos: true } } },
  });
}

/** Atualiza os dados da parte. Contratos já gerados não mudam (a minuta é um retrato). */
export async function PATCH(req: Request, { params }: Contexto) {
  const session = await auth();
  const { id } = await params;
  const parte = await carregar(id);
  if (!session || !parte || !podeAgirPelaEmpresa(session, parte.empresaId)) {
    return Response.json({ error: "Parte não encontrada." }, { status: 404 });
  }
  const validado = parteSchema.safeParse(await req.json().catch(() => ({})));
  if (!validado.success) {
    return Response.json(
      { error: primeiraMensagemDeErro(validado.error), campos: mensagensPorCampo(validado.error) },
      { status: 400 }
    );
  }
  try {
    await prisma.parteContrato.update({ where: { id }, data: parteParaBanco(validado.data) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return Response.json({ error: "Já existe outra parte com este documento.", campos: { documento: "Já cadastrado nesta empresa." } }, { status: 409 });
    }
    throw err;
  }
  return Response.json({ ok: true });
}

/** Apaga a parte — só se não tiver contrato. */
export async function DELETE(_req: Request, { params }: Contexto) {
  const session = await auth();
  const { id } = await params;
  const parte = await carregar(id);
  if (!session || !parte || !podeAgirPelaEmpresa(session, parte.empresaId)) {
    return Response.json({ error: "Parte não encontrada." }, { status: 404 });
  }
  if (parte._count.contratos > 0) {
    return Response.json({ error: "Esta parte tem contratos. Exclua os contratos antes." }, { status: 409 });
  }
  await prisma.parteContrato.delete({ where: { id } });
  await registrarAtividade({
    tipo: "EXCLUSAO",
    descricao: `${parte.nome} excluído(a) de Clientes e prestadores.`,
    entidade: "ParteContrato",
    entidadeId: id,
    empresaId: parte.empresaId,
    usuarioId: session.user.id,
  });
  return Response.json({ ok: true });
}
