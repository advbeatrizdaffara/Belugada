/**
 * Regras de prazo (Fase 3) — funções puras, usadas no servidor (painel
 * Vencendo, alerta diário) e no navegador (prévia na ficha do funcionário).
 * Datas sem hora: meia-noite UTC, como o resto do projeto.
 */

import { cicloAtual } from "@/lib/contratos";

const DIA_MS = 86_400_000;

export type TipoPrazo =
  | "EXPERIENCIA_1"
  | "EXPERIENCIA_FIM"
  | "BANCO_HORAS"
  | "BANCO_HORAS_EMPRESA"
  | "RETORNO_AFASTAMENTO"
  | "CONTRATO_AVISO"
  | "CONTRATO_FIM"
  | "CONTRATO_REAJUSTE";

/** Prazos do lado cível (contratos com clientes, prestadores e fornecedores). */
export const PRAZOS_CIVEIS: TipoPrazo[] = ["CONTRATO_AVISO", "CONTRATO_FIM", "CONTRATO_REAJUSTE"];

/** Antecedência dos avisos. Experiência é curta, por isso avisa mais perto. */
export const MARCOS_PRAZO: Record<TipoPrazo, number[]> = {
  EXPERIENCIA_1: [15, 7, 2],
  EXPERIENCIA_FIM: [15, 7, 2],
  BANCO_HORAS: [30, 15, 7],
  BANCO_HORAS_EMPRESA: [30, 15, 7],
  RETORNO_AFASTAMENTO: [15, 7, 1],
  CONTRATO_AVISO: [30, 15, 7, 2],
  CONTRATO_FIM: [30, 15, 7],
  CONTRATO_REAJUSTE: [30, 15, 7],
};

export const ROTULOS_PRAZO: Record<TipoPrazo, string> = {
  EXPERIENCIA_1: "Fim do 1º período de experiência",
  EXPERIENCIA_FIM: "Fim da experiência",
  BANCO_HORAS: "Fim do banco de horas",
  BANCO_HORAS_EMPRESA: "Fim do banco de horas da empresa",
  RETORNO_AFASTAMENTO: "Retorno de afastamento",
  CONTRATO_AVISO: "Último dia para avisar a não renovação",
  CONTRATO_FIM: "Fim da vigência do contrato",
  CONTRATO_REAJUSTE: "Reajuste anual do contrato",
};

export const ACAO_PRAZO: Record<TipoPrazo, string> = {
  EXPERIENCIA_1: "Decidir: prorrogar para o 2º período ou encerrar.",
  EXPERIENCIA_FIM: "Decidir: efetivar ou desligar.",
  BANCO_HORAS: "Compensar o saldo ou renovar o acordo.",
  BANCO_HORAS_EMPRESA: "Vale para quem não tem acordo próprio. Compensar o saldo ou renovar.",
  RETORNO_AFASTAMENTO: "Preparar a volta ou atualizar a data, se o afastamento for prorrogado.",
  CONTRATO_AVISO: "Se não quiser renovar, a notificação precisa sair até esta data. Depois, o contrato renova sozinho.",
  CONTRATO_FIM: "Decidir: renovar, renegociar ou encerrar.",
  CONTRATO_REAJUSTE: "Aplicar o índice de reajuste combinado.",
};

/** Máximo legal do contrato de experiência (CLT, art. 445, parágrafo único). */
export const EXPERIENCIA_MAX_DIAS = 90;

export function somarDias(data: Date, dias: number): Date {
  return new Date(data.getTime() + dias * DIA_MS);
}

/** Meia-noite UTC do mesmo dia do calendário. */
export function inicioDoDiaUtc(data: Date): Date {
  return new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()));
}

/** Dias de `hoje` até `data` (negativo = já passou). Ambos meia-noite UTC. */
export function diasAte(data: Date, hoje: Date): number {
  return Math.round((inicioDoDiaUtc(data).getTime() - inicioDoDiaUtc(hoje).getTime()) / DIA_MS);
}

/** "AAAA-MM-DD" de uma data UTC — usado na chave dos alertas e em <input type="date">. */
export function dataIso(data: Date): string {
  return inicioDoDiaUtc(data).toISOString().slice(0, 10);
}

/**
 * Experiência com o dia da admissão contando como dia 1.
 * 45 + 45 a partir de 01/12/2026 → 1º período até 14/01/2027, fim em 28/02/2027.
 */
export function calcularExperiencia(
  admissao: Date,
  dias1: number,
  dias2: number
): { fimPrimeiro: Date; fim: Date } | null {
  if (dias1 <= 0) return null;
  const inicio = inicioDoDiaUtc(admissao);
  const fimPrimeiro = somarDias(inicio, dias1 - 1);
  return { fimPrimeiro, fim: somarDias(inicio, dias1 + Math.max(0, dias2) - 1) };
}

export interface FuncionarioPrazos {
  id: string;
  dataAdmissao: Date | null;
  dataDesligamento: Date | null;
  experienciaDias1: number | null;
  experienciaDias2: number | null;
  experienciaEncerrada: boolean;
  bancoHorasFim: Date | null;
  afastadoDesde: Date | null;
  retornoPrevisto: Date | null;
}

export interface EmpresaPrazos {
  experienciaDias1: number;
  experienciaDias2: number;
}

export interface Prazo {
  tipo: TipoPrazo;
  data: Date;
  /** Identifica prazo + data-alvo; mudou a data, os avisos recomeçam. */
  chave: string;
}

