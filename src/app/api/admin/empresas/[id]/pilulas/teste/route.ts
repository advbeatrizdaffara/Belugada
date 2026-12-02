import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { enviarTexto } from "@/lib/pilulas";

/** Manda uma pílula de exemplo só para o e-mail do admin logado — para ver como chega. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (session?.user.papel !== "ADMIN") return Response.json({ error: "Não autorizado" }, { status: 403 });
  const { id: empresaId } = await params;
  const { pilulaId } = await req.json().catch(() => ({}));

  const email = session.user.email ?? "";
  if (!/\S+@\S+\.\S+/.test(email)) {
    return Response.json({ error: "Seu login não é um e-mail, então não há para onde mandar o teste." }, { status: 400 });
  }

  const [empresa, pilula] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: empresaId }, select: { razaoSocial: true, nomeFantasia: true } }),
    prisma.pilulaRegulamento.findFirst({ where: { empresaId, ...(typeof pilulaId === "string" ? { id: pilulaId } : {}) } }),
  ]);
  if (!empresa || !pilula) return Response.json({ error: "Cadastre uma pílula antes de testar." }, { status: 404 });

  // id do admin no lugar do funcionário: o link de descadastro do teste não afeta ninguém
  const falhas = await enviarTexto(pilula.texto, empresa.nomeFantasia || empresa.razaoSocial, [{ id: `teste-${session.user.id}`, email }]);
  if (falhas > 0) return Response.json({ error: "O provedor de e-mail recusou o envio. Veja se o domínio já está verificado." }, { status: 502 });
  return Response.json({ ok: true, para: email });
}
