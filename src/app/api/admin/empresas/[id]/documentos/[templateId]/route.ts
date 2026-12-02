import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ehFinalidade } from "@/lib/finalidadeDocumento";

type Contexto = { params: Promise<{ id: string; templateId: string }> };

/** Muda a finalidade do documento só nesta empresa. */
export async function PATCH(req: Request, { params }: Contexto) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id: empresaId, templateId } = await params;
  const { finalidade } = await req.json();
  if (!ehFinalidade(finalidade)) return Response.json({ error: "Finalidade inválida." }, { status: 400 });

  const resultados = await prisma.$transaction([
    prisma.empresaTemplatePadrao.updateMany({ where: { empresaId, templateId }, data: { finalidade } }),
    prisma.empresaTemplatePersonalizado.updateMany({ where: { empresaId, templateId }, data: { finalidade } }),
    prisma.templateDocumento.updateMany({ where: { id: templateId, empresaId }, data: { finalidade } }),
  ]);
  if (resultados.every((r) => r.count === 0)) {
    return Response.json({ error: "Documento não encontrado nesta empresa." }, { status: 404 });
  }

  return Response.json({ ok: true });
}

/** Tira o documento desta empresa. Exclusivo é arquivado; o da biblioteca só perde o vínculo. */
export async function DELETE(_req: Request, { params }: Contexto) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id: empresaId, templateId } = await params;
  const resultados = await prisma.$transaction([
    prisma.empresaTemplatePadrao.deleteMany({ where: { empresaId, templateId } }),
    prisma.empresaTemplatePersonalizado.deleteMany({ where: { empresaId, templateId } }),
    prisma.templateDocumento.updateMany({ where: { id: templateId, empresaId }, data: { ativo: false } }),
  ]);
  if (resultados.every((r) => r.count === 0)) {
    return Response.json({ error: "Documento não encontrado nesta empresa." }, { status: 404 });
  }

  return Response.json({ ok: true });
}
