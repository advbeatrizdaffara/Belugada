import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";

/** Link temporário (5 min) para baixar uma minuta de contrato. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return Response.json({ error: "Não autorizado" }, { status: 401 });
  const { id } = await params;
  const documento = await prisma.documentoContrato.findUnique({
    where: { id },
    select: { arquivo: true, contrato: { select: { empresaId: true } } },
  });
  if (!documento || !podeAgirPelaEmpresa(session, documento.contrato.empresaId)) {
    return Response.json({ error: "Documento não encontrado." }, { status: 404 });
  }
  const { data, error } = await supabaseAdmin.storage.from("documentos-gerados").createSignedUrl(documento.arquivo, 60 * 5);
  if (error || !data) return Response.json({ error: "Não foi possível gerar o link." }, { status: 500 });
  return Response.json({ url: data.signedUrl });
}
