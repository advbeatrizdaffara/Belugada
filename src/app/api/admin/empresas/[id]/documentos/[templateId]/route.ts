import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { lerPastaId } from "@/lib/pastaValida";

type Contexto = { params: Promise<{ id: string; templateId: string }> };

/**
 * Move de pasta um documento EXCLUSIVO desta empresa. Documento da biblioteca
 * muda de pasta na própria biblioteca (a pasta vale para todos os clientes).
 */
export async function PATCH(req: Request, { params }: Contexto) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id: empresaId, templateId } = await params;
  const pasta = await lerPastaId((await req.json().catch(() => ({}))).pastaId);
  if (!pasta.ok || pasta.pastaId === undefined) {
    return Response.json({ error: "Pasta não encontrada." }, { status: 400 });
  }

  const { count } = await prisma.templateDocumento.updateMany({
    where: { id: templateId, empresaId },
    data: { pastaId: pasta.pastaId },
  });
  if (count === 0) {
    return Response.json(
      { error: "Só documentos exclusivos mudam de pasta aqui; os da biblioteca mudam na biblioteca." },
      { status: 404 }
    );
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
