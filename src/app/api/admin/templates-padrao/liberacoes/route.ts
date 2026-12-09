import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const soTextos = (valor: unknown): string[] =>
  Array.isArray(valor) ? valor.filter((v): v is string => typeof v === "string") : [];

/**
 * Libera e retira modelos da biblioteca de várias empresas de uma vez. Só mexe
 * no que vier em `adicionar` e `remover`: as demais empresas ficam como estão.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const corpo = await req.json().catch(() => ({}));
  const remover = soTextos(corpo.remover);

  // empresaId null: nunca vincula o documento exclusivo de um cliente.
  const [templates, empresas] = await Promise.all([
    prisma.templateDocumento.findMany({
      where: { id: { in: soTextos(corpo.templateIds) }, ativo: true, empresaId: null },
      select: { id: true, tipo: true },
    }),
    prisma.empresa.findMany({ where: { id: { in: soTextos(corpo.adicionar) } }, select: { id: true } }),
  ]);
  if (templates.length === 0) {
    return Response.json({ error: "Modelo não encontrado na biblioteca." }, { status: 404 });
  }

  const vinculos = (tipo: "PADRAO" | "PERSONALIZADO") =>
    templates
      .filter((t) => t.tipo === tipo)
      .flatMap((t) => empresas.map((e) => ({ empresaId: e.id, templateId: t.id })));
  const retirar = { templateId: { in: templates.map((t) => t.id) }, empresaId: { in: remover } };

  await prisma.$transaction([
    prisma.empresaTemplatePadrao.deleteMany({ where: retirar }),
    prisma.empresaTemplatePersonalizado.deleteMany({ where: retirar }),
    prisma.empresaTemplatePadrao.createMany({ data: vinculos("PADRAO"), skipDuplicates: true }),
    prisma.empresaTemplatePersonalizado.createMany({ data: vinculos("PERSONALIZADO"), skipDuplicates: true }),
  ]);

  return Response.json({ ok: true });
}
