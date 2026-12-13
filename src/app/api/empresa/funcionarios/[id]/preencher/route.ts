import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { CAMPOS_PREENCHIVEIS } from "@/lib/camposPreenchiveis";

/** Completa um dado de texto do cadastro, direto da tela de geração em lote. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return Response.json({ error: "Não autorizado" }, { status: 403 });

  const { id } = await params;
  const funcionario = await prisma.funcionario.findUnique({ where: { id }, select: { empresaId: true } });
  if (!funcionario || !podeAgirPelaEmpresa(session, funcionario.empresaId)) {
    return Response.json({ error: "Funcionário não encontrado." }, { status: 404 });
  }

  const corpo = await req.json().catch(() => ({}));
  const campo = typeof corpo.campo === "string" ? corpo.campo : "";
  const valor = typeof corpo.valor === "string" ? corpo.valor.trim().slice(0, 200) : "";
  if (!CAMPOS_PREENCHIVEIS.has(campo) || !valor) {
    return Response.json({ error: "Dado inválido." }, { status: 400 });
  }

  await prisma.funcionario.update({ where: { id }, data: { [campo]: campo === "uf" ? valor.toUpperCase() : valor } });
  return Response.json({ ok: true });
}
