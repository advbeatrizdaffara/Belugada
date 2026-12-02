"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BuscaInput } from "@/components/ui/BuscaInput";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { FormularioDocumento, type ValoresDocumento } from "@/components/FormularioDocumento";
import { obterCamposDocumento } from "@/lib/schemas/documentoDinamico";
import { contemBusca } from "@/lib/normalizarTexto";
import { dataIsoParaUtc, formatarDataExtenso, hojeEmBrasilia } from "@/lib/formatadores";
import { agruparPorPasta, NOME_SEM_PASTA } from "@/lib/pastas";
import { IconePasta } from "@/components/documentos/IconePasta";
import { VARIAVEIS_DISPONIVEIS } from "@/lib/variaveis-disponiveis";
import type { DadosLote } from "@/lib/dadosLote";

const POR_CHAMADA = 5;
const ROTULO_VARIAVEL = new Map(VARIAVEIS_DISPONIVEIS.map((v) => [v.key, v.label]));
const classeSelect =
  "rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink outline-none focus:border-salvia-500";

interface ResultadoLote {
  funcionarioId: string;
  ok: boolean;
  documentoId?: string;
  erro?: string;
}

type Etapa = "editando" | "gerando" | "pronto";

function rotulos(chaves: string[]): string {
  return chaves.map((k) => ROTULO_VARIAVEL.get(k) ?? k).join(", ");
}

function unicos(valores: (string | null)[]): string[] {
  return [...new Set(valores.filter((v): v is string => !!v && v.trim() !== ""))].sort((a, b) =>
    a.localeCompare(b, "pt-BR")
  );
}

