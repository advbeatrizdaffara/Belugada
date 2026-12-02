import type { FinalidadeDocumento } from "@prisma/client";

// Sem import de valor do Prisma: este arquivo também roda no client.
export const FINALIDADES: FinalidadeDocumento[] = ["PACK", "CONTRATO", "AVULSO"];

export const ROTULOS_FINALIDADE: Record<FinalidadeDocumento, string> = {
  PACK: "Pack da contratação",
  CONTRATO: "Contrato",
  AVULSO: "Avulso",
};

export const DESCRICOES_FINALIDADE: Record<FinalidadeDocumento, string> = {
  PACK: "Já vem marcado a cada nova contratação.",
  CONTRATO: "Escolhe-se um modelo por funcionário.",
  AVULSO: "Gerado só quando precisar: aditivos, advertências, férias.",
};

export function ehFinalidade(valor: unknown): valor is FinalidadeDocumento {
  return FINALIDADES.includes(valor as FinalidadeDocumento);
}
