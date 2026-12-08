import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { salvarUnidade } from "@/lib/salvarUnidade";

type Contexto = { params: Promise<{ id: string; unidadeId: string }> };

async function localizar({ params }: Contexto) {
  const { id, unidadeId } = await params;
  return prisma.unidadeEmpresa.findFirst({
    where: { id: unidadeId, empresaId: id },
    include: { _count: { select: { funcionarios: true, contratos: true } } },
  });
}

export async function PUT(req: Request, contexto: Contexto) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }
  const unidade = await localizar(contexto);
  if (!unidade) return Response.json({ error: "CNPJ não encontrado." }, { status: 404 });
  return salvarUnidade(unidade.empresaId, await req.json().catch(() => ({})), unidade.id);
}

/** Só sai se ninguém usa: senão os próximos documentos sairiam com o CNPJ errado. */
export async function DELETE(_req: Request, contexto: Contexto) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }
  const unidade = await localizar(contexto);
  if (!unidade) return Response.json({ error: "CNPJ não encontrado." }, { status: 404 });
  const { funcionarios, contratos } = unidade._count;
  if (funcionarios > 0 || contratos > 0) {
    return Response.json(
      {
        error: `Não dá para excluir: ${funcionarios} funcionário(s) e ${contratos} contrato(s) usam este CNPJ. Mude o CNPJ deles antes.`,
      },
      { status: 409 }
    );
  }
  await prisma.unidadeEmpresa.delete({ where: { id: unidade.id } });
  return Response.json({ ok: true });
}
