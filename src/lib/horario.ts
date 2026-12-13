/**
 * Horário de trabalho do funcionário: agenda semanal, texto que sai no
 * documento ([[horario_trabalho]]) e avisos. Sem dependências, serve à tela e
 * ao servidor. Os avisos só informam: nunca impedem a geração.
 */

export const CHAVE_HORARIO = "horario_trabalho";

export type Repouso = "dias" | "escala" | "nao";

export interface DiaHorario {
  trabalha: boolean;
  /** "periodos" = entradas e saídas; "intervalo" = início, fim e duração do intervalo. */
  modo: "periodos" | "intervalo";
  /** HH:MM: entrada, saída, entrada, saída. Em "intervalo" valem só as duas primeiras. */
  horas: [string, string, string, string];
  /** Minutos; só no modo "intervalo". */
  intervalo: number;
}

export interface Jornada {
  /** AAAA-MM-DD a partir de quando vale. */
  inicio: string;
  /** Segunda a domingo. */
  dias: DiaHorario[];
  repouso: Repouso;
  salvoEm?: string;
  salvoPor?: string | null;
}

export interface Aviso {
  nivel: "erro" | "aviso";
  texto: string;
}

export const NOMES_DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const PLURAIS = ["segundas", "terças", "quartas", "quintas", "sextas"];
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Datas da EC 141/2026, como constam nos modelos do escritório. */
export const INICIO_42H = "2026-12-16";
const INICIO_40H = "2027-12-16";

export function diaFolga(): DiaHorario {
  return { trabalha: false, modo: "periodos", horas: ["", "", "", ""], intervalo: 60 };
}

export function jornadaVazia(inicio: string): Jornada {
  return { inicio, repouso: "dias", dias: NOMES_DIAS.map((_, i) => ({ ...diaFolga(), trabalha: i < 5 })) };
}

/** Histórico guardado no banco, do registro que vale (início mais novo) ao mais antigo. */
export function lerHistorico(valor: unknown): Jornada[] {
  if (!Array.isArray(valor)) return [];
  return (valor as Jornada[])
    .filter((j) => j && typeof j.inicio === "string" && Array.isArray(j.dias) && j.dias.length === 7)
    .sort((a, b) => b.inicio.localeCompare(a.inicio) || (b.salvoEm ?? "").localeCompare(a.salvoEm ?? ""));
}

export function jornadaVigente(valor: unknown): Jornada | null {
  return lerHistorico(valor)[0] ?? null;
}

const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const hora = (h: string) => `${Number(h.slice(0, 2))}h${h.slice(3)}`;

export function duracao(total: number): string {
  return `${Math.floor(total / 60)}h${String(total % 60).padStart(2, "0")}`;
}

export function descreverIntervalo(m: number): string {
  return m % 60 ? `${m} minutos` : `${m / 60} ${m === 60 ? "hora" : "horas"}`;
}

/** Períodos preenchidos do dia, como pares [entrada, saída]. */
function periodos(d: DiaHorario): [string, string][] {
  const [a, b, c, e] = d.horas;
  if (d.modo === "intervalo") return [[a, b]];
  return c || e ? [[a, b], [c, e]] : [[a, b]];
}

export function diaCompleto(d: DiaHorario): boolean {
  return !d.trabalha || periodos(d).every(([a, b]) => HORA.test(a) && HORA.test(b) && minutos(b) > minutos(a));
}

export function minutosDoDia(d: DiaHorario): number {
  if (!d.trabalha || !diaCompleto(d)) return 0;
  const soma = periodos(d).reduce((s, [a, b]) => s + minutos(b) - minutos(a), 0);
  return d.modo === "intervalo" ? Math.max(0, soma - d.intervalo) : soma;
}

export function minutosDaSemana(j: Jornada): number {
  return j.dias.reduce((s, d) => s + minutosDoDia(d), 0);
}

