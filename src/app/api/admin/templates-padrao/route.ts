import { auth } from "@/auth";
import { criarTemplateUpload } from "@/lib/criarTemplateUpload";

export async function POST(req: Request) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const r = await criarTemplateUpload(await req.formData(), null);
  if (!r.ok) return Response.json({ error: r.erro }, { status: r.status });
  return Response.json({ template: r.template, variaveisDesconhecidas: r.desconhecidas });
}
