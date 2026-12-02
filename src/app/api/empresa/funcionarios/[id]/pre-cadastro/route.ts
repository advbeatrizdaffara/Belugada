import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { registrarAtividade } from "@/lib/registrarAtividade";
import {
  DIAS_VALIDADE_PRE_CADASTRO,
  gerarTokenPreCadastro,
  preCadastroParaFuncionario,
  preCadastroSchema,
} from "@/lib/preCadastro";

type Contexto = { params: Promise<{ id: string }> };

async function carregar(id: string) {
  return prisma.funcionario.findUnique({ where: { id }, select: { id: true, empresaId: true, nomeCompleto: true } });
}

/**
 * Gera um link novo de pré-cadastro. Links anteriores ainda abertos deixam de
 * valer (só o mais recente funciona). O token só volta nesta resposta.
 */
export async function POST(req: Request, { params }: Contexto) {
  const session = await auth();
  const { id } = await params;
  const funcionario = await carregar(id);
  if (!session || !funcionario || !podeAgirPelaEmpresa(session, funcionario.empresaId)) {
    return Response.json({ error: "Funcionário não encontrado." }, { status: 404 });
  }

  const { token, tokenHash } = gerarTokenPreCadastro();
  const expiraEm = new Date(Date.now() + DIAS_VALIDADE_PRE_CADASTRO * 86_400_000);

  await prisma.$transaction([
    prisma.convitePreCadastro.updateMany({
      where: { funcionarioId: id, status: "ABERTO" },
      data: { expiraEm: new Date() },
    }),
    prisma.convitePreCadastro.create({ data: { funcionarioId: id, tokenHash, expiraEm } }),
  ]);

  const origem = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  return Response.json({ link: `${origem}/pre-cadastro/${token}`, expiraEm: expiraEm.toISOString() }, { status: 201 });
}

/** O DP aprova (aplica no cadastro) ou recusa a resposta mais recente do funcionário. */
export async function PATCH(req: Request, { params }: Contexto) {
  const session = await auth();
  const { id } = await params;
  const funcionario = await carregar(id);
  if (!session || !funcionario || !podeAgirPelaEmpresa(session, funcionario.empresaId)) {
    return Response.json({ error: "Funcionário não encontrado." }, { status: 404 });
  }

  const { acao } = await req.json().catch(() => ({}));
  if (acao !== "aprovar" && acao !== "recusar") return Response.json({ error: "Ação inválida." }, { status: 400 });

  const convite = await prisma.convitePreCadastro.findFirst({
    where: { funcionarioId: id, status: "RESPONDIDO" },
    orderBy: { respondidoEm: "desc" },
  });
  if (!convite) return Response.json({ error: "Não há pré-cadastro aguardando revisão." }, { status: 404 });

  if (acao === "recusar") {
    await prisma.convitePreCadastro.update({ where: { id: convite.id }, data: { status: "RECUSADO" } });
    return Response.json({ ok: true });
  }

  const validacao = preCadastroSchema.safeParse(convite.dados);
  if (!validacao.success) {
    return Response.json({ error: "Os dados enviados não passaram na conferência. Gere um novo link." }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.funcionario.update({ where: { id }, data: preCadastroParaFuncionario(validacao.data) }),
    prisma.convitePreCadastro.update({ where: { id: convite.id }, data: { status: "APROVADO" } }),
  ]);
  await registrarAtividade({
    tipo: "EDICAO",
    descricao: `Pré-cadastro de ${funcionario.nomeCompleto} aprovado e aplicado ao cadastro.`,
    entidade: "Funcionario",
    entidadeId: id,
    empresaId: funcionario.empresaId,
    usuarioId: session.user.id,
  });
  return Response.json({ ok: true });
}