function lista(itens: string[]): string {
  return itens.length < 2 ? (itens[0] ?? "") : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/** "segunda a sexta-feira", "terças e quintas-feiras", "sábado e domingo". */
function quando(indices: number[]): string {
  if (indices.join() === "0,1,2,3,4") return "segunda a sexta-feira";
  const uteis = indices.filter((i) => i < 5);
  const fim = indices.filter((i) => i > 4);
  const partes: string[] = [];
  if (uteis.length === 1) partes.push(`${NOMES_DIAS[uteis[0]].toLowerCase()}-feira`);
  else if (uteis.length > 1) partes.push(`${lista(uteis.map((i) => PLURAIS[i]))}-feiras`);
  if (fim.length) partes.push(lista(fim.map((i) => NOMES_DIAS[i].toLowerCase())));
  return partes.join(" e ");
}

function descreverDia(d: DiaHorario): string {
  const p = periodos(d);
  if (d.modo === "intervalo") {
    return `com entrada às ${hora(p[0][0])}, saída às ${hora(p[0][1])} e intervalo de ${descreverIntervalo(d.intervalo)}`;
  }
  if (p.length === 2) {
    return `com entrada às ${hora(p[0][0])}, intervalo das ${hora(p[0][1])} às ${hora(p[1][0])} e saída às ${hora(p[1][1])}`;
  }
  return `com entrada às ${hora(p[0][0])} e saída às ${hora(p[0][1])}`;
}

/**
 * Texto da cláusula. Com mais de um item, vira alíneas, uma por linha. Sem
 * ponto final: o modelo já tem o ponto depois da variável.
 */
export function textoJornada(j: Jornada): string {
  const grupos = new Map<string, number[]>();
  j.dias.forEach((d, i) => {
    if (!d.trabalha || !diaCompleto(d)) return;
    const t = descreverDia(d);
    const g = grupos.get(t);
    if (g) g.push(i);
    else grupos.set(t, [i]);
  });
  const itens = [...grupos].map(([t, indices]) => `${quando(indices)}, ${t}`);
  if (itens.length === 0) return "";

  const folgas = j.dias.flatMap((d, i) => (d.trabalha ? [] : [i]));
  if (folgas.length > 0 && j.repouso === "dias") itens.push(`${quando(folgas)}: repouso semanal remunerado`);
  if (folgas.length > 0 && j.repouso === "escala") {
    itens.push(`repouso semanal remunerado: ${folgas.length} ${folgas.length > 1 ? "dias" : "dia"} por semana, conforme escala`);
  }
  return itens.length === 1 ? itens[0] : itens.map((t, i) => `${"abcdefgh"[i]}) ${t}`).join(";\n");
}

export function avisosDaJornada(j: Jornada): Aviso[] {
  const porTexto = new Map<string, Aviso & { dias: number[] }>();
  const anotar = (nivel: Aviso["nivel"], texto: string, dia: number) => {
    const a = porTexto.get(texto) ?? { nivel, texto, dias: [] };
    a.dias.push(dia);
    porTexto.set(texto, a);
  };

  j.dias.forEach((d, i) => {
    if (!d.trabalha) return;
    if (!diaCompleto(d)) return anotar("erro", "Horário incompleto", i);
    const total = minutosDoDia(d);
    const p = periodos(d);
    if (total > 600) anotar("erro", "Mais de 10h no dia", i);
    else if (total > 504) anotar("aviso", `${duracao(total)} no dia: passa de 8h24, confira se o modelo prevê compensação`, i);

    const exige = total > 360 ? 60 : total > 240 ? 15 : 0;
    const vao = d.modo === "intervalo" ? d.intervalo : p.length === 2 ? minutos(p[1][0]) - minutos(p[0][1]) : null;
    if (d.modo === "periodos" && p.some(([a, b]) => minutos(b) - minutos(a) > 360)) {
      anotar("erro", "Mais de 6h seguidas sem intervalo", i);
    } else if (vao === null) {
      if (total > 240) anotar("aviso", "Falta confirmar onde entram os 15 min de intervalo", i);
    } else if (vao < 0) {
      anotar("erro", "Os dois períodos se sobrepõem", i);
    } else if (vao < exige) {
      anotar("erro", `Intervalo insuficiente: ${descreverIntervalo(vao)}, o mínimo é ${descreverIntervalo(exige)}`, i);
    }
  });

  const avisos: Aviso[] = [...porTexto.values()].map(({ nivel, texto, dias }) => ({
    nivel,
    texto: `${texto} (${dias.map((i) => NOMES_DIAS[i].slice(0, 3).toLowerCase()).join(", ")})`,
  }));
  const limite = (j.inicio >= INICIO_40H ? 40 : 42) * 60;
  const semana = minutosDaSemana(j);
  if (semana > limite) avisos.unshift({ nivel: "erro", texto: `Semana de ${duracao(semana)}: passa de ${limite / 60}h` });
  if (j.inicio < INICIO_42H) {
    avisos.unshift({ nivel: "aviso", texto: "Horário anterior à EC 141 (16/12/2026): confira se continua valendo" });
  }
  return avisos;
}

/**
 * Lê uma célula de planilha como "09:00 AS 11:50-15:00 AS 19:50" (ou só um
 * período). null se não der para entender.
 */
function lerCelula(celula: string): DiaHorario | null {
  const achados = celula.match(/\d{1,2}[:h]\d{2}/g) ?? [];
  if (achados.length !== 2 && achados.length !== 4) return null;
  const h = achados.map((x) => x.replace("h", ":").padStart(5, "0"));
  const horas: DiaHorario["horas"] = [h[0], h[1], h[2] ?? "", h[3] ?? ""];
  const dia: DiaHorario = { trabalha: true, modo: "periodos", horas, intervalo: 60 };
  return diaCompleto(dia) ? dia : null;
}

/** Colunas: nome, horário de seg/qua/sex, horário de ter/qui ("IDEM" repete). */
export function lerLinhaPlanilha(linha: string, inicio: string): { nome: string; jornada: Jornada | null } {
  const [nome = "", a = "", b = ""] = linha.split("\t");
  const primeiro = lerCelula(a);
  const segundo = !b.trim() || /idem/i.test(b) ? primeiro : lerCelula(b);
  if (!primeiro || !segundo) return { nome: nome.trim(), jornada: null };
  const dias = NOMES_DIAS.map((_, i) => (i > 4 ? diaFolga() : { ...(i % 2 === 0 ? primeiro : segundo) }));
  return { nome: nome.trim(), jornada: { inicio, dias, repouso: "dias" } };
}
