import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { podeAgirPelaEmpresa } from "@/lib/autorizacaoEmpresa";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { prazosFuncionarioSchema } from "@/lib/schemas/prazos";
import { mensagensPorCampo, primeiraMensagemDeErro } from "@/lib/schemas/comuns";

/** Experiência, banco de horas e desligamento de um funcionário. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }

  const { id } = await params;
  const funcionario = await prisma.funcionario.findUnique({
    where: { id },
    select: { empresaId: true, nomeCompleto: true, dataDesligamento: true },
  });
  if (!funcionario || !podeAgirPelaEmpresa(session, funcionario.empresaId)) {
    return Response.json({ error: "Funcionário não encontrado." }, { status: 404 });
  }

  const validacao = prazosFuncionarioSchema.safeParse(await req.json().catch(() => ({})));
  if (!validacao.success) {
    return Response.json(
      { error: primeiraMensagemDeErro(validacao.error), camposInvalidos: mensagensPorCampo(validacao.error) },
      { status: 400 }
    );
  }

  await prisma.funcionario.update({ where: { id }, data: validacao.data });

  const desligou = !funcionario.dataDesligamento && validacao.data.dataDesligamento;
  const religou = funcionario.dataDesligamento && !validacao.data.dataDesligamento;
  if (desligou || religou) {
    await registrarAtividade({
      tipo: "EDICAO",
      descricao: desligou
        ? `${funcionario.nomeCompleto} foi marcado(a) como desligado(a).`
        : `${funcionario.nomeCompleto} voltou a ficar ativo(a).`,
      entidade: "Funcionario",
      entidadeId: id,
      empresaId: funcionario.empresaId,
      usuarioId: session.user.id,
    });
  }

  return Response.json({ ok: true });
}
