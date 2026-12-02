import { prisma } from "@/lib/prisma";

/**
 * Lê um pastaId vindo do cliente: "" ou null = "Sem pasta"; id inexistente = erro.
 * Devolve undefined quando o campo nem veio (não mexer na pasta).
 */
export async function lerPastaId(
  valor: unknown
): Promise<{ ok: true; pastaId: string | null | undefined } | { ok: false }> {
  if (valor === undefined) return { ok: true, pastaId: undefined };
  if (valor === null || valor === "") return { ok: true, pastaId: null };
  if (typeof valor !== "string") return { ok: false };
  const existe = await prisma.pastaDocumento.count({ where: { id: valor } });
  return existe ? { ok: true, pastaId: valor } : { ok: false };
}
