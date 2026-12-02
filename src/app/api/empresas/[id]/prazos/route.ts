import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { prazosEmpresaSchema } from "@/lib/schemas/prazos";
import { mensagensPorCampo, primeiraMensagemDeErro } from "@/lib/schemas/comuns";

/** Padrões de prazo da empresa: experiência e banco de horas geral. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const { id } = await params;
  if (!session || !podeAgirPelaEmpresa(session, id)) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const validacao = prazosEmpresaSchema.safeParse(await req.json().catch(() => ({})));
  if (!validacao.success) {
    return Response.json(
      { error: primeiraMensagemDeErro(validacao.error), camposInvalidos: mensagensPorCampo(validacao.error) },
      { status: 400 }
    );
  }

  const empresa = await prisma.empresa.update({ where: { id }, data: validacao.data }).catch(() => null);
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });
  return Response.json({ ok: true });
}
