import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { listarDocumentosEmpresa } from "@/lib/documentosEmpresa";
import { montarModeloParaPreencher } from "@/lib/modeloParaPreencher";
import { sanitizarNomeArquivo } from "@/lib/sanitizarNomeArquivo";
import { TIPO_DOCX_GERADO } from "@/lib/gerarDocumento";

/**
 * Um modelo da empresa em Word, com os dados dela preenchidos e o restante em
 * XXXXX grifado, para o cliente completar. Nada é gravado.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id } = await params;
  const busca = new URL(req.url).searchParams;
  const templateId = busca.get("templateId");
  const natureza = busca.get("natureza") === "CIVEL" ? "CIVEL" : "TRABALHISTA";

  const empresa = await prisma.empresa.findUnique({ where: { id } });
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });

  const liberados = await listarDocumentosEmpresa(id, natureza);
  if (!liberados.some((d) => d.id === templateId)) {
    return Response.json({ error: "Documento não liberado para esta empresa." }, { status: 404 });
  }
  const template = await prisma.templateDocumento.findUniqueOrThrow({ where: { id: templateId! } });

  const montado = await montarModeloParaPreencher(template, empresa);
  if (!montado.ok) return Response.json({ error: montado.erro }, { status: 500 });

  return new Response(new Uint8Array(montado.buffer), {
    headers: {
      "Content-Type": TIPO_DOCX_GERADO,
      "Content-Disposition": `attachment; filename="${sanitizarNomeArquivo(template.nome) || "modelo"}.docx"`,
      "Cache-Control": "no-store",
    },
  });
}
