import { prisma } from "@/lib/prisma";
import { assinaturaValida } from "@/lib/pilulas";

/**
 * Descadastro das pílulas, chamado pelo botão da página /descadastro (POST de
 * formulário — um GET não muda nada, porque leitores de e-mail abrem links
 * sozinhos para verificar).
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const funcionarioId = String(form?.get("funcionarioId") ?? "");
  const assinatura = String(form?.get("assinatura") ?? "");
  const volta = new URL(`/descadastro/${encodeURIComponent(funcionarioId)}/${encodeURIComponent(assinatura)}`, req.url);

  if (!funcionarioId || !assinatura || !assinaturaValida(funcionarioId, assinatura)) {
    volta.searchParams.set("erro", "1");
    return Response.redirect(volta, 303);
  }

  await prisma.funcionario.updateMany({ where: { id: funcionarioId }, data: { pilulasDesativadas: true } });
  volta.searchParams.set("ok", "1");
  return Response.redirect(volta, 303);
}
