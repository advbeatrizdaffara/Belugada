import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { ATENDIMENTO, TIPOS_ATENDIMENTO } from "@/lib/tipoAtendimento";

const corpoSchema = z.object({
  tipo: z.enum(TIPOS_ATENDIMENTO),
  loginAcesso: z.string().trim().optional().default(""),
  senhaAcesso: z.string().optional().default(""),
});

/**
 * Troca o tipo de atendimento. Só "Usa o sistema" tem login do cliente: sair
 * dele bloqueia o acesso e derruba as sessões abertas; voltar reativa, ou cria
 * o login se a empresa nunca teve. Nenhum dado é apagado.
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }
  const { id } = await params;
  const validado = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!validado.success) return Response.json({ error: "Dados inválidos." }, { status: 400 });
  const { tipo, loginAcesso, senhaAcesso } = validado.data;

  const empresa = await prisma.empresa.findUnique({
    where: { id },
    select: { tipoAtendimento: true, usuarios: { where: { papel: "EMPRESA" }, select: { id: true } } },
  });
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });

  const usaSistema = tipo === "SISTEMA";
  const ids = empresa.usuarios.map((u) => u.id);
  const criarLogin = usaSistema && ids.length === 0;
  if (criarLogin && (!loginAcesso || !senhaAcesso)) {
    return Response.json({ error: "Informe o login e a senha de acesso da empresa." }, { status: 400 });
  }
  const senhaHash = criarLogin ? await bcrypt.hash(senhaAcesso, 10) : "";

  try {
    await prisma.$transaction(async (tx) => {
      await tx.empresa.update({ where: { id }, data: { tipoAtendimento: tipo } });
      if (criarLogin) {
        await tx.usuario.create({ data: { emailOuLogin: loginAcesso, senhaHash, papel: "EMPRESA", empresaId: id } });
        return;
      }
      await tx.usuario.updateMany({ where: { id: { in: ids } }, data: { ativo: usaSistema } });
      if (!usaSistema) {
        await tx.sessaoAtiva.updateMany({
          where: { usuarioId: { in: ids }, revogadaEm: null },
          data: { revogadaEm: new Date() },
        });
      }
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return Response.json({ error: "Este login já está em uso." }, { status: 409 });
    }
    console.error("Erro ao trocar o tipo de atendimento:", err);
    return Response.json({ error: "Erro ao salvar." }, { status: 500 });
  }

  if (tipo !== empresa.tipoAtendimento) {
    await registrarAtividade({
      tipo: "EDICAO",
      descricao: `Atendimento: ${ATENDIMENTO[tipo].rotulo}.`,
      entidade: "Empresa",
      entidadeId: id,
      empresaId: id,
      usuarioId: session.user.id,
    });
  }
  return Response.json({ tipo });
}
