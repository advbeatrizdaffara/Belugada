"use client";

import { useMemo, useRef, useState } from "react";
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
import { SemLiberacao } from "@/components/documentos/SemLiberacao";
import { VARIAVEIS_DISPONIVEIS } from "@/lib/variaveis-disponiveis";
import type { DadosLote } from "@/lib/dadosLote";
import { DadosFaltantes } from "@/components/horario/DadosFaltantes";
import { ConferirHorarios, ConfirmarAvisos, avisosDaPessoa } from "@/components/horario/ConferirHorarios";
import { CHAVE_HORARIO } from "@/lib/horario";

const POR_CHAMADA = 5;
/** Igual ao MAX_DOCUMENTOS de /api/documentos/lote/links. */
const LINKS_POR_CHAMADA = 500;
const ROTULO_VARIAVEL = new Map(VARIAVEIS_DISPONIVEIS.map((v) => [v.key, v.label]));
const classeSelect =
  "rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink outline-none focus:border-salvia-500";

interface ResultadoLote {
  funcionarioId: string;
  templateId: string;
  ok: boolean;
  documentoId?: string;
  erro?: string;
}

type Etapa = "editando" | "gerando" | "pronto";

/** Uma marca: este funcionário recebe este documento. */
function chave(templateId: string, funcionarioId: string): string {
  return `${templateId}|${funcionarioId}`;
}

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

  const [documentoIds, setDocumentoIds] = useState<string[]>([]);
  const [buscaDocumento, setBuscaDocumento] = useState("");
  // marcas de documentos desmarcados no passo 1 ficam guardadas: voltam se o documento for marcado de novo
  const [marcas, setMarcas] = useState<Set<string>>(() => new Set());
  const [buscaPessoa, setBuscaPessoa] = useState("");
  // qual dos documentos escolhidos está sendo marcado no passo 2
  const [passo, setPasso] = useState(0);
  const cartaoGerar = useRef<HTMLDivElement>(null);
  const [departamento, setDepartamento] = useState("");
  const [cargo, setCargo] = useState("");
  const [valores, setValores] = useState<ValoresDocumento>({});
  const [errosCampos, setErrosCampos] = useState<Record<string, string>>({});
  const [dataAssinatura, setDataAssinatura] = useState(hojeEmBrasilia);

  const [etapa, setEtapa] = useState<Etapa>("editando");
  const [erro, setErro] = useState("");
  const [feitos, setFeitos] = useState(0);
  const [total, setTotal] = useState(0);
  const [resultados, setResultados] = useState<ResultadoLote[]>([]);
  const [baixando, setBaixando] = useState(false);
  const [vias, setVias] = useState("2");
  const [frenteEVerso, setFrenteEVerso] = useState(false);
  const [montando, setMontando] = useState(false);
  const [ajustes, setAjustes] = useState<Record<string, string>>({});
  const [confirmando, setConfirmando] = useState(false);
  // quem já apareceu em "Dados que faltam": a etapa não some enquanto se preenche
  const [completados, setCompletados] = useState<Set<string>>(() => new Set());

  // na ordem da lista, não na ordem do clique
  const escolhidos = useMemo(
    () => documentos.filter((d) => documentoIds.includes(d.id)),
    [documentos, documentoIds]
  );
  const temDocumento = escolhidos.length > 0;
  const passoAtual = Math.max(0, Math.min(passo, escolhidos.length - 1));
  const docAtual = escolhidos[passoAtual];

  /** Para cada documento escolhido, quem vai recebê-lo (na ordem da lista de funcionários). */
  const destinatarios = useMemo(
    () =>
      escolhidos.map((d) => ({
        doc: d,
        funcionarioIds: funcionarios.filter((f) => marcas.has(chave(d.id, f.id))).map((f) => f.id),
      })),
    [escolhidos, funcionarios, marcas]
  );
  const docsPorFuncionario = useMemo(() => {
    const mapa = new Map<string, string[]>();
    for (const { doc, funcionarioIds } of destinatarios) {
      for (const id of funcionarioIds) mapa.set(id, [...(mapa.get(id) ?? []), doc.id]);
    }
    return mapa;
  }, [destinatarios]);
  const totalPrevisto = destinatarios.reduce((soma, d) => soma + d.funcionarioIds.length, 0);
  const docsComAlguem = useMemo(
    () => destinatarios.filter((d) => d.funcionarioIds.length > 0).map((d) => d.doc),
    [destinatarios]
  );

  // campo que aparece em mais de um documento é preenchido uma vez só
  const variaveisTodas = useMemo(
    () => [...new Set(docsComAlguem.flatMap((d) => d.variaveisDetectadas))],
    [docsComAlguem]
  );
  const variaveisDoc = useMemo(() => new Set(variaveisTodas), [variaveisTodas]);
  const campos = useMemo(() => obterCamposDocumento(variaveisTodas), [variaveisTodas]);
  const usaDataAssinatura = variaveisDoc.has("data_assinatura");
  const dataAssinaturaUtc = dataIsoParaUtc(dataAssinatura);
  const empresaFaltandoDoc = empresaFaltando.filter((k) => variaveisDoc.has(k));

  /** Dados faltando no cadastro de cada um, olhando só os documentos marcados para ele. */
  const faltandoPorFuncionario = useMemo(() => {
    const variaveisPorDoc = new Map(escolhidos.map((d) => [d.id, new Set(d.variaveisDetectadas)]));
    const mapa = new Map<string, string[]>();
    for (const f of funcionarios) {
      const docs = docsPorFuncionario.get(f.id) ?? [];
      mapa.set(
        f.id,
        f.faltando.filter((k) => docs.some((id) => variaveisPorDoc.get(id)?.has(k)))
      );
    }
    return mapa;
  }, [funcionarios, escolhidos, docsPorFuncionario]);

  // Dois documentos da mesma pasta para a mesma pessoa costuma ser engano
  // (ex.: dois aditivos de escala). Só avisa; pode ser de propósito.
  const pastaPorDoc = new Map(documentos.map((d) => [d.id, d.pastaId]));
  const comRepetidoNaPasta = funcionarios.filter((f) => {
    const pastasDele = (docsPorFuncionario.get(f.id) ?? []).map((id) => pastaPorDoc.get(id)).filter(Boolean);
    return new Set(pastasDele).size < pastasDele.length;
  });

  const comDocumento = funcionarios.filter((f) => docsPorFuncionario.has(f.id));
  const semDocumento = funcionarios.length - comDocumento.length;
  const comFaltaMarcados = comDocumento.filter((f) => (faltandoPorFuncionario.get(f.id) ?? []).length > 0).length;

  const docsDoHorario = new Set(escolhidos.filter((d) => d.variaveisDetectadas.includes(CHAVE_HORARIO)).map((d) => d.id));
  const usaHorario = (id: string) => (docsPorFuncionario.get(id) ?? []).some((d) => docsDoHorario.has(d));
  const comHorario = comDocumento
    .filter((f) => usaHorario(f.id))
    .map((f) => ({ id: f.id, nome: f.nomeCompleto, jornada: f.jornada }));
  const comAvisos = comHorario.filter((p) => avisosDaPessoa(p).length > 0);

  const comPendencia = comDocumento.filter((f) => (faltandoPorFuncionario.get(f.id) ?? []).length > 0);
  if (comPendencia.some((f) => !completados.has(f.id))) {
    setCompletados(new Set([...completados, ...comPendencia.map((f) => f.id)]));
  }
  const itensFaltando = comDocumento
    .filter((f) => completados.has(f.id))
    .map((f) => ({ funcionario: f, faltando: faltandoPorFuncionario.get(f.id) ?? [], usaHorario: usaHorario(f.id) }));

  const departamentos = useMemo(() => unicos(funcionarios.map((f) => f.departamento)), [funcionarios]);
  const cargos = useMemo(() => unicos(funcionarios.map((f) => f.cargo)), [funcionarios]);
  const filtrando = !!(departamento || cargo || buscaPessoa);

  const visiveis = funcionarios.filter(
    (f) =>
      (!departamento || f.departamento === departamento) &&
      (!cargo || f.cargo === cargo) &&
      contemBusca(f.nomeCompleto, buscaPessoa)
  );

  const documentosVisiveis = documentos.filter(
    (d) => documentoIds.includes(d.id) || contemBusca(d.nome, buscaDocumento)
  );
  const gruposDocumentos = agruparPorPasta(documentosVisiveis, pastas);
  const nomePorId = new Map(funcionarios.map((f) => [f.id, f.nomeCompleto]));
  const nomeDocPorId = new Map(documentos.map((d) => [d.id, d.nome]));
  const gerados = resultados.filter((r) => r.ok && r.documentoId);
  const falhas = resultados.filter((r) => !r.ok);
  const docsNoResultado = new Set(resultados.map((r) => r.templateId));

  function alternarDocumento(id: string) {
    // o que já foi preenchido continua: os campos em comum servem para o documento novo também
    setDocumentoIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setErrosCampos({});
  }

  function alternarMarca(templateId: string, funcionarioId: string) {
    setMarcas((prev) => {
      const prox = new Set(prev);
      const k = chave(templateId, funcionarioId);
      if (prox.has(k)) prox.delete(k);
      else prox.add(k);
      return prox;
    });
  }

  function irParaPasso(i: number) {
    setPasso(i);
    // filtro de um documento não passa para o próximo: esconderia gente sem avisar
    setBuscaPessoa("");
    setDepartamento("");
    setCargo("");
  }

  /** Outros documentos da mesma pasta que a pessoa já vai assinar (ex.: outro aditivo). */
  function jaAssina(funcionarioId: string, doc: { id: string; pastaId: string | null }): string[] {
    if (!doc.pastaId) return [];
    return (docsPorFuncionario.get(funcionarioId) ?? [])
      .filter((id) => id !== doc.id && pastaPorDoc.get(id) === doc.pastaId)
      .map((id) => nomeDocPorId.get(id) ?? "outro documento");
  }

  function colunaToda(templateId: string): boolean {
    return visiveis.length > 0 && visiveis.every((f) => marcas.has(chave(templateId, f.id)));
  }

  /** Marca ou desmarca o documento para todos que estão aparecendo na lista. */
  function alternarColuna(templateId: string) {
    const marcar = !colunaToda(templateId);
    setMarcas((prev) => {
      const prox = new Set(prev);
      for (const f of visiveis) {
        const k = chave(templateId, f.id);
        if (marcar) prox.add(k);
        else prox.delete(k);
      }
      return prox;
    });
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

  async function gerar(semConfirmar = false) {
    if (totalPrevisto === 0) return;
    if (!semConfirmar && comAvisos.length > 0) return setConfirmando(true);
    setConfirmando(false);
    setErro("");
    setErrosCampos({});

    const base = { empresaId, dadosEntrada: valores, dataAssinatura };
    const tarefas = destinatarios.filter((d) => d.funcionarioIds.length > 0);

    // Confere os campos de cada documento antes de gerar qualquer coisa.
    const validacoes = await Promise.all(
      tarefas.map(({ doc }) =>
        postar("/api/documentos/lote", { ...base, templateId: doc.id, validar: true }).catch(() => null)
      )
    );
    const invalidos: Record<string, string> = {};
    let primeiroErro = "";
    validacoes.forEach((v, i) => {
      if (v?.res.ok) return;
      Object.assign(invalidos, v?.data?.camposInvalidos ?? {});
      if (!primeiroErro) {
        const motivo = v?.data?.error || "Não foi possível conferir os dados. Tente de novo.";
        primeiroErro = tarefas.length > 1 ? `${tarefas[i].doc.nome}: ${motivo}` : motivo;
      }
    });
    if (primeiroErro) {
      setErro(primeiroErro);
      setErrosCampos(invalidos);
      return;
    }

    setEtapa("gerando");
    setFeitos(0);
    setTotal(totalPrevisto);
    setResultados([]);
    const todos: ResultadoLote[] = [];

    for (const { doc, funcionarioIds } of tarefas) {
      for (let i = 0; i < funcionarioIds.length; i += POR_CHAMADA) {
        const grupo = funcionarioIds.slice(i, i + POR_CHAMADA);
        const resposta = await postar("/api/documentos/lote", {
          ...base,
          templateId: doc.id,
          funcionarioIds: grupo,
          ajustes,
        }).catch(() => null);
        if (resposta?.res.ok) {
          const parciais = resposta.data.resultados as Omit<ResultadoLote, "templateId">[];
          todos.push(...parciais.map((r) => ({ ...r, templateId: doc.id })));
        } else {
          // um grupo que falhou não derruba o resto
          const motivo = resposta?.data?.error || "Falha de conexão.";
          todos.push(...grupo.map((funcionarioId) => ({ funcionarioId, templateId: doc.id, ok: false, erro: motivo })));
        }
        setFeitos(todos.length);
        setResultados([...todos]);
      }
    }

    const documentoIdsGerados = todos.filter((r) => r.ok && r.documentoId).map((r) => r.documentoId!);
    if (documentoIdsGerados.length > 0) {
      await postar("/api/documentos/lote/concluir", { empresaId, documentoIds: documentoIdsGerados }).catch(() => null);
    }
    setEtapa("pronto");
    router.refresh();
  }

  async function baixarZip() {
    setBaixando(true);
    setErro("");
    try {
      const variosDocumentos = docsNoResultado.size > 1;
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const ids = gerados.map((r) => r.documentoId!);

      // a rota aceita até LINKS_POR_CHAMADA por vez; com vários documentos o lote passa disso fácil
      for (let i = 0; i < ids.length; i += LINKS_POR_CHAMADA) {
        const { res, data } = await postar("/api/documentos/lote/links", {
          documentoIds: ids.slice(i, i + LINKS_POR_CHAMADA),
          // com vários documentos, uma pasta por funcionário no .zip
          pastaPorFuncionario: variosDocumentos,
        });
        if (!res.ok) throw new Error(data.error || "Não foi possível baixar os documentos.");

        for (const arquivo of data.arquivos as { nome: string; url: string }[]) {
          const r = await fetch(arquivo.url);
          if (!r.ok) continue;
          // nomes iguais vindos de chamadas diferentes não se sobrescrevem
          const ponto = arquivo.nome.lastIndexOf(".");
          let nome = arquivo.nome;
          for (let n = 2; zip.file(nome); n++) nome = `${arquivo.nome.slice(0, ponto)}-${n}${arquivo.nome.slice(ponto)}`;
          zip.file(nome, await r.arrayBuffer());
        }
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const unico = [...docsNoResultado][0];
      const nomeZip = variosDocumentos ? "Documentos" : (nomeDocPorId.get(unico) ?? "Documentos");
      link.download = `${nomeZip.replace(/[^\p{L}\p{N} -]/gu, "").trim()} - lote.zip`;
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

  const quantidadeVias = Number(vias);
  const viasValidas = Number.isInteger(quantidadeVias) && quantidadeVias >= 1 && quantidadeVias <= 10;

  /** Um Word só, com todos os documentos: os de cada funcionário juntos. */
  async function baixarParaImprimir() {
    setMontando(true);
    setErro("");
    try {
      const posicao = (ids: { id: string }[], id: string) => ids.findIndex((x) => x.id === id);
      const ids = [...gerados]
        .sort(
          (a, b) =>
            posicao(funcionarios, a.funcionarioId) - posicao(funcionarios, b.funcionarioId) ||
            posicao(documentos, a.templateId) - posicao(documentos, b.templateId)
        )
        .map((r) => r.documentoId!);

      const urlPorId = new Map<string, string>();
      for (let i = 0; i < ids.length; i += LINKS_POR_CHAMADA) {
        const { res, data } = await postar("/api/documentos/lote/links", {
          documentoIds: ids.slice(i, i + LINKS_POR_CHAMADA),
        });
        if (!res.ok) throw new Error(data.error || "Não foi possível baixar os documentos.");
        for (const a of data.arquivos as { documentoId: string; url: string }[]) urlPorId.set(a.documentoId, a.url);
      }

      const arquivos: ArrayBuffer[] = [];
      for (const id of ids) {
        const url = urlPorId.get(id);
        const r = url ? await fetch(url) : null;
        // melhor avisar do que imprimir o pacote faltando um documento
        if (!r?.ok) throw new Error("Não foi possível baixar todos os documentos. Tente de novo.");
        arquivos.push(await r.arrayBuffer());
      }

      const { juntarDocx } = await import("@/lib/juntarDocx");
      const saida = juntarDocx(arquivos, { vias: quantidadeVias, frenteEVerso });
      const blob = new Blob([saida as BlobPart], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Para imprimir - ${frenteEVerso ? "frente e verso" : "so frente"} - ${quantidadeVias} via(s).docx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível montar o arquivo para imprimir.");
    } finally {
      setMontando(false);
    }
  }

  function novoLote() {
    setEtapa("editando");
    setResultados([]);
    setMarcas(new Set());
    setAjustes({});
    setCompletados(new Set());
    irParaPasso(0);
    setErro("");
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

  if (etapa !== "editando") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{etapa === "gerando" ? "Gerando documentos..." : "Lote concluído"}</CardTitle>
          <CardDescription>
            {feitos} de {total} documento(s)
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
                    <li key={`${r.templateId}-${r.funcionarioId}`} className="flex flex-wrap justify-between gap-2">
                      <span className="text-ink">
                        {nomePorId.get(r.funcionarioId) ?? "Funcionário"}
                        {docsNoResultado.size > 1 && (
                          <span className="text-ink-muted"> · {nomeDocPorId.get(r.templateId) ?? "Documento"}</span>
                        )}
                      </span>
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

              {gerados.length > 0 && (
                <fieldset className="space-y-3 border border-border p-4 text-body-sm">
                  <legend className="px-1 font-semibold text-ink">Para imprimir</legend>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-ink">
                    <span>Como vai imprimir:</span>
                    {[false, true].map((verso) => (
                      <label key={String(verso)} className="flex items-center gap-1.5">
                        <input
                          type="radio"
                          name="lados"
                          checked={frenteEVerso === verso}
                          onChange={() => setFrenteEVerso(verso)}
                          className="accent-salvia-600"
                        />
                        {verso ? "Frente e verso" : "Só frente"}
                      </label>
                    ))}
                    <label className="flex items-center gap-2">
                      Número de vias
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={vias}
                        onChange={(e) => setVias(e.target.value)}
                        className={`w-20 ${classeSelect}`}
                      />
                    </label>
                  </div>
                  <p className="text-amber-700 dark:text-amber-400">
                    {frenteEVerso
                      ? "Antes de imprimir: confira se a impressora está em “frente e verso”."
                      : "Antes de imprimir: confira se a impressora está em “somente frente”."}
                  </p>
                  <Button
                    variant="primary"
                    className="text-body-sm"
                    onClick={baixarParaImprimir}
                    loading={montando}
                    disabled={!viasValidas || baixando}
                  >
                    {montando ? "Juntando os documentos..." : "Baixar para imprimir"}
                  </Button>
                </fieldset>
              )}

              <div className="flex flex-wrap gap-3">
                {gerados.length > 0 && (
                  <Button variant="secondary" className="text-body-sm" onClick={baixarZip} loading={baixando} disabled={montando}>
                    {baixando ? "Montando .zip..." : `Baixar .zip (${gerados.length})`}
                  </Button>
                )}
                <Button variant="secondary" className="text-body-sm" onClick={novoLote} disabled={baixando || montando}>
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
          <CardTitle>1. Documentos</CardTitle>
          <CardDescription>
            {temDocumento
              ? `${escolhidos.length} selecionado(s). No próximo passo você diz quem assina cada um.`
              : "Escolha um ou mais. No próximo passo você diz quem assina cada um."}
          </CardDescription>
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
            <legend className="sr-only">Documentos</legend>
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
                        type="checkbox"
                        id={`lote-doc-${d.id}`}
                        checked={documentoIds.includes(d.id)}
                        onChange={() => alternarDocumento(d.id)}
                        className="accent-salvia-600"
                      />
                      <label htmlFor={`lote-doc-${d.id}`} className="text-body-sm text-ink">
                        {d.nome}
                      </label>
                      <SemLiberacao liberado={d.liberado} />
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
          <CardTitle>2. Quem assina cada documento</CardTitle>
          <CardDescription>
            {!temDocumento
              ? "Escolha os documentos acima para marcar quem assina cada um."
              : `${comDocumento.length} de ${funcionarios.length} funcionário(s) com documento · ${totalPrevisto} documento(s) no lote`}
            {temDocumento && comFaltaMarcados > 0 && ` · ${comFaltaMarcados} com dados faltando`}
          </CardDescription>
        </CardHeader>
        {docAtual && (
          <CardContent className="space-y-4">
            {funcionarios.length === 0 ? (
              <p className="text-body-sm text-ink-muted">Nenhum funcionário cadastrado nesta empresa.</p>
            ) : (
              <>
                {escolhidos.length > 1 && (
                  <div className="space-y-2">
                    <p className="text-caption text-ink-muted" role="status">
                      Documento {passoAtual + 1} de {escolhidos.length}
                    </p>
                    <ol className="flex gap-1.5">
                      {destinatarios.map(({ doc, funcionarioIds }, i) => (
                        <li key={doc.id} className="flex-1">
                          <button
                            type="button"
                            onClick={() => irParaPasso(i)}
                            aria-current={i === passoAtual ? "step" : undefined}
                            aria-label={`${doc.nome}: ${funcionarioIds.length} pessoa(s) marcada(s)`}
                            title={doc.nome}
                            className="block w-full py-1.5"
                          >
                            <span
                              className={[
                                "block h-2.5",
                                funcionarioIds.length > 0 ? "bg-salvia-600" : "bg-pedra-200 dark:bg-pedra-700",
                                i === passoAtual ? "outline outline-2 outline-offset-2 outline-ink" : "",
                              ].join(" ")}
                            />
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <div>
                  <h3 className="text-h3 text-ink">Quem assina: {docAtual.nome}?</h3>
                  <p className="mt-1 text-body-sm text-ink-muted">
                    {escolhidos.length > 1
                      ? "Marque as pessoas e avance. Um documento por vez."
                      : "Marque as pessoas que vão assinar."}
                  </p>
                </div>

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

                <fieldset className="border border-border">
                  <legend className="sr-only">Quem assina {docAtual.nome}</legend>
                  <label className="flex cursor-pointer items-center gap-3 border-b-2 border-salvia-600 bg-salvia-50 px-4 py-3 text-body font-semibold text-ink dark:bg-salvia-900">
                    <input
                      type="checkbox"
                      checked={colunaToda(docAtual.id)}
                      ref={(el) => {
                        if (!el) return;
                        const marcados = visiveis.filter((f) => marcas.has(chave(docAtual.id, f.id))).length;
                        el.indeterminate = marcados > 0 && marcados < visiveis.length;
                      }}
                      onChange={() => alternarColuna(docAtual.id)}
                      disabled={visiveis.length === 0}
                      className="h-5 w-5 shrink-0 accent-salvia-600"
                    />
                    {filtrando ? `Selecionar os ${visiveis.length} da lista` : "Selecionar todos"}
                    <span className="text-caption font-normal text-ink-muted">
                      ({destinatarios[passoAtual].funcionarioIds.length} de {funcionarios.length} marcados)
                    </span>
                  </label>
                  <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto">
                    {visiveis.map((f) => {
                      const marcado = marcas.has(chave(docAtual.id, f.id));
                      const falta = marcado ? f.faltando.filter((k) => docAtual.variaveisDetectadas.includes(k)) : [];
                      const outros = jaAssina(f.id, docAtual);
                      return (
                        <li key={f.id}>
                          <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-surface-alt">
                            <input
                              type="checkbox"
                              checked={marcado}
                              onChange={() => alternarMarca(docAtual.id, f.id)}
                              className="h-5 w-5 shrink-0 accent-salvia-600"
                            />
                            <span className="min-w-0 text-body-sm">
                              <span className="block font-semibold text-ink">{f.nomeCompleto}</span>
                              <span className="block text-caption text-ink-muted">
                                {[f.cargo, f.departamento].filter(Boolean).join(" · ") || "Sem cargo ou setor"}
                              </span>
                              {outros.length > 0 && (
                                <span className="block text-caption text-amber-700 dark:text-amber-400">
                                  Já assina: {outros.join(", ")}
                                </span>
                              )}
                              {falta.length > 0 && (
                                <span className="block text-caption text-amber-700 dark:text-amber-400">
                                  Faltando no cadastro: {rotulos(falta)}
                                </span>
                              )}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                    {visiveis.length === 0 && (
                      <li className="px-4 py-3 text-body-sm text-ink-muted">Ninguém encontrado com esses filtros.</li>
                    )}
                  </ul>
                </fieldset>

                {escolhidos.length > 1 && (
                  <div className="flex flex-wrap justify-between gap-3">
                    <Button
                      variant="secondary"
                      className="text-body-sm"
                      onClick={() => irParaPasso(passoAtual - 1)}
                      disabled={passoAtual === 0}
                    >
                      Anterior
                    </Button>
                    {passoAtual < escolhidos.length - 1 ? (
                      <Button variant="primary" className="text-body-sm" onClick={() => irParaPasso(passoAtual + 1)}>
                        Próximo documento
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        className="text-body-sm"
                        onClick={() => cartaoGerar.current?.scrollIntoView({ behavior: "smooth" })}
                      >
                        Terminei, conferir
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}
          </CardContent>
        )}
      </Card>

      {temDocumento && itensFaltando.length > 0 && <DadosFaltantes empresaId={empresaId} itens={itensFaltando} />}

      {temDocumento && (
        <div ref={cartaoGerar}>
        <Card>
          <CardHeader>
            <CardTitle>{itensFaltando.length > 0 ? 4 : 3}. Conferir e gerar</CardTitle>
            <CardDescription>
              {campos.length > 0 || usaDataAssinatura
                ? "O que você preencher aqui vale para todos os documentos do lote."
                : "Os documentos marcados usam só os dados do cadastro."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {totalPrevisto > 0 && (
              <ul className="divide-y divide-border border border-border">
                {destinatarios.map(({ doc, funcionarioIds }) => (
                  <li key={doc.id} className="px-4 py-2.5 text-body-sm">
                    <span className="block font-semibold text-ink">{doc.nome}</span>
                    <span className="block text-ink-muted">
                      {funcionarioIds.length === 0
                        ? "Ninguém marcado: não será gerado."
                        : funcionarioIds.length === funcionarios.length && funcionarios.length > 1
                          ? `Todos (${funcionarios.length} pessoas)`
                          : funcionarioIds.map((id) => nomePorId.get(id)).join(", ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {empresaFaltandoDoc.length > 0 && (
              <p className="rounded-pa-md border border-amber-300 bg-amber-50 p-3 text-body-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Faltando no cadastro da empresa{dados.cnpjs.length > 1 ? " (em algum dos CNPJs em uso)" : ""}: {rotulos(empresaFaltandoDoc)}. Esses trechos sairão em branco.
              </p>
            )}

            {comHorario.length > 0 && <ConferirHorarios pessoas={comHorario} ajustes={ajustes} aoAjustar={setAjustes} />}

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

            {totalPrevisto > 0 && (comFaltaMarcados > 0 || semDocumento > 0 || comRepetidoNaPasta.length > 0) && (
              <ul className="space-y-1 text-caption text-ink-muted">
                {semDocumento > 0 && (
                  <li>
                    Não vão receber nenhum documento:{" "}
                    {funcionarios
                      .filter((f) => !docsPorFuncionario.has(f.id))
                      .map((f) => f.nomeCompleto)
                      .join(", ")}
                    .
                  </li>
                )}
                {comRepetidoNaPasta.length > 0 && (
                  <li className="text-amber-700 dark:text-amber-400">
                    {comRepetidoNaPasta.length} funcionário(s) com mais de um documento da mesma pasta:{" "}
                    {comRepetidoNaPasta.map((f) => f.nomeCompleto).join(", ")}. Confira se não foi engano.
                  </li>
                )}
                {comFaltaMarcados > 0 && (
                  <li>
                    {comFaltaMarcados} funcionário(s) com dados faltando: o documento sai com esses trechos em branco.
                    Dá para completar o cadastro antes ou gerar assim mesmo.
                  </li>
                )}
              </ul>
            )}

            {erro && (
              <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
                {erro}
              </p>
            )}

            <Button
              variant="primary"
              className="text-body-sm"
              onClick={() => gerar()}
              disabled={totalPrevisto === 0 || (usaDataAssinatura && !dataAssinaturaUtc)}
            >
              {totalPrevisto === 0
                ? "Marque quem assina cada documento"
                : `Gerar ${totalPrevisto} documento(s) para ${comDocumento.length} funcionário(s)`}
            </Button>

            {confirmando && (
              <ConfirmarAvisos pessoas={comAvisos} aoVoltar={() => setConfirmando(false)} aoGerar={() => gerar(true)} />
            )}
          </CardContent>
        </Card>
        </div>
      )}
    </div>
  );
}
