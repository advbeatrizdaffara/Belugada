"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { AgendaHorario, inicioSugerido, salvarJornada } from "@/components/horario/AgendaHorario";
import { campoPreenchivel } from "@/lib/camposPreenchiveis";
import { normalizarTexto } from "@/lib/normalizarTexto";
import { CHAVE_HORARIO, duracao, lerLinhaPlanilha, minutosDaSemana } from "@/lib/horario";
import { VARIAVEIS_DISPONIVEIS } from "@/lib/variaveis-disponiveis";
import type { FuncionarioLote } from "@/lib/dadosLote";

const ROTULO = new Map(VARIAVEIS_DISPONIVEIS.map((v) => [v.key, v.label]));
const CAMPO = "rounded-pa-md border border-border bg-surface px-2 py-1.5 text-body-sm text-ink";

/**
 * Etapa do lote que só aparece quando algum documento marcado pede um dado
 * vazio. O que for preenchido aqui fica no cadastro.
 */
export function DadosFaltantes({
  empresaId,
  itens,
}: {
  empresaId: string;
  /** Quem tem dado em branco, ou já foi completado nesta tela. */
  itens: { funcionario: FuncionarioLote; faltando: string[]; usaHorario: boolean }[];
}) {
  const router = useRouter();
  const admin = usePathname().startsWith("/admin");
  const [agenda, setAgenda] = useState<FuncionarioLote | null>(null);
  const [planilha, setPlanilha] = useState("");
  const [inicio, setInicio] = useState(inicioSugerido);
  const [salvando, setSalvando] = useState(false);
  const [retorno, setRetorno] = useState("");

  const pendentes = itens.filter((i) => i.faltando.length > 0).length;
  const semHorario = itens.filter((i) => i.faltando.includes(CHAVE_HORARIO));

  const linkCadastro = (id: string) =>
    admin ? `/admin/empresas/${empresaId}/funcionarios/${id}/editar` : `/empresa/funcionarios/${id}/editar`;

  async function preencher(id: string, campo: string, valor: string) {
    if (!valor.trim()) return;
    setRetorno("");
    const res = await fetch(`/api/empresa/funcionarios/${id}/preencher`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campo, valor }),
    }).catch(() => null);
    if (!res?.ok) return setRetorno("Não foi possível salvar. Tente de novo.");
    router.refresh();
  }

  /** Só para quem está sem horário, para não trocar o que já existe. */
  async function colar() {
    setSalvando(true);
    setRetorno("");
    let salvos = 0;
    const problemas: string[] = [];

    for (const linha of planilha.split("\n").filter((l) => l.trim())) {
      const { nome, jornada } = lerLinhaPlanilha(linha, inicio);
      const procurado = normalizarTexto(nome);
      const exatos = semHorario.filter((i) => normalizarTexto(i.funcionario.nomeCompleto) === procurado);
      const candidatos = exatos.length
        ? exatos
        : semHorario.filter((i) => `${normalizarTexto(i.funcionario.nomeCompleto)} `.startsWith(`${procurado} `));

      if (!jornada) problemas.push(`${nome}: horário não reconhecido`);
      else if (candidatos.length === 0) problemas.push(`${nome}: não encontrado entre quem está sem horário`);
      else if (candidatos.length > 1) problemas.push(`${nome}: há mais de uma pessoa, use o nome completo`);
      else {
        try {
          await salvarJornada(candidatos[0].funcionario.id, jornada);
          salvos++;
        } catch {
          problemas.push(`${nome}: não foi possível salvar`);
        }
      }
    }

    setRetorno([`${salvos} horário(s) salvo(s).`, ...problemas].join("\n"));
    setSalvando(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>3. Dados que faltam</CardTitle>
        <CardDescription>
          {pendentes
            ? `${pendentes} funcionário(s) com dado em branco. O que você preencher fica salvo no cadastro.`
            : "Tudo preenchido."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {semHorario.length > 0 && (
          <details className="border border-border p-3">
            <summary className="cursor-pointer text-body-sm font-semibold text-ink">Colar a escala de uma planilha</summary>
            <p className="mt-2 text-caption text-ink-muted">
              Três colunas: nome, horário de segunda, quarta e sexta, horário de terça e quinta (ou IDEM). Exemplo de horário:
              08:00 AS 12:00-13:00 AS 17:00. Sábado e domingo ficam como repouso. Para outra escala, use a agenda.
            </p>
            <textarea
              aria-label="Escala copiada da planilha"
              value={planilha}
              onChange={(e) => setPlanilha(e.target.value)}
              rows={6}
              className="mt-2 w-full border border-border bg-surface p-2 font-mono text-caption text-ink"
            />
            <div className="mt-2 flex flex-wrap items-center gap-3 text-body-sm">
              <label className="flex items-center gap-2">
                Vale a partir de
                <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className={CAMPO} />
              </label>
              <Button variant="secondary" className="text-body-sm" onClick={colar} loading={salvando} disabled={!planilha.trim() || !inicio}>
                Preencher os horários
              </Button>
            </div>
          </details>
        )}

        {retorno && (
          <p role="status" className="whitespace-pre-line text-body-sm text-ink">
            {retorno}
          </p>
        )}

        <ul className="divide-y divide-border border border-border">
          {itens.map(({ funcionario: f, faltando, usaHorario }) => {
            const digitaveis = new Map(
              faltando.flatMap((k) => {
                const c = campoPreenchivel(k);
                return c ? [[c.campo, c] as const] : [];
              })
            );
            const outros = faltando.filter((k) => k !== CHAVE_HORARIO && !campoPreenchivel(k));

            return (
              <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-body-sm">
                <span className="min-w-40 flex-1 font-semibold text-ink">
                  {f.nomeCompleto}
                  {faltando.length === 0 && <span className="ml-2 font-normal text-ink-muted">✓ completo</span>}
                </span>

                {[...digitaveis.values()].map((c) =>
                  c.opcoes ? (
                    <select
                      key={c.campo}
                      aria-label={`${c.rotulo} de ${f.nomeCompleto}`}
                      defaultValue=""
                      onChange={(e) => preencher(f.id, c.campo, e.target.value)}
                      className={CAMPO}
                    >
                      <option value="">{c.rotulo}</option>
                      {c.opcoes.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      key={c.campo}
                      aria-label={`${c.rotulo} de ${f.nomeCompleto}`}
                      placeholder={c.rotulo}
                      // salva ao sair do campo
                      onBlur={(e) => preencher(f.id, c.campo, e.target.value)}
                      className={CAMPO}
                    />
                  )
                )}

                {outros.length > 0 && (
                  <a href={linkCadastro(f.id)} target="_blank" rel="noreferrer" className="text-caption underline">
                    Completar no cadastro: {outros.map((k) => ROTULO.get(k) ?? k).join(", ")}
                  </a>
                )}

                {usaHorario &&
                  (f.jornada ? (
                    <span className="text-caption text-ink-muted">
                      ✓ {duracao(minutosDaSemana(f.jornada))} na semana{" "}
                      <button type="button" className="underline" onClick={() => setAgenda(f)}>
                        alterar
                      </button>
                    </span>
                  ) : (
                    <Button className="text-body-sm" onClick={() => setAgenda(f)}>
                      Preencher horário
                    </Button>
                  ))}
              </li>
            );
          })}
        </ul>

        {itens.some((i) => i.faltando.some((k) => k !== CHAVE_HORARIO && !campoPreenchivel(k))) && (
          <Button variant="secondary" className="text-body-sm" onClick={() => router.refresh()}>
            Já completei no cadastro, atualizar
          </Button>
        )}

        {agenda && (
          <AgendaHorario
            funcionarioId={agenda.id}
            nome={agenda.nomeCompleto}
            inicial={agenda.jornada}
            aoFechar={() => setAgenda(null)}
            aoSalvar={() => {
              setAgenda(null);
              router.refresh();
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}
