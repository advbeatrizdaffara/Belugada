// Contratos cíveis: rótulos e regras puras. Sem import de valor do Prisma —
// também roda no navegador (formulários, prévia dos lembretes).
import type { PeriodicidadeValor, PessoaParte, SituacaoContrato, TipoParte } from "@prisma/client";

export const TIPOS_PARTE: TipoParte[] = ["CLIENTE", "PRESTADOR", "FORNECEDOR", "OUTRO"];
export const ROTULOS_TIPO_PARTE: Record<TipoParte, string> = {
  CLIENTE: "Cliente",
  PRESTADOR: "Prestador",
  FORNECEDOR: "Fornecedor",
  OUTRO: "Outro",
};

export const ROTULOS_TIPO_PARTE_PLURAL: Record<TipoParte, string> = {
  CLIENTE: "Clientes",
  PRESTADOR: "Prestadores",
  FORNECEDOR: "Fornecedores",
  OUTRO: "Outros",
};

export const ROTULOS_PESSOA: Record<PessoaParte, string> = {
  FISICA: "Pessoa física",
  JURIDICA: "Pessoa jurídica",
};

export const SITUACOES_CONTRATO: SituacaoContrato[] = ["RASCUNHO", "VIGENTE", "ENCERRADO", "RESCINDIDO"];
export const ROTULOS_SITUACAO: Record<SituacaoContrato, string> = {
  RASCUNHO: "Rascunho",
  VIGENTE: "Vigente",
  ENCERRADO: "Encerrado",
  RESCINDIDO: "Rescindido",
};
export const CLASSES_SITUACAO: Record<SituacaoContrato, string> = {
  RASCUNHO: "border border-border text-ink-muted",
  VIGENTE: "bg-salvia-50 text-salvia-700 dark:bg-salvia-900 dark:text-salvia-200",
  ENCERRADO: "bg-pedra-100 text-pedra-600 dark:bg-pedra-800 dark:text-pedra-300",
  RESCINDIDO: "bg-pedra-100 text-pedra-600 dark:bg-pedra-800 dark:text-pedra-300",
};

export const PERIODICIDADES: PeriodicidadeValor[] = ["MENSAL", "UNICO", "ANUAL", "POR_ENTREGA", "POR_HORA"];
export const ROTULOS_PERIODICIDADE: Record<PeriodicidadeValor, string> = {
  MENSAL: "Por mês",
  UNICO: "Valor único",
  ANUAL: "Por ano",
  POR_ENTREGA: "Por entrega",
  POR_HORA: "Por hora",
};
/** Como a periodicidade entra no texto do contrato: "R$ 1.000,00 por mês". */
export const PERIODICIDADE_NO_TEXTO: Record<PeriodicidadeValor, string> = {
  MENSAL: "por mês",
  UNICO: "em valor único",
  ANUAL: "por ano",
  POR_ENTREGA: "por entrega",
  POR_HORA: "por hora",
};
/** Sufixo curto nas listas: "R$ 1.000/mês". */
export const SUFIXO_PERIODICIDADE: Record<PeriodicidadeValor, string> = {
  MENSAL: "/mês",
  UNICO: "",
  ANUAL: "/ano",
  POR_ENTREGA: "/entrega",
  POR_HORA: "/hora",
};

export const INDICES_REAJUSTE = ["IPCA", "IGP-M", "INPC", "IGP-DI"];

export const LIMITES_CONTRATO = { objeto: 300, texto: 200, observacoes: 2000, avisoPrevioMax: 365 };

const DIA_MS = 86_400_000;

function somarMeses(data: Date, meses: number): Date {
  const alvo = new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth() + meses, 1));
  const ultimoDia = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth(), Math.min(data.getUTCDate(), ultimoDia)));
}

/** Fim de uma vigência de `meses` a partir de `inicio` (o dia do início conta): 01/01 + 12 → 31/12. */
export function fimPorMeses(inicio: Date, meses: number): Date {
  return new Date(somarMeses(inicio, meses).getTime() - DIA_MS);
}

/**
 * Duração em meses inteiros, quando a vigência fecha certinho (01/01 a 31/12
 * = 12). null quando não fecha em meses (aí a renovação conta em dias).
 */
export function mesesDeVigencia(inicio: Date, fim: Date): number | null {
  const depois = new Date(fim.getTime() + DIA_MS);
  const meses = (depois.getUTCFullYear() - inicio.getUTCFullYear()) * 12 + (depois.getUTCMonth() - inicio.getUTCMonth());
  if (meses <= 0) return null;
  return somarMeses(inicio, meses).getTime() === depois.getTime() ? meses : null;
}

export interface VigenciaContrato {
  inicioVigencia: Date | null;
  fimVigencia: Date | null;
  renovacaoAutomatica: boolean;
}

/**
 * Vigência em curso. Com renovação automática, depois do fim o contrato segue
 * por igual período: o "fim" que importa é o do ciclo atual.
 * renovacoes = quantas vezes já renovou sozinho.
 */
export function cicloAtual(c: VigenciaContrato, hoje: Date): { inicio: Date; fim: Date; renovacoes: number } | null {
  if (!c.inicioVigencia || !c.fimVigencia || c.fimVigencia < c.inicioVigencia) return null;
  let inicio = c.inicioVigencia;
  let fim = c.fimVigencia;
  let renovacoes = 0;
  if (!c.renovacaoAutomatica) return { inicio, fim, renovacoes };

  const meses = mesesDeVigencia(inicio, fim);
  const dias = Math.round((fim.getTime() - inicio.getTime()) / DIA_MS) + 1;
  // limite de segurança: 200 ciclos
  while (fim < hoje && renovacoes < 200) {
    inicio = new Date(fim.getTime() + DIA_MS);
    fim = meses ? fimPorMeses(inicio, meses) : new Date(inicio.getTime() + (dias - 1) * DIA_MS);
    renovacoes++;
  }
  return { inicio, fim, renovacoes };
}

/** "12 (doze) meses", "90 dias" ou "prazo indeterminado". */
export function descricaoPrazoContrato(
  inicio: Date | null,
  fim: Date | null,
  extenso: (n: number, genero: "m" | "f") => string
): string {
  if (!inicio) return "";
  if (!fim) return "prazo indeterminado";
  const meses = mesesDeVigencia(inicio, fim);
  if (meses) return `${extenso(meses, "m")} ${meses === 1 ? "mês" : "meses"}`;
  const dias = Math.round((fim.getTime() - inicio.getTime()) / DIA_MS) + 1;
  return `${extenso(dias, "m")} dias`;
}

/** Só dígitos; 11 = CPF, 14 = CNPJ. */
export function limparDocumento(valor: string): string {
  return valor.replace(/\D/g, "");
}
