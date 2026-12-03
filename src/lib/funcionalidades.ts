import type { TipoAtendimento } from "@/lib/tipoAtendimento";

// Funcionalidades que cada empresa contratou. Sem import de valor do Prisma:
// também roda no navegador (aba Funcionalidades do admin).

export interface Funcionalidades {
  /** Geração de documentos trabalhistas: funcionários, prazos, afastamento, pedidos... */
  trabalhista: boolean;
  /** Pílulas do regulamento. Só para funcionários CLT; exige o trabalhista. */
  pilulas: boolean;
  /** Geração de contratos cíveis: partes, minutas e pedidos de contrato. */
  geracaoCivel: boolean;
  /** Gestão de contratos cíveis: vigência, aviso prévio e reajuste no Vencendo. */
  gestaoCivel: boolean;
}

export type ChaveFuncionalidade = keyof Funcionalidades;

export const SELECT_FUNCIONALIDADES = {
  funcTrabalhista: true,
  funcPilulas: true,
  funcGeracaoCivel: true,
  funcGestaoCivel: true,
  tipoAtendimento: true,
} as const;

export interface ColunasFuncionalidades {
  funcTrabalhista: boolean;
  funcPilulas: boolean;
  funcGeracaoCivel: boolean;
  funcGestaoCivel: boolean;
  tipoAtendimento: TipoAtendimento;
}

export function funcionalidadesDe(e: ColunasFuncionalidades): Funcionalidades {
  // "somente modelos" não usa nada do sistema; as escolhas ficam guardadas para quando mudar
  if (e.tipoAtendimento === "MODELOS") {
    return { trabalhista: false, pilulas: false, geracaoCivel: false, gestaoCivel: false };
  }
  return {
    trabalhista: e.funcTrabalhista,
    // pílulas vão para funcionários: sem o trabalhista, não existem
    pilulas: e.funcTrabalhista && e.funcPilulas,
    geracaoCivel: e.funcGeracaoCivel,
    gestaoCivel: e.funcGestaoCivel,
  };
}

/** Tem alguma das duas funcionalidades cíveis. */
export function temCivel(f: Funcionalidades): boolean {
  return f.geracaoCivel || f.gestaoCivel;
}

/** O painel Vencendo só existe se houver prazo para mostrar. */
export function temVencendo(f: Funcionalidades): boolean {
  return f.trabalhista || f.gestaoCivel;
}

export const ROTULOS_FUNCIONALIDADE: Record<ChaveFuncionalidade, string> = {
  trabalhista: "Docs trabalhistas",
  pilulas: "Pílulas",
  geracaoCivel: "Geração cível",
  gestaoCivel: "Gestão cível",
};

export const ORDEM_FUNCIONALIDADES: ChaveFuncionalidade[] = ["trabalhista", "pilulas", "geracaoCivel", "gestaoCivel"];

export const COLUNA_FUNCIONALIDADE: Record<ChaveFuncionalidade, Exclude<keyof ColunasFuncionalidades, "tipoAtendimento">> = {
  trabalhista: "funcTrabalhista",
  pilulas: "funcPilulas",
  geracaoCivel: "funcGeracaoCivel",
  gestaoCivel: "funcGestaoCivel",
};
