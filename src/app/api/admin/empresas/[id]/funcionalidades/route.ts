import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { registrarAtividade } from "@/lib/registrarAtividade";
import {
  COLUNA_FUNCIONALIDADE,
  ORDEM_FUNCIONALIDADES,
  ROTULOS_FUNCIONALIDADE,
  SELECT_FUNCIONALIDADES,
  funcionalidadesDe,
} from "@/lib/funcionalidades";

/**
 * Liga e desliga as funcionalidades contratadas. Desligar só esconde: nenhum
 * dado é apagado. Pílulas dependem do trabalhista (só vão para funcionários).
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }
  const { id } = await params;
  const anterior = await prisma.empresa.findUnique({ where: { id }, select: SELECT_FUNCIONALIDADES });
  if (!anterior) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });

  const corpo = await req.json().catch(() => ({}));
  const dados = { ...anterior };
  for (const chave of ORDEM_FUNCIONALIDADES) {
    if (typeof corpo[chave] === "boolean") dados[COLUNA_FUNCIONALIDADE[chave]] = corpo[chave];
  }
  if (!dados.funcTrabalhista) dados.funcPilulas = false;

  await prisma.empresa.update({ where: { id }, data: dados });

  const antes = funcionalidadesDe(anterior);
  const depois = funcionalidadesDe(dados);
  const mudancas = ORDEM_FUNCIONALIDADES.filter((c) => antes[c] !== depois[c]).map(
    (c) => `${ROTULOS_FUNCIONALIDADE[c]} ${depois[c] ? "ligada" : "desligada"}`
  );
  if (mudancas.length > 0) {
    await registrarAtividade({
      tipo: "EDICAO",
      descricao: `Funcionalidades: ${mudancas.join(", ")}.`,
      entidade: "Empresa",
      entidadeId: id,
      empresaId: id,
      usuarioId: session.user.id,
    });
  }
  return Response.json({ funcionalidades: depois });
}
