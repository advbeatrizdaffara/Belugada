import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { salvarUnidade } from "@/lib/salvarUnidade";

/** Cadastra mais um CNPJ (filial ou segundo CNPJ) na empresa. Só a equipe. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }
  const { id } = await params;
  const empresa = await prisma.empresa.findUnique({ where: { id }, select: { id: true } });
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });
  return salvarUnidade(id, await req.json().catch(() => ({})));
}
