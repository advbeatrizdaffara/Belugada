import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { funcionalidadesDe, SELECT_FUNCIONALIDADES, type Funcionalidades } from "@/lib/funcionalidades";

const NENHUMA: Funcionalidades = { trabalhista: false, pilulas: false, geracaoCivel: false, gestaoCivel: false };

export async function lerFuncionalidades(empresaId: string): Promise<Funcionalidades> {
  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId }, select: SELECT_FUNCIONALIDADES });
  return empresa ? funcionalidadesDe(empresa) : NENHUMA;
}

/** Para páginas: a funcionalidade não contratada some (404), como se não existisse. */
export async function exigirNaPagina(empresaId: string, liberado: (f: Funcionalidades) => boolean): Promise<Funcionalidades> {
  const f = await lerFuncionalidades(empresaId);
  if (!liberado(f)) notFound();
  return f;
}

/** Para rotas de API: devolve a resposta de bloqueio, ou null se pode seguir. */
export async function bloqueioNaApi(
  empresaId: string,
  liberado: (f: Funcionalidades) => boolean
): Promise<Response | null> {
  const f = await lerFuncionalidades(empresaId);
  if (liberado(f)) return null;
  return Response.json({ error: "Esta funcionalidade não está contratada para a empresa." }, { status: 403 });
}
