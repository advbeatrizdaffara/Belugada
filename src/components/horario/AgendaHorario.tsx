"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Janela, ListaAvisos } from "@/components/horario/Janela";
import { hojeEmBrasilia } from "@/lib/formatadores";
import {
  INICIO_42H,
  NOMES_DIAS,
  avisosDaJornada,
  descreverIntervalo,
  diaCompleto,
  duracao,
  jornadaVazia,
  minutosDaSemana,
  minutosDoDia,
  textoJornada,
  type DiaHorario,
  type Jornada,
  type Repouso,
} from "@/lib/horario";

const CAMPO = "rounded-pa-md border border-border bg-surface px-2 py-1.5 text-body-sm text-ink";

export async function salvarJornada(funcionarioId: string, jornada: Jornada): Promise<Jornada> {
  const res = await fetch(`/api/empresa/funcionarios/${funcionarioId}/horario`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(jornada),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Não foi possível salvar o horário.");
  return data.jornada;
}

/** Data sugerida para um horário novo: hoje, ou o início das 42h se ainda não chegou. */
export function inicioSugerido(): string {
  const hoje = hojeEmBrasilia();
  return hoje < INICIO_42H ? INICIO_42H : hoje;
}

export function AgendaHorario({
  funcionarioId,
  nome,
  inicial,
  aoFechar,
  aoSalvar,
}: {
  funcionarioId: string;
  nome: string;
  inicial: Jornada | null;
  aoFechar: () => void;
  aoSalvar: (jornada: Jornada) => void;
}) {
  const [jornada, setJornada] = useState<Jornada>(() => inicial ?? jornadaVazia(inicioSugerido()));
  const [origem, setOrigem] = useState(0);
  const [destinos, setDestinos] = useState<number[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const texto = textoJornada(jornada);

  function mudarDia(i: number, mudanca: Partial<DiaHorario>) {
    setErro("");
    setJornada((j) => ({ ...j, dias: j.dias.map((d, n) => (n === i ? { ...d, ...mudanca } : d)) }));
  }

  function mudarModo(i: number, modo: DiaHorario["modo"]) {
    const d = jornada.dias[i];
    // de dois períodos para "início e fim": o fim é a última saída
    const horas: DiaHorario["horas"] = modo === "intervalo" && d.horas[3] ? [d.horas[0], d.horas[3], "", ""] : d.horas;
    mudarDia(i, { modo, horas });
  }

  function mudarHora(i: number, posicao: number, valor: string) {
    const horas = [...jornada.dias[i].horas] as DiaHorario["horas"];
    horas[posicao] = valor;
    mudarDia(i, { horas });
  }

  function copiar() {
    setJornada((j) => ({
      ...j,
      dias: j.dias.map((d, i) => (destinos.includes(i) ? { ...j.dias[origem] } : d)),
    }));
    setDestinos([]);
  }

  async function salvar() {
    if (!texto || !jornada.dias.every(diaCompleto)) {
      setErro("Preencha entrada e saída dos dias trabalhados.");
      return;
    }
    setSalvando(true);
    try {
      aoSalvar(await salvarJornada(funcionarioId, jornada));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível salvar o horário.");
      setSalvando(false);
    }
  }

  function campoHora(i: number, posicao: number) {
    return (
      <input
        type="time"
        aria-label={`${NOMES_DIAS[i]}: ${posicao % 2 === 0 ? "entrada" : "saída"} ${posicao > 1 ? 2 : 1}`}
        value={jornada.dias[i].horas[posicao]}
        onChange={(e) => mudarHora(i, posicao, e.target.value)}
        className={CAMPO}
      />
    );
  }

  return (
    <Janela titulo={`Horário de ${nome}`} aoFechar={aoFechar} larga>
      <label className="mt-3 flex flex-wrap items-center gap-2 text-body-sm">
        Vale a partir de
        <input
          type="date"
          value={jornada.inicio}
          onChange={(e) => setJornada((j) => ({ ...j, inicio: e.target.value }))}
          className={CAMPO}
        />
      </label>

      <div className="mt-2 divide-y divide-border border-y border-border">
        {jornada.dias.map((d, i) => (
          <div key={NOMES_DIAS[i]} className="flex flex-wrap items-center gap-2 py-2 text-body-sm">
            <span className="w-16 font-semibold">{NOMES_DIAS[i]}</span>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={d.trabalha}
                onChange={(e) => mudarDia(i, { trabalha: e.target.checked })}
                className="accent-salvia-600"
              />
              trabalha
            </label>
            {!d.trabalha ? (
              <span className="text-ink-muted">folga</span>
            ) : (
              <>
                <select
                  aria-label={`${NOMES_DIAS[i]}: como informar`}
                  value={d.modo}
                  onChange={(e) => mudarModo(i, e.target.value as DiaHorario["modo"])}
                  className={CAMPO}
                >
                  <option value="periodos">Entradas e saídas</option>
                  <option value="intervalo">Início, fim e intervalo</option>
                </select>
                {campoHora(i, 0)}–{campoHora(i, 1)}
                {d.modo === "periodos" ? (
                  <>
                    e {campoHora(i, 2)}–{campoHora(i, 3)}
                  </>
                ) : (
                  <select
                    aria-label={`${NOMES_DIAS[i]}: intervalo`}
                    value={d.intervalo}
                    onChange={(e) => mudarDia(i, { intervalo: Number(e.target.value) })}
                    className={CAMPO}
                  >
                    {[15, 30, 60, 90, 120].map((m) => (
                      <option key={m} value={m}>
                        {descreverIntervalo(m)}
                      </option>
                    ))}
                  </select>
                )}
                <span className="text-caption text-ink-muted">{minutosDoDia(d) ? duracao(minutosDoDia(d)) : ""}</span>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-body-sm">
        Copiar
        <select aria-label="Copiar o horário de" value={origem} onChange={(e) => setOrigem(Number(e.target.value))} className={CAMPO}>
          {NOMES_DIAS.map((n, i) => (
            <option key={n} value={i}>
              {n}
            </option>
          ))}
        </select>
        para
        {NOMES_DIAS.map((n, i) => (
          <label key={n} className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={destinos.includes(i)}
              onChange={(e) => setDestinos((ds) => (e.target.checked ? [...ds, i] : ds.filter((x) => x !== i)))}
              className="accent-salvia-600"
            />
            {n.slice(0, 3)}
          </label>
        ))}
        <Button variant="secondary" className="text-body-sm" onClick={copiar} disabled={destinos.length === 0}>
          Copiar
        </Button>
      </div>

      <label className="mt-3 flex flex-wrap items-center gap-2 text-body-sm">
        Repouso semanal (DSR) na cláusula
        <select
          value={jornada.repouso}
          onChange={(e) => setJornada((j) => ({ ...j, repouso: e.target.value as Repouso }))}
          className={CAMPO}
        >
          <option value="dias">Citar os dias de folga</option>
          <option value="escala">Citar &quot;conforme escala&quot;</option>
          <option value="nao">Não citar</option>
        </select>
      </label>

      <p className="mt-4 text-body-sm font-semibold">Como sai no documento</p>
      <p className="mt-1 whitespace-pre-line border border-border bg-surface-alt p-3 text-body-sm">
        {texto || "Preencha os horários para ver o texto."}
      </p>
      <p className="mt-2 text-body-sm font-semibold">Semana: {duracao(minutosDaSemana(jornada))}</p>
      {texto && <ListaAvisos avisos={avisosDaJornada(jornada)} />}

      {erro && (
        <p role="alert" className="mt-2 text-body-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" className="text-body-sm" onClick={aoFechar} disabled={salvando}>
          Cancelar
        </Button>
        <Button className="text-body-sm" onClick={salvar} loading={salvando}>
          Salvar no cadastro
        </Button>
      </div>
    </Janela>
  );
}
