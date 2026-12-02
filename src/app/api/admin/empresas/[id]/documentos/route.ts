import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { criarTemplateUpload } from "@/lib/criarTemplateUpload";

/** Envia um .docx exclusivo desta empresa (não aparece na biblioteca). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id: empresaId } = await params;
  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId }, select: { id: true } });
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });

  const r = await criarTemplateUpload(await req.formData(), empresaId);
  if (!r.ok) return Response.json({ error: r.erro }, { status: r.status });
  return Response.json({ template: r.template, variaveisDesconhecidas: r.desconhecidas }, { status: 201 });
}