export function GerarEmLote({ empresaId, dados }: { empresaId: string; dados: DadosLote }) {
  const router = useRouter();
  const { documentos, funcionarios, empresaFaltando, pastas } = dados;

  const [documentoId, setDocumentoId] = useState("");
  const [buscaDocumento, setBuscaDocumento] = useState("");
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [buscaPessoa, setBuscaPessoa] = useState("");
  const [departamento, setDepartamento] = useState("");
  const [cargo, setCargo] = useState("");
  const [valores, setValores] = useState<ValoresDocumento>({});
  const [errosCampos, setErrosCampos] = useState<Record<string, string>>({});
  const [dataAssinatura, setDataAssinatura] = useState(hojeEmBrasilia);

  const [etapa, setEtapa] = useState<Etapa>("editando");
  const [erro, setErro] = useState("");
  const [feitos, setFeitos] = useState(0);
  const [resultados, setResultados] = useState<ResultadoLote[]>([]);
  const [baixando, setBaixando] = useState(false);

  const documento = documentos.find((d) => d.id === documentoId);
  const variaveisDoc = useMemo(() => new Set(documento?.variaveisDetectadas ?? []), [documento]);
  const campos = useMemo(() => obterCamposDocumento(documento?.variaveisDetectadas ?? []), [documento]);
  const usaDataAssinatura = variaveisDoc.has("data_assinatura");
  const dataAssinaturaUtc = dataIsoParaUtc(dataAssinatura);

  const faltandoPorFuncionario = useMemo(() => {
    const mapa = new Map<string, string[]>();
    for (const f of funcionarios) mapa.set(f.id, f.faltando.filter((k) => variaveisDoc.has(k)));
    return mapa;
  }, [funcionarios, variaveisDoc]);
  const empresaFaltandoDoc = empresaFaltando.filter((k) => variaveisDoc.has(k));

  const departamentos = useMemo(() => unicos(funcionarios.map((f) => f.departamento)), [funcionarios]);
  const cargos = useMemo(() => unicos(funcionarios.map((f) => f.cargo)), [funcionarios]);

  const visiveis = funcionarios.filter(
    (f) =>
      (!departamento || f.departamento === departamento) &&
      (!cargo || f.cargo === cargo) &&
      contemBusca(f.nomeCompleto, buscaPessoa)
  );
  const todosVisiveisMarcados = visiveis.length > 0 && visiveis.every((f) => selecionados.includes(f.id));
  const comFaltaSelecionados = selecionados.filter((id) => (faltandoPorFuncionario.get(id) ?? []).length > 0).length;

  const documentosVisiveis = documentos.filter((d) => d.id === documentoId || contemBusca(d.nome, buscaDocumento));
  const gruposDocumentos = agruparPorPasta(documentosVisiveis, pastas);
  const nomePorId = new Map(funcionarios.map((f) => [f.id, f.nomeCompleto]));
  const gerados = resultados.filter((r) => r.ok && r.documentoId);
  const falhas = resultados.filter((r) => !r.ok);

  function alternar(id: string) {
    setSelecionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function alternarVisiveis() {
    const ids = visiveis.map((f) => f.id);
    setSelecionados((prev) =>
      todosVisiveisMarcados ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])]
    );
  }

  function escolherDocumento(id: string) {
    setDocumentoId(id);
    setValores({});
    setErrosCampos({});
  }

  async function postar(url: string, corpo: unknown) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  async function gerar() {
    if (!documento) return;
    setErro("");
    setErrosCampos({});

    const base = { empresaId, templateId: documento.id, dadosEntrada: valores, dataAssinatura };

    // Confere os campos antes de gerar qualquer coisa.
    const validacao = await postar("/api/documentos/lote", { ...base, validar: true }).catch(() => null);
    if (!validacao?.res.ok) {
      setErro(validacao?.data?.error || "Não foi possível conferir os dados. Tente de novo.");
      setErrosCampos(validacao?.data?.camposInvalidos ?? {});
      return;
    }

    setEtapa("gerando");
    setFeitos(0);
    setResultados([]);
    const todos: ResultadoLote[] = [];

    for (let i = 0; i < selecionados.length; i += POR_CHAMADA) {
      const grupo = selecionados.slice(i, i + POR_CHAMADA);
      const resposta = await postar("/api/documentos/lote", { ...base, funcionarioIds: grupo }).catch(() => null);
      if (resposta?.res.ok) {
        todos.push(...(resposta.data.resultados as ResultadoLote[]));
      } else {
        // um grupo que falhou não derruba o resto
        const motivo = resposta?.data?.error || "Falha de conexão.";
        todos.push(...grupo.map((funcionarioId) => ({ funcionarioId, ok: false, erro: motivo })));
      }
      setFeitos(Math.min(i + POR_CHAMADA, selecionados.length));
      setResultados([...todos]);
    }

    const documentoIds = todos.filter((r) => r.ok && r.documentoId).map((r) => r.documentoId!);
    if (documentoIds.length > 0) {
      await postar("/api/documentos/lote/concluir", { empresaId, documentoIds }).catch(() => null);
    }
    setEtapa("pronto");
    router.refresh();
  }

  async function baixarZip() {
    setBaixando(true);
    setErro("");
    try {
      const { res, data } = await postar("/api/documentos/lote/links", {
        documentoIds: gerados.map((r) => r.documentoId),
      });
      if (!res.ok) throw new Error(data.error || "Não foi possível baixar os documentos.");

      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      for (const arquivo of data.arquivos as { nome: string; url: string }[]) {
        const r = await fetch(arquivo.url);
        if (r.ok) zip.file(arquivo.nome, await r.arrayBuffer());
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${(documento?.nome ?? "documentos").replace(/[^\p{L}\p{N} -]/gu, "").trim()} - lote.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível baixar os documentos.");
    } finally {
      setBaixando(false);
    }
  }

  function novoLote() {
    setEtapa("editando");
    setResultados([]);
    setSelecionados([]);
    setErro("");
  }

  if (documentos.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-body-sm text-ink-muted">
          Nenhum documento liberado para esta empresa ainda.
        </CardContent>
      </Card>
    );
  }

  if (etapa !== "editando") {
    const total = selecionados.length;
    return (
      <Card>
        <CardHeader>
          <CardTitle>{etapa === "gerando" ? "Gerando documentos..." : "Lote concluído"}</CardTitle>
          <CardDescription>
            {documento?.nome} · {feitos} de {total} funcionário(s)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ProgressBar
            value={total ? (feitos / total) * 100 : 0}
            variant={etapa === "pronto" && falhas.length === 0 ? "success" : "primary"}
            aria-label="Progresso da geração"
          />

          {etapa === "pronto" && (
            <>
              <p className="text-body-sm text-ink" role="status">
                {gerados.length} documento(s) gerado(s)
                {falhas.length > 0 && `, ${falhas.length} com erro`}.
              </p>

              {falhas.length > 0 && (
                <ul className="space-y-1 rounded-pa-md border border-border p-3 text-body-sm">
                  {falhas.map((r) => (
                    <li key={r.funcionarioId} className="flex flex-wrap justify-between gap-2">
                      <span className="text-ink">{nomePorId.get(r.funcionarioId) ?? "Funcionário"}</span>
                      <span className="text-caption text-red-600 dark:text-red-400">{r.erro}</span>
                    </li>
                  ))}
                </ul>
              )}

              {erro && (
                <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
                  {erro}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                {gerados.length > 0 && (
                  <Button variant="primary" className="text-body-sm" onClick={baixarZip} loading={baixando}>
                    {baixando ? "Montando .zip..." : `Baixar .zip (${gerados.length})`}
                  </Button>
                )}
                <Button variant="secondary" className="text-body-sm" onClick={novoLote} disabled={baixando}>
                  Gerar outro lote
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>1. Documento</CardTitle>
          <CardDescription>O mesmo documento sai para todos os funcionários escolhidos.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {documentos.length >= 6 && (
            <BuscaInput
              value={buscaDocumento}
              onChange={setBuscaDocumento}
              placeholder="Buscar documento..."
              aria-label="Buscar documento"
            />
          )}
          <fieldset className="space-y-3">
            <legend className="sr-only">Documento</legend>
            {gruposDocumentos.map(({ pasta, itens }) => (
              <div key={pasta?.id ?? "sem-pasta"} className="border border-border">
                <p className="flex items-center gap-2.5 border-b border-border bg-surface-alt px-3 py-2 text-body-sm font-semibold text-ink">
                  <IconePasta />
                  {pasta?.nome ?? NOME_SEM_PASTA}
                  <span className="font-normal text-ink-muted">({itens.length})</span>
                </p>
                <ul className="space-y-2 px-3 py-3">
                  {itens.map((d) => (
                    <li key={d.id} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="documento-lote"
                        id={`lote-doc-${d.id}`}
                        checked={documentoId === d.id}
                        onChange={() => escolherDocumento(d.id)}
                        className="accent-salvia-600"
                      />
                      <label htmlFor={`lote-doc-${d.id}`} className="text-body-sm text-ink">
                        {d.nome}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {documentosVisiveis.length === 0 && <p className="text-body-sm text-ink-muted">Nenhum documento encontrado.</p>}
          </fieldset>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Funcionários</CardTitle>
          <CardDescription>
            {selecionados.length} de {funcionarios.length} selecionado(s)
            {documento && comFaltaSelecionados > 0 && ` · ${comFaltaSelecionados} com dados faltando`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {funcionarios.length === 0 ? (
            <p className="text-body-sm text-ink-muted">Nenhum funcionário cadastrado nesta empresa.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-3">
                <BuscaInput
                  value={buscaPessoa}
                  onChange={setBuscaPessoa}
                  placeholder="Buscar funcionário..."
                  aria-label="Buscar funcionário"
                  className="min-w-48 flex-1"
                />
                {departamentos.length > 0 && (
                  <select
                    aria-label="Filtrar por setor"
                    value={departamento}
                    onChange={(e) => setDepartamento(e.target.value)}
                    className={classeSelect}
                  >
                    <option value="">Todos os setores</option>
                    {departamentos.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                )}
                {cargos.length > 0 && (
                  <select
                    aria-label="Filtrar por cargo"
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value)}
                    className={classeSelect}
                  >
                    <option value="">Todos os cargos</option>
                    {cargos.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-2 border-b border-border pb-2">
                <input
                  type="checkbox"
                  id="lote-todos"
                  checked={todosVisiveisMarcados}
                  onChange={alternarVisiveis}
                  disabled={visiveis.length === 0}
                  className="accent-salvia-600"
                />
                <label htmlFor="lote-todos" className="text-body-sm font-medium text-ink">
                  {departamento || cargo || buscaPessoa
                    ? `Marcar os ${visiveis.length} da lista`
                    : `Marcar todos (${visiveis.length})`}
                </label>
              </div>

              <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                {visiveis.map((f) => {
                  const falta = faltandoPorFuncionario.get(f.id) ?? [];
                  return (
                    <li key={f.id} className="flex items-start gap-2 py-2">
                      <input
                        type="checkbox"
                        id={`lote-func-${f.id}`}
                        checked={selecionados.includes(f.id)}
                        onChange={() => alternar(f.id)}
                        className="mt-1 accent-salvia-600"
                      />
                      <label htmlFor={`lote-func-${f.id}`} className="min-w-0 flex-1 text-body-sm">
                        <span className="text-ink">{f.nomeCompleto}</span>
                        <span className="block text-caption text-ink-muted">
                          {[f.cargo, f.departamento].filter(Boolean).join(" · ") || "Sem cargo ou setor"}
                        </span>
                        {documento && falta.length > 0 && (
                          <span className="block text-caption text-amber-700 dark:text-amber-400">
                            Faltando no cadastro: {rotulos(falta)}
                          </span>
                        )}
                      </label>
                    </li>
                  );
                })}
                {visiveis.length === 0 && (
                  <li className="py-2 text-body-sm text-ink-muted">Ninguém encontrado com esses filtros.</li>
                )}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {documento && (
        <Card>
          <CardHeader>
            <CardTitle>3. Preencher e gerar</CardTitle>
            <CardDescription>
              {campos.length > 0 || usaDataAssinatura
                ? "O que você preencher aqui vale para todos."
                : "Este documento usa só os dados do cadastro."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {empresaFaltandoDoc.length > 0 && (
              <p className="rounded-pa-md border border-amber-300 bg-amber-50 p-3 text-body-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Faltando no cadastro da empresa: {rotulos(empresaFaltandoDoc)}. Esses trechos sairão em branco.
              </p>
            )}

            {campos.length > 0 && (
              <FormularioDocumento campos={campos} valores={valores} onChange={setValores} erros={errosCampos} />
            )}

            {usaDataAssinatura && (
              <div className="flex flex-col gap-1">
                <label htmlFor="lote-data-assinatura" className="text-label font-semibold text-ink">
                  Data da assinatura
                </label>
                <input
                  id="lote-data-assinatura"
                  type="date"
                  value={dataAssinatura}
                  onChange={(e) => setDataAssinatura(e.target.value)}
                  aria-describedby="lote-data-assinatura-ajuda"
                  className={`w-fit ${classeSelect}`}
                />
                <p id="lote-data-assinatura-ajuda" className="text-caption text-ink-muted">
                  {dataAssinaturaUtc
                    ? `Sai como "${formatarDataExtenso(dataAssinaturaUtc)}" em todos os documentos.`
                    : "Escolha uma data válida."}
                </p>
              </div>
            )}

            {comFaltaSelecionados > 0 && (
              <p className="text-caption text-ink-muted">
                {comFaltaSelecionados} funcionário(s) com dados faltando: o documento sai com esses trechos em branco.
                Dá para completar o cadastro antes ou gerar assim mesmo.
              </p>
            )}

            {erro && (
              <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
                {erro}
              </p>
            )}

            <Button
              variant="primary"
              className="text-body-sm"
              onClick={gerar}
              disabled={selecionados.length === 0 || (usaDataAssinatura && !dataAssinaturaUtc)}
            >
              {selecionados.length === 0
                ? "Escolha os funcionários"
                : `Gerar para ${selecionados.length} funcionário(s)`}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
