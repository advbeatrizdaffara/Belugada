"use client";

import { useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BuscaInput } from "@/components/ui/BuscaInput";
import { IconePasta } from "@/components/documentos/IconePasta";
import { SemLiberacao } from "@/components/documentos/SemLiberacao";
import { baixarModeloParaPreencher, baixarTodosParaPreencher, confirmarDadosEmFalta } from "@/lib/baixarParaPreencher";
import { agruparPorPasta, NOME_SEM_PASTA } from "@/lib/pastas";
import { contemBusca } from "@/lib/normalizarTexto";
import type { DadosLote } from "@/lib/dadosLote";
import { SeletorCnpj } from "@/components/SeletorCnpj";

function Lacuna() {
  return <mark className="bg-[#fff200] px-0.5 text-[#111]">XXXXX</mark>;
}

/** Baixa modelos só com os dados da empresa, para completar o restante à mão. */
export function ParaPreencher({ empresaId, dados }: { empresaId: string; dados: DadosLote }) {
  const { documentos, pastas, cnpjs } = dados;
  const [unidadeId, setUnidadeId] = useState("");
  const empresa = cnpjs.find((c) => c.id === unidadeId) ?? cnpjs[0];
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [baixando, setBaixando] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [erro, setErro] = useState("");

  const selecionados = documentos.filter((d) => escolhidos.includes(d.id));
  // "Marcar todos" fica nos liberados, para o admin não marcar a biblioteca inteira sem querer
  const liberados = documentos.filter((d) => d.liberado);
  const alvoDeTodos = liberados.length > 0 ? liberados : documentos;
  const todos = alvoDeTodos.length > 0 && alvoDeTodos.every((d) => escolhidos.includes(d.id));
  const grupos = agruparPorPasta(
    documentos.filter((d) => escolhidos.includes(d.id) || contemBusca(d.nome, busca)),
    pastas
  );

  async function baixar() {
    const faltam = [...new Set(selecionados.flatMap((d) => empresa.faltaPorDocumento[d.id] ?? []))];
    if (!confirmarDadosEmFalta(faltam)) return;
    setErro("");
    setProgresso(0);
    setBaixando(true);
    const falha =
      selecionados.length === 1
        ? await baixarModeloParaPreencher(empresaId, "TRABALHISTA", selecionados[0], empresa.id)
        : await baixarTodosParaPreencher(empresaId, "TRABALHISTA", selecionados, pastas, setProgresso, empresa.id);
    setBaixando(false);
    if (falha) setErro(falha);
  }

  if (documentos.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-body-sm text-ink-muted">
          Nenhum documento disponível para esta empresa ainda.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>1. Documentos</CardTitle>
          <CardDescription>Marque um ou mais.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-end gap-3">
            {documentos.length >= 6 && (
              <BuscaInput value={busca} onChange={setBusca} placeholder="Buscar documento..." aria-label="Buscar documento" className="min-w-48 flex-1" />
            )}
            <Button variant="secondary" className="text-body-sm" onClick={() => setEscolhidos(todos ? [] : alvoDeTodos.map((d) => d.id))}>
              {todos ? "Desmarcar todos" : liberados.length > 0 && liberados.length < documentos.length ? "Marcar todos os liberados" : "Marcar todos"}
            </Button>
          </div>
          <fieldset className="space-y-3">
            <legend className="sr-only">Documentos</legend>
            {grupos.map(({ pasta, itens }) => (
              <div key={pasta?.id ?? "sem-pasta"} className="border border-border">
                <p className="flex items-center gap-2.5 border-b border-border bg-surface-alt px-3 py-2 text-body-sm font-semibold text-ink">
                  <IconePasta />
                  {pasta?.nome ?? NOME_SEM_PASTA}
                  <span className="font-normal text-ink-muted">({itens.length})</span>
                </p>
                <ul className="space-y-2 px-3 py-3">
                  {itens.map((d) => (
                    <li key={d.id}>
                      <label className="flex cursor-pointer items-center gap-2 text-body-sm text-ink">
                        <input
                          type="checkbox"
                          checked={escolhidos.includes(d.id)}
                          onChange={() => setEscolhidos((e) => (e.includes(d.id) ? e.filter((x) => x !== d.id) : [...e, d.id]))}
                          className="accent-salvia-600"
                        />
                        {d.nome}
                        <SemLiberacao liberado={d.liberado} />
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {grupos.length === 0 && <p className="text-body-sm text-ink-muted">Nenhum documento encontrado.</p>}
          </fieldset>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Como vai sair</CardTitle>
          <CardDescription>Word com os dados da empresa preenchidos. Exemplo:</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {cnpjs.length > 1 && (
            <SeletorCnpj opcoes={cnpjs} valor={empresa.id} onChange={setUnidadeId} rotulo="Com os dados de qual CNPJ?" />
          )}
          <p className="border border-border bg-white p-4 text-body-sm leading-8 text-[#22302a]">
            De um lado, <strong>{empresa.razaoSocial}</strong>, inscrita no CNPJ sob nº {empresa.cnpj}, e <Lacuna />, inscrito no CPF sob o
            nº <Lacuna />, residente em <Lacuna />.
          </p>
        </CardContent>
      </Card>

      {erro && (
        <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="primary" className="text-body-sm" onClick={baixar} loading={baixando} disabled={selecionados.length === 0}>
          {baixando && selecionados.length > 1
            ? `Preparando ${progresso}/${selecionados.length}`
            : selecionados.length > 1
              ? "Baixar .zip para preencher"
              : "Baixar para preencher"}
        </Button>
        <span role="status" className="text-body-sm text-ink-muted">
          {selecionados.length} modelo(s) selecionado(s)
        </span>
      </div>
    </div>
  );
}
