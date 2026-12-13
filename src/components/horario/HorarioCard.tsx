"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { AgendaHorario } from "@/components/horario/AgendaHorario";
import { ListaAvisos } from "@/components/horario/Janela";
import { avisosDaJornada, duracao, minutosDaSemana, textoJornada, type Jornada } from "@/lib/horario";

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

/** Horário atual e histórico, na página do funcionário. */
export function HorarioCard({
  funcionarioId,
  nome,
  historico,
}: {
  funcionarioId: string;
  nome: string;
  historico: Jornada[];
}) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [atual, ...anteriores] = historico;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Horário de trabalho</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {atual ? (
          <>
            <p className="text-caption text-ink-muted">
              A partir de {dataBr(atual.inicio)} · {duracao(minutosDaSemana(atual))} por semana
            </p>
            <p className="whitespace-pre-line text-body-sm text-ink">{textoJornada(atual)}</p>
            <ListaAvisos avisos={avisosDaJornada(atual)} />
          </>
        ) : (
          <p className="text-body-sm text-ink-muted">Nenhum horário cadastrado.</p>
        )}

        <Button variant="secondary" className="text-body-sm" onClick={() => setEditando(true)}>
          {atual ? "Alterar horário" : "Cadastrar horário"}
        </Button>

        {anteriores.length > 0 && (
          <details className="text-body-sm">
            <summary className="cursor-pointer text-ink-muted">Histórico ({anteriores.length})</summary>
            <ul className="mt-2 space-y-2">
              {anteriores.map((j, i) => (
                <li key={j.salvoEm ?? i} className="border-t border-border pt-2">
                  <p className="text-caption text-ink-muted">
                    A partir de {dataBr(j.inicio)}
                    {j.salvoPor ? ` · salvo por ${j.salvoPor}` : ""}
                  </p>
                  <p className="whitespace-pre-line">{textoJornada(j)}</p>
                </li>
              ))}
            </ul>
          </details>
        )}

        {editando && (
          <AgendaHorario
            funcionarioId={funcionarioId}
            nome={nome}
            inicial={atual ?? null}
            aoFechar={() => setEditando(false)}
            aoSalvar={() => {
              setEditando(false);
              router.refresh();
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}
