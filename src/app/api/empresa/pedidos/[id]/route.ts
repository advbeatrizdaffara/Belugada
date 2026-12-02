import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { registrarAtividade } from "@/lib/registrarAtividade";

/** A empresa cancela o próprio pedido enquanto ninguém começou a trabalhar nele. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const empresaId = session?.user.papel === "EMPRESA" ? session.user.empresaId : null;
  if (!session || !empresaId) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id } = await params;
  const pedido = await prisma.pedidoDocumento.findFirst({ where: { id, empresaId }, select: { status: true, titulo: true } });
  if (!pedido) return Response.json({ error: "Pedido não encontrado." }, { status: 404 });
  if (pedido.status !== "ABERTO") {
    return Response.json({ error: "Este pedido já está com a assessoria e não pode mais ser cancelado por aqui." }, { status: 409 });
  }

  await prisma.pedidoDocumento.update({ where: { id }, data: { status: "CANCELADO" } });
  await registrarAtividade({
    tipo: "EDICAO",
    descricao: `Pedido de documento cancelado pela empresa: "${pedido.titulo}".`,
    entidade: "PedidoDocumento",
    entidadeId: id,
    empresaId,
    usuarioId: session.user.id,
  });
  return Response.json({ ok: true });
}
