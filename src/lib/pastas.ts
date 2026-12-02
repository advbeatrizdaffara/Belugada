// Pastas da biblioteca de documentos — só organizam (ver PastaDocumento no
// schema). Arquivo sem import de valor do Prisma: também roda no navegador.

export interface PastaResumo {
  id: string;
  nome: string;
}

export interface GrupoPasta<T> {
  /** null = "Sem pasta". */
  pasta: PastaResumo | null;
  itens: T[];
}

export const NOME_SEM_PASTA = "Sem pasta";

/**
 * Agrupa itens pela pasta, na ordem das pastas recebidas (a da biblioteca);
 * "Sem pasta" vai por último. Grupos vazios ficam de fora, a menos que
 * `incluirVazias` seja true (a biblioteca mostra pastas vazias; o cliente não).
 */
export function agruparPorPasta<T extends { pastaId: string | null }>(
  itens: T[],
  pastas: PastaResumo[],
  incluirVazias = false
): GrupoPasta<T>[] {
  const porPasta = new Map<string, T[]>();
  const semPasta: T[] = [];
  const idsConhecidos = new Set(pastas.map((p) => p.id));

  for (const item of itens) {
    if (item.pastaId && idsConhecidos.has(item.pastaId)) {
      const lista = porPasta.get(item.pastaId) ?? [];
      lista.push(item);
      porPasta.set(item.pastaId, lista);
    } else {
      semPasta.push(item);
    }
  }

  const grupos: GrupoPasta<T>[] = pastas
    .map((pasta) => ({ pasta, itens: porPasta.get(pasta.id) ?? [] }))
    .filter((g) => incluirVazias || g.itens.length > 0);
  if (semPasta.length > 0) grupos.push({ pasta: null, itens: semPasta });
  return grupos;
}
