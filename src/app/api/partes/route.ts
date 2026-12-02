import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { bloqueioNaApi } from "@/lib/funcionalidadesServidor";
import { empresaDaSessao } from "@/lib/contratosServidor";
import { parteParaBanco, parteSchema } from "@/lib/schemas/contratos";
import { mensagensPorCampo, primeiraMensagemDeErro } from "@/lib/schemas/comuns";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { temCivel } from "@/lib/funcionalidades";

/** Cadastra um cliente, prestador ou fornecedor da empresa. */
export async function POST(req: Request) {
  const session = await auth();
  const corpo = await req.json().catch(() => ({}));
  const empresaId = empresaDaSessao(session, corpo.empresaId);
  if (!session || !empresaId) return Response.json({ error: "Não autorizado" }, { status: 403 });
  const bloqueio = await bloqueioNaApi(empresaId, temCivel);
  if (bloqueio) return bloqueio;

  const validado = parteSchema.safeParse(corpo);
  if (!validado.success) {
    return Response.json(
      { error: primeiraMensagemDeErro(validado.error), campos: mensagensPorCampo(validado.error) },
      { status: 400 }
    );
  }

  try {
    const parte = await prisma.parteContrato.create({
      data: { empresaId, ...parteParaBanco(validado.data) },
      select: { id: true, nome: true, documento: true, pessoa: true, tipo: true },
    });
    await registrarAtividade({
      tipo: "CRIACAO",
      descricao: `${parte.nome} cadastrado(a) em Clientes e prestadores.`,
      entidade: "ParteContrato",
      entidadeId: parte.id,
      empresaId,
      usuarioId: session.user.id,
    });
    return Response.json({ parte }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const campo = validado.data.pessoa === "JURIDICA" ? "CNPJ" : "CPF";
      return Response.json(
        { error: `Já existe uma parte com este ${campo}.`, campos: { documento: `Já cadastrado nesta empresa.` } },
        { status: 409 }
      );
    }
    throw err;
  }
}
