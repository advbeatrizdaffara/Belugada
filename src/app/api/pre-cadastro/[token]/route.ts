import { prisma } from "@/lib/prisma";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { notificarPorEmail } from "@/lib/notificarPorEmail";
import { hashToken, preCadastroSchema } from "@/lib/preCadastro";
import { mensagensPorCampo, primeiraMensagemDeErro } from "@/lib/schemas/comuns";

/**
 * Formulário público (sem login) que o funcionário preenche pelo link. Só
 * guarda os dados no convite: nada entra no cadastro até o DP aprovar.
 */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const convite = await prisma.convitePreCadastro.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { funcionario: { select: { id: true, nomeCompleto: true, empresaId: true } } },
  });
  if (!convite || convite.status !== "ABERTO" || convite.expiraEm < new Date()) {
    return Response.json({ error: "Este link não vale mais. Peça um novo ao RH da sua empresa." }, { status: 410 });
  }

  const corpo = await req.json().catch(() => ({}));
  const validacao = preCadastroSchema.safeParse({ ...corpo, dependentes: Array.isArray(corpo.dependentes) ? corpo.dependentes : [] });
  if (!validacao.success) {
    return Response.json(
      { error: primeiraMensagemDeErro(validacao.error), campos: mensagensPorCampo(validacao.error) },
      { status: 400 }
    );
  }

  // updateMany com status ABERTO no filtro: um segundo envio simultâneo não sobrescreve
  const { count } = await prisma.convitePreCadastro.updateMany({
    where: { id: convite.id, status: "ABERTO" },
    data: { status: "RESPONDIDO", dados: validacao.data, respondidoEm: new Date() },
  });
  if (count === 0) return Response.json({ error: "Este link já foi usado." }, { status: 410 });

  const descricao = `${convite.funcionario.nomeCompleto} preencheu o pré-cadastro. Confira e aprove na ficha do funcionário.`;
  await registrarAtividade({
    tipo: "EDICAO",
    descricao,
    entidade: "Funcionario",
    entidadeId: convite.funcionario.id,
    empresaId: convite.funcionario.empresaId,
  });
  await notificarPorEmail({ tipo: "EDICAO", descricao, empresaId: convite.funcionario.empresaId });

  return Response.json({ ok: true });
}
