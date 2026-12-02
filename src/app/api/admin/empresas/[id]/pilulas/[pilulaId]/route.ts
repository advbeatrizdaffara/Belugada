import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { LIMITE_TEXTO_PILULA } from "@/lib/pilulas";

type Contexto = { params: Promise<{ id: string; pilulaId: string }> };

/** Edita o texto ou liga/desliga uma pílula. */
export async function PATCH(req: Request, { params }: Contexto) {
  const session = await auth();
  if (session?.user.papel !== "ADMIN") return Response.json({ error: "Não autorizado" }, { status: 403 });
  const { id: empresaId, pilulaId } = await params;
  const corpo = await req.json().catch(() => ({}));

  const data: { texto?: string; ativa?: boolean } = {};
  if (typeof corpo.texto === "string") {
    const texto = corpo.texto.trim();
    if (!texto) return Response.json({ error: "A pílula não pode ficar vazia." }, { status: 400 });
    if (texto.length > LIMITE_TEXTO_PILULA) return Response.json({ error: `Use até ${LIMITE_TEXTO_PILULA} caracteres.` }, { status: 400 });
    data.texto = texto;
  }
  if (typeof corpo.ativa === "boolean") data.ativa = corpo.ativa;

  const { count } = await prisma.pilulaRegulamento.updateMany({ where: { id: pilulaId, empresaId }, data });
  if (count === 0) return Response.json({ error: "Pílula não encontrada." }, { status: 404 });
  return Response.json({ ok: true });
}

/** Apaga a pílula. O histórico de envios guarda uma cópia do texto. */
export async function DELETE(_req: Request, { params }: Contexto) {
  const session = await auth();
  if (session?.user.papel !== "ADMIN") return Response.json({ error: "Não autorizado" }, { status: 403 });
  const { id: empresaId, pilulaId } = await params;
  const { count } = await prisma.pilulaRegulamento.deleteMany({ where: { id: pilulaId, empresaId } });
  if (count === 0) return Response.json({ error: "Pílula não encontrada." }, { status: 404 });
  return Response.json({ ok: true });
}
