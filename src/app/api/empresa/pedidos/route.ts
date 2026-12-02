import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { notificarPorEmail } from "@/lib/notificarPorEmail";
import { LIMITES_PEDIDO } from "@/lib/pedidos";
import { bloqueioNaApi } from "@/lib/funcionalidadesServidor";
import { dataIsoParaUtc } from "@/lib/formatadores";

/**
 * A empresa pede à assessoria um documento personalizado (trabalhista) ou um
 * contrato personalizado (cível). Os dois tipos ficam em filas separadas.
 */
export async function POST(req: Request) {
  const session = await auth();
  const empresaId = session?.user.papel === "EMPRESA" ? session.user.empresaId : null;
  if (!session || !empresaId) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const corpo = await req.json().catch(() => ({}));
  const civel = corpo.natureza === "CIVEL";
  const bloqueio = await bloqueioNaApi(empresaId, (f) => (civel ? f.geracaoCivel : f.trabalhista));
  if (bloqueio) return bloqueio;
  const parteNome = civel && typeof corpo.parteNome === "string" ? corpo.parteNome.trim() : "";
  const prazoDesejado = civel && corpo.prazoDesejado ? dataIsoParaUtc(corpo.prazoDesejado) : null;
  const titulo = typeof corpo.titulo === "string" ? corpo.titulo.trim() : "";
  const descricao = typeof corpo.descricao === "string" ? corpo.descricao.trim() : "";
  const campos: Record<string, string> = {};
  if (titulo.length < 3) campos.titulo = "Diga em poucas palavras qual documento precisa.";
  else if (titulo.length > LIMITES_PEDIDO.titulo) campos.titulo = `Use até ${LIMITES_PEDIDO.titulo} caracteres.`;
  if (descricao.length < 10) campos.descricao = "Conte um pouco do caso para a assessoria entender o que precisa.";
  else if (descricao.length > LIMITES_PEDIDO.descricao) campos.descricao = `Use até ${LIMITES_PEDIDO.descricao} caracteres.`;
  if (parteNome.length > LIMITES_PEDIDO.titulo) campos.parteNome = `Use até ${LIMITES_PEDIDO.titulo} caracteres.`;
  if (civel && corpo.prazoDesejado && !prazoDesejado) campos.prazoDesejado = "Data inválida.";
  if (Object.keys(campos).length > 0) {
    return Response.json({ error: Object.values(campos)[0], campos }, { status: 400 });
  }

  const pedido = await prisma.pedidoDocumento.create({
    data: {
      empresaId,
      usuarioId: session.user.id,
      titulo,
      descricao,
      natureza: civel ? "CIVEL" : "TRABALHISTA",
      parteNome: parteNome || null,
      prazoDesejado,
    },
    select: { id: true },
  });

  const descricaoAtividade = civel ? `Novo pedido de contrato: "${titulo}".` : `Novo pedido de documento: "${titulo}".`;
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
