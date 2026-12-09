import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const MAX_NOME = 60;
type Contexto = { params: Promise<{ id: string }> };

/** Renomeia a pasta. */
export async function PATCH(req: Request, { params }: Contexto) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }
  const { id } = await params;
  const bruto = (await req.json().catch(() => ({}))).nome;
  const nome = typeof bruto === "string" ? bruto.trim().replace(/\s+/g, " ") : "";
  if (!nome) return Response.json({ error: "Dê um nome para a pasta." }, { status: 400 });
  if (nome.length > MAX_NOME) return Response.json({ error: `Use até ${MAX_NOME} caracteres.` }, { status: 400 });

  const atual = await prisma.pastaDocumento.findUnique({ where: { id }, select: { natureza: true, paiId: true } });
  if (!atual) return Response.json({ error: "Pasta não encontrada." }, { status: 404 });
  const conflito = await prisma.pastaDocumento.findFirst({
    where: { natureza: atual.natureza, paiId: atual.paiId, nome: { equals: nome, mode: "insensitive" }, NOT: { id } },
  });
  if (conflito) return Response.json({ error: "Já existe uma pasta com esse nome." }, { status: 409 });

  const { count } = await prisma.pastaDocumento.updateMany({ where: { id }, data: { nome } });
  if (count === 0) return Response.json({ error: "Pasta não encontrada." }, { status: 404 });
  return Response.json({ ok: true });
}

/** Apaga a pasta e as subpastas. Os documentos não são apagados: vão para "Sem pasta". */
export async function DELETE(_req: Request, { params }: Contexto) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }
  const { id } = await params;
  const { count } = await prisma.pastaDocumento.deleteMany({ where: { id } });
  if (count === 0) return Response.json({ error: "Pasta não encontrada." }, { status: 404 });
  return Response.json({ ok: true });
}