/** Prazos em aberto de um funcionário. Desligado não tem prazo. */
export function prazosDoFuncionario(f: FuncionarioPrazos, e: EmpresaPrazos): Prazo[] {
  if (f.dataDesligamento) return [];
  const prazos: Prazo[] = [];

  if (f.dataAdmissao && !f.experienciaEncerrada) {
    const dias1 = f.experienciaDias1 ?? e.experienciaDias1;
    const dias2 = f.experienciaDias2 ?? e.experienciaDias2;
    const exp = calcularExperiencia(f.dataAdmissao, dias1, dias2);
    if (exp) {
      if (dias2 > 0) {
        prazos.push({ tipo: "EXPERIENCIA_1", data: exp.fimPrimeiro, chave: `EXPERIENCIA_1:${f.id}:${dataIso(exp.fimPrimeiro)}` });
      }
      prazos.push({ tipo: "EXPERIENCIA_FIM", data: exp.fim, chave: `EXPERIENCIA_FIM:${f.id}:${dataIso(exp.fim)}` });
    }
  }

  // Só o acordo individual. O geral da empresa é um prazo só, da empresa
  // (prazoBancoEmpresa), pra não repetir uma linha e um aviso por pessoa.
  if (f.bancoHorasFim) {
    prazos.push({
      tipo: "BANCO_HORAS",
      data: inicioDoDiaUtc(f.bancoHorasFim),
      chave: `BANCO_HORAS:${f.id}:${dataIso(f.bancoHorasFim)}`,
    });
  }

  // Afastamento (contrato suspenso) com volta marcada
  if (f.afastadoDesde && f.retornoPrevisto) {
    prazos.push({
      tipo: "RETORNO_AFASTAMENTO",
      data: inicioDoDiaUtc(f.retornoPrevisto),
      chave: `RETORNO_AFASTAMENTO:${f.id}:${dataIso(f.retornoPrevisto)}`,
    });
  }

  return prazos;
}

/** Banco de horas geral da empresa, se houver. */
export function prazoBancoEmpresa(e: { id: string; bancoHorasFim: Date | null }): Prazo | null {
  if (!e.bancoHorasFim) return null;
  return {
    tipo: "BANCO_HORAS_EMPRESA",
    data: inicioDoDiaUtc(e.bancoHorasFim),
    chave: `BANCO_HORAS_EMPRESA:${e.id}:${dataIso(e.bancoHorasFim)}`,
  };
}

/**
 * Qual aviso mandar hoje: o menor marco que ainda cobre os dias restantes.
 * Faltando 5 dias com marcos 30/15/7, sai só o de 7 — não os três de uma vez.
 * null = fora da janela de aviso (ou já passou).
 */
export function marcoDeHoje(diasRestantes: number, marcos: number[]): number | null {
  if (diasRestantes < 0) return null;
  const cobrem = marcos.filter((m) => m >= diasRestantes);
  return cobrem.length > 0 ? Math.min(...cobrem) : null;
}

export interface ContratoPrazos {
  id: string;
  situacao: string;
  inicioVigencia: Date | null;
  fimVigencia: Date | null;
  renovacaoAutomatica: boolean;
  avisoPrevioDias: number | null;
  indiceReajuste: string | null;
}

/**
 * Prazos de um contrato cível vigente: fim da vigência (do ciclo atual, se
 * renova sozinho), último dia para avisar a não renovação e reajuste anual
 * (aniversário do início). Rascunho, encerrado e rescindido não têm prazo.
 */
export function prazosDoContrato(c: ContratoPrazos, hoje: Date): Prazo[] {
  if (c.situacao !== "VIGENTE") return [];
  const prazos: Prazo[] = [];
  const ciclo = cicloAtual(c, inicioDoDiaUtc(hoje));

  if (ciclo) {
    prazos.push({ tipo: "CONTRATO_FIM", data: ciclo.fim, chave: `CONTRATO_FIM:${c.id}:${dataIso(ciclo.fim)}` });
    if (c.renovacaoAutomatica && c.avisoPrevioDias && c.avisoPrevioDias > 0) {
      const limite = somarDias(ciclo.fim, -c.avisoPrevioDias);
      prazos.push({ tipo: "CONTRATO_AVISO", data: limite, chave: `CONTRATO_AVISO:${c.id}:${dataIso(limite)}` });
    }
  }

  if (c.indiceReajuste && c.inicioVigencia) {
    const inicio = inicioDoDiaUtc(c.inicioVigencia);
    const base = inicioDoDiaUtc(hoje);
    // aniversário do início: o deste ano, ou o do ano que vem se já passou há mais de 30 dias
    let aniversario = new Date(Date.UTC(base.getUTCFullYear(), inicio.getUTCMonth(), inicio.getUTCDate()));
    if (diasAte(aniversario, base) < -30) {
      aniversario = new Date(Date.UTC(base.getUTCFullYear() + 1, inicio.getUTCMonth(), inicio.getUTCDate()));
    }
    // o primeiro reajuste é depois de um ano; contrato que acaba antes não reajusta
    const depoisDoPrimeiroAno = aniversario > inicio;
    const antesDoFim = !ciclo || c.renovacaoAutomatica || aniversario <= ciclo.fim;
    if (depoisDoPrimeiroAno && antesDoFim) {
      prazos.push({
        tipo: "CONTRATO_REAJUSTE",
        data: aniversario,
        chave: `CONTRATO_REAJUSTE:${c.id}:${dataIso(aniversario)}`,
      });
    }
  }

  return prazos;
}
