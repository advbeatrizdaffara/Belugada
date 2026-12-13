"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { AgendaHorario } from "@/components/horario/AgendaHorario";
import { Janela, ListaAvisos } from "@/components/horario/Janela";
import { avisosDaJornada, textoJornada, type Aviso, type Jornada } from "@/lib/horario";

export interface PessoaHorario {
  id: string;
  nome: string;
  jornada: Jornada | null;
}

const LINK = "text-caption font-semibold text-salvia-600 hover:underline dark:text-salvia-300";

export function avisosDaPessoa(p: PessoaHorario): Aviso[] {
  if (!p.jornada) return [{ nivel: "aviso", texto: "Sem horário: o trecho sai em branco" }];
  return avisosDaJornada(p.jornada);
}

/** Como o horário de cada um vai sair, com os avisos e o ajuste só para este documento. */
export function ConferirHorarios({
  pessoas,
  ajustes,
  aoAjustar,
}: {
  pessoas: PessoaHorario[];
  /** Texto trocado só para esta geração, por funcionário. */
  ajustes: Record<string, string>;
  aoAjustar: (ajustes: Record<string, string>) => void;
}) {
  const router = useRouter();
  const [agenda, setAgenda] = useState<PessoaHorario | null>(null);
  const [ajustando, setAjustando] = useState<PessoaHorario | null>(null);
  const [rascunho, setRascunho] = useState("");

  function semAjuste(id: string) {
    const resto = { ...ajustes };
    delete resto[id];
    aoAjustar(resto);
  }

  return (
    <div className="space-y-2">
      <p className="text-label font-semibold text-ink">Horários que vão nos documentos</p>
      <ul className="max-h-96 divide-y divide-border overflow-y-auto border border-border">
        {pessoas.map((p) => (
          <li key={p.id} className="space-y-1 px-4 py-2.5 text-body-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-semibold text-ink">
                {p.nome}
                {p.jornada && (
                  <span className="ml-2 text-caption font-normal text-ink-muted">
                    a partir de {p.jornada.inicio.split("-").reverse().join("/")}
                  </span>
                )}
              </span>
              <span className="flex gap-3">
                <button type="button" className={LINK} onClick={() => setAgenda(p)}>
                  {p.jornada ? "Alterar horário" : "Cadastrar horário"}
                </button>
                <button
                  type="button"
                  className={LINK}
                  onClick={() => {
                    setRascunho(ajustes[p.id] ?? (p.jornada ? textoJornada(p.jornada) : ""));
                    setAjustando(p);
                  }}
                >
                  Só neste documento
                </button>
              </span>
            </div>
            <p className="whitespace-pre-line text-ink-muted">
              {ajustes[p.id] ?? (p.jornada ? textoJornada(p.jornada) : "Sem horário")}
            </p>
            {ajustes[p.id] && <p className="text-caption text-ink">Ajustado só neste documento; o cadastro não muda.</p>}
            <ListaAvisos avisos={avisosDaPessoa(p)} />
          </li>
        ))}
      </ul>

      {agenda && (
        <AgendaHorario
          funcionarioId={agenda.id}
          nome={agenda.nome}
          inicial={agenda.jornada}
          aoFechar={() => setAgenda(null)}
          aoSalvar={() => {
            semAjuste(agenda.id);
            setAgenda(null);
            router.refresh();
          }}
        />
      )}

      {ajustando && (
        <Janela titulo={`${ajustando.nome}: só neste documento`} aoFechar={() => setAjustando(null)}>
          <p className="mt-1 text-body-sm text-ink-muted">
            O cadastro não muda. Os avisos continuam olhando o horário do cadastro.
          </p>
          <textarea
            aria-label="Texto do horário"
            value={rascunho}
            onChange={(e) => setRascunho(e.target.value)}
            rows={7}
            maxLength={2000}
            className="mt-3 w-full border border-border bg-surface p-3 text-body-sm text-ink"
          />
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              className="text-body-sm"
              onClick={() => {
                semAjuste(ajustando.id);
                setAjustando(null);
              }}
            >
              Usar o do cadastro
            </Button>
            <Button
              className="text-body-sm"
              disabled={!rascunho.trim()}
              onClick={() => {
                aoAjustar({ ...ajustes, [ajustando.id]: rascunho.trim() });
                setAjustando(null);
              }}
            >
              Aplicar
            </Button>
          </div>
        </Janela>
      )}
    </div>
  );
}

/** Lista os avisos antes de gerar; quem decide é quem está gerando. */
export function ConfirmarAvisos({
  pessoas,
  aoVoltar,
  aoGerar,
}: {
  pessoas: PessoaHorario[];
  aoVoltar: () => void;
  aoGerar: () => void;
}) {
  return (
    <Janela titulo={`${pessoas.length} funcionário(s) com avisos`} aoFechar={aoVoltar}>
      <p className="mt-1 text-body-sm text-ink-muted">Dá para gerar assim mesmo. Confira antes.</p>
      <ul className="mt-3 max-h-80 divide-y divide-border overflow-y-auto border border-border">
        {pessoas.map((p) => (
          <li key={p.id} className="px-3 py-2">
            <p className="text-body-sm font-semibold text-ink">{p.nome}</p>
            <ListaAvisos avisos={avisosDaPessoa(p)} />
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" className="text-body-sm" onClick={aoVoltar}>
          Voltar e revisar
        </Button>
        <Button className="text-body-sm" onClick={aoGerar}>
          Gerar mesmo assim
        </Button>
      </div>
    </Janela>
  );
}
