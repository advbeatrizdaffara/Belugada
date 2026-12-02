import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/** Passa a usar documentos da biblioteca nesta empresa, com a finalidade sugerida de cada um. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id: empresaId } = await params;
  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId }, select: { id: true } });
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });

  const corpo = await req.json();
  const ids: string[] = Array.isArray(corpo.templateIds)
    ? corpo.templateIds.filter((v: unknown) => typeof v === "string")
    : [];

  // empresaId null: nunca vincula o documento exclusivo de outro cliente.
  const templates = await prisma.templateDocumento.findMany({
    where: { id: { in: ids }, ativo: true, empresaId: null },
    select: { id: true, tipo: true, finalidade: true },
  });
  const vinculos = (tipo: "PADRAO" | "PERSONALIZADO") =>
    templates
      .filter((t) => t.tipo === tipo)
      .map((t) => ({ empresaId, templateId: t.id, finalidade: t.finalidade }));

  await prisma.$transaction([
    prisma.empresaTemplatePadrao.createMany({ data: vinculos("PADRAO"), skipDuplicates: true }),
    prisma.empresaTemplatePersonalizado.createMany({ data: vinculos("PERSONALIZADO"), skipDuplicates: true }),
  ]);

  return Response.json({ ok: true, adicionados: templates.length });
}
