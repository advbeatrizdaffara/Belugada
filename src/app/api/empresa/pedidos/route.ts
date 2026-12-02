import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { notificarPorEmail } from "@/lib/notificarPorEmail";
import { LIMITES_PEDIDO } from "@/lib/pedidos";

/** A empresa pede um documento personalizado à assessoria. */
export async function POST(req: Request) {
  const session = await auth();
  const empresaId = session?.user.papel === "EMPRESA" ? session.user.empresaId : null;
  if (!session || !empresaId) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const corpo = await req.json().catch(() => ({}));
  const titulo = typeof corpo.titulo === "string" ? corpo.titulo.trim() : "";
  const descricao = typeof corpo.descricao === "string" ? corpo.descricao.trim() : "";
  const campos: Record<string, string> = {};
  if (titulo.length < 3) campos.titulo = "Diga em poucas palavras qual documento precisa.";
  else if (titulo.length > LIMITES_PEDIDO.titulo) campos.titulo = `Use até ${LIMITES_PEDIDO.titulo} caracteres.`;
  if (descricao.length < 10) campos.descricao = "Conte um pouco do caso para a assessoria entender o que precisa.";
  else if (descricao.length > LIMITES_PEDIDO.descricao) campos.descricao = `Use até ${LIMITES_PEDIDO.descricao} caracteres.`;
  if (Object.keys(campos).length > 0) {
    return Response.json({ error: Object.values(campos)[0], campos }, { status: 400 });
  }

  const pedido = await prisma.pedidoDocumento.create({
    data: { empresaId, usuarioId: session.user.id, titulo, descricao },
    select: { id: true },
  });

  const descricaoAtividade = `Novo pedido de documento: "${titulo}".`;
  await registrarAtividade({
    tipo: "CRIACAO",
    descricao: descricaoAtividade,
    entidade: "PedidoDocumento",
    entidadeId: pedido.id,
    empresaId,
    usuarioId: session.user.id,
  });
  await notificarPorEmail({ tipo: "CRIACAO", descricao: descricaoAtividade, empresaId });

  return Response.json({ pedidoId: pedido.id }, { status: 201 });
}
