import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { notificarPorEmail } from "@/lib/notificarPorEmail";
import { ehStatusPedido, LIMITES_PEDIDO, ROTULOS_STATUS_PEDIDO } from "@/lib/pedidos";

/** O admin atualiza o andamento do pedido e, se quiser, escreve uma resposta para a empresa. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id } = await params;
  const corpo = await req.json().catch(() => ({}));
  const status: unknown = corpo.status;
  if (!ehStatusPedido(status)) return Response.json({ error: "Andamento inválido." }, { status: 400 });
  const resposta = typeof corpo.resposta === "string" ? corpo.resposta.trim() : "";
  if (resposta.length > LIMITES_PEDIDO.resposta) {
    return Response.json({ error: `A resposta pode ter até ${LIMITES_PEDIDO.resposta} caracteres.` }, { status: 400 });
  }

  const anterior = await prisma.pedidoDocumento.findUnique({ where: { id }, select: { status: true, titulo: true, empresaId: true } });
  if (!anterior) return Response.json({ error: "Pedido não encontrado." }, { status: 404 });

  await prisma.pedidoDocumento.update({ where: { id }, data: { status, resposta: resposta || null } });

  if (anterior.status !== status) {
    const descricao = `Pedido "${anterior.titulo}": ${ROTULOS_STATUS_PEDIDO[status].toLowerCase()}.${resposta ? ` ${resposta}` : ""}`;
    await registrarAtividade({
      tipo: "EDICAO",
      descricao,
      entidade: "PedidoDocumento",
      entidadeId: id,
      empresaId: anterior.empresaId,
      usuarioId: session.user.id,
    });
    await notificarPorEmail({ tipo: "EDICAO", descricao, empresaId: anterior.empresaId });
  }

  return Response.json({ ok: true });
}
