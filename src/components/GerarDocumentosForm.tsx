"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { FinalidadeDocumento } from "@prisma/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BuscaInput } from "@/components/ui/BuscaInput";
import { OperationProgress } from "@/components/ui/OperationProgress";
import { useOperacaoEmEtapas } from "@/hooks/useOperacaoEmEtapas";
import { FormularioDocumento, type ValoresDocumento } from "@/components/FormularioDocumento";
import { obterCamposDocumento } from "@/lib/schemas/documentoDinamico";
import { contemBusca } from "@/lib/normalizarTexto";
import { dataIsoParaUtc, formatarDataExtenso, hojeEmBrasilia } from "@/lib/formatadores";

interface Template {
  id: string;
  nome: string;
  finalidade: FinalidadeDocumento;
  variaveisDetectadas: string[];
  /** Data (já formatada) da última geração pra este funcionário, se houver. */
  geradoEm: string | null;
}

interface ResultadoGeracao {
  template: string;
  documentoId?: string;
  erro?: string;
  ok?: boolean;
}

const ETAPAS_GERACAO = ["Preenchendo dados...", "Compilando documento...", "Quase lá..."];
const ETAPAS_BAIXAR_TODOS = ["Baixando documentos...", "Compactando .zip..."];
const MINIMO_PARA_BUSCA = 6;

export default function GerarDocumentosForm({
  funcionarioId,
  templatesDisponiveis,
}: {
  funcionarioId: string;
  templatesDisponiveis: Template[];
}) {
  const router = useRouter();
  const pack = templatesDisponiveis.filter((t) => t.finalidade === "PACK");
  const contratos = templatesDisponiveis.filter((t) => t.finalidade === "CONTRATO");
  const avulsos = templatesDisponiveis.filter((t) => t.finalidade === "AVULSO");

  // Só o pack vem marcado, e só o que ainda não saiu pra este funcionário.
  const [selecionados, setSelecionados] = useState<string[]>(
    pack.filter((t) => !t.geradoEm).map((t) => t.id)
  );
  const [contratoId, setContratoId] = useState("");
  const [busca, setBusca] = useState("");
  const [dataAssinatura, setDataAssinatura] = useState(hojeEmBrasilia);
  const [resultados, setResultados] = useState<ResultadoGeracao[]>([]);
  const [valoresPorTemplate, setValoresPorTemplate] = useState<Record<string, ValoresDocumento>>({});
  const geracao = useOperacaoEmEtapas(ETAPAS_GERACAO);
  const download = useOperacaoEmEtapas(ETAPAS_BAIXAR_TODOS);

  const gerados = resultados.filter((r) => r.ok);
  const idsParaGerar = contratoId ? [contratoId, ...selecionados] : selecionados;
  const usamDataAssinatura = templatesDisponiveis.filter(
    (t) => idsParaGerar.includes(t.id) && t.variaveisDetectadas.includes("data_assinatura")
  ).length;
  const dataAssinaturaUtc = dataIsoParaUtc(dataAssinatura);

  const camposPorTemplate = useMemo(() => {
    const mapa: Record<string, ReturnType<typeof obterCamposDocumento>> = {};
    for (const t of templatesDisponiveis) mapa[t.id] = obterCamposDocumento(t.variaveisDetectadas);
    return mapa;
  }, [templatesDisponiveis]);

  function alternar(id: string) {
    setSelecionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function gerar() {
    geracao.executar(async () => {
      setResultados([]);

      const res = await fetch(`/api/empresa/funcionarios/${funcionarioId}/gerar-documentos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templates: idsParaGerar.map((id) => ({ templateId: id, dadosEntrada: valoresPorTemplate[id] ?? {} })),
          dataAssinatura,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao gerar documentos.");

      setResultados(data.resultados || []);
      router.refresh();
    });
  }

  async function baixar(documentoId: string) {
    const res = await fetch(`/api/documentos/${documentoId}/download`);
    const data = await res.json();
    if (data.url) window.open(data.url, "_blank");
  }

  function baixarTodos() {
    download.executar(async () => {
      const res = await fetch(`/api/empresa/funcionarios/${funcionarioId}/baixar-todos`);

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Erro ao montar o arquivo .zip.");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;

      const disposition = res.headers.get("Content-Disposition") || "";
      const match = disposition.match(/filename="(.+)"/);
      link.download = match ? match[1] : "documentos.zip";

      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    });
  }

  function campos(t: Template) {
    const lista = camposPorTemplate[t.id] ?? [];
    if (lista.length === 0) return null;
    return (
      <div className="mt-2 ml-6 rounded-pa-md border border-border bg-surface-alt p-3">
        <FormularioDocumento
          campos={lista}
          valores={valoresPorTemplate[t.id] ?? {}}
          onChange={(v) => setValoresPorTemplate((atual) => ({ ...atual, [t.id]: v }))}
        />
      </div>
    );
  }

  function itemCheckbox(t: Template) {
    const selecionado = selecionados.includes(t.id);
    return (
      <li key={t.id}>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id={`gerar-${t.id}`}
            checked={selecionado}
            onChange={() => alternar(t.id)}
            className="accent-navy-600"
          />
          <label htmlFor={`gerar-${t.id}`} className="text-body-sm text-ink">
            {t.nome}
          </label>
          <JaGerado data={t.geradoEm} />
        </div>
        {selecionado && campos(t)}
      </li>
    );
  }

  const avulsosVisiveis = avulsos.filter((t) => selecionados.includes(t.id) || contemBusca(t.nome, busca));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gerar documentos</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {templatesDisponiveis.length === 0 && (
          <p className="text-body-sm text-ink-muted">Nenhum documento liberado para esta empresa ainda.</p>
        )}

        {contratos.length > 0 && (
          <fieldset>
            <legend className="text-label font-semibold text-ink">Contrato</legend>
            <p className="mt-0.5 text-caption text-ink-muted">Escolha o modelo para este caso.</p>
            <ul className="mt-3 space-y-3">
              <li className="flex items-center gap-2">
                <input
                  type="radio"
                  name="contrato"
                  id="contrato-nenhum"
                  checked={contratoId === ""}
                  onChange={() => setContratoId("")}
                  className="accent-navy-600"
                />
                <label htmlFor="contrato-nenhum" className="text-body-sm text-ink">
                  Nenhum agora
                </label>
              </li>
              {contratos.map((t) => (
                <li key={t.id}>
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="contrato"
                      id={`gerar-${t.id}`}
                      checked={contratoId === t.id}
                      onChange={() => setContratoId(t.id)}
                      className="accent-navy-600"
                    />
                    <label htmlFor={`gerar-${t.id}`} className="text-body-sm text-ink">
                      {t.nome}
                    </label>
                    <JaGerado data={t.geradoEm} />
                  </div>
                  {contratoId === t.id && campos(t)}
                </li>
              ))}
            </ul>
          </fieldset>
        )}

        {pack.length > 0 && (
          <fieldset>
            <legend className="text-label font-semibold text-ink">Pack da contratação</legend>
            <p className="mt-0.5 text-caption text-ink-muted">Já vem marcado o que ainda não foi gerado.</p>
            <ul className="mt-3 space-y-3">{pack.map(itemCheckbox)}</ul>
          </fieldset>
        )}

        {avulsos.length > 0 && (
          <fieldset>
            <legend className="text-label font-semibold text-ink">Avulsos</legend>
            <p className="mt-0.5 text-caption text-ink-muted">Marque só o que precisar agora.</p>
            {avulsos.length >= MINIMO_PARA_BUSCA && (
              <BuscaInput
                value={busca}
                onChange={setBusca}
                placeholder="Buscar documento..."
                aria-label="Buscar documento avulso"
                className="mt-3"
              />
            )}
            {avulsosVisiveis.length === 0 ? (
              <p className="mt-3 text-body-sm text-ink-muted">Nenhum documento encontrado para &quot;{busca}&quot;.</p>
            ) : (
              <ul className="mt-3 space-y-3">{avulsosVisiveis.map(itemCheckbox)}</ul>
            )}
          </fieldset>
        )}

        {usamDataAssinatura > 0 && (
          <div className="flex flex-col gap-1">
            <label htmlFor="data-assinatura" className="text-label font-semibold text-ink">
              Data da assinatura
            </label>
            <input
              id="data-assinatura"
              type="date"
              value={dataAssinatura}
              onChange={(e) => setDataAssinatura(e.target.value)}
              aria-describedby="data-assinatura-ajuda"
              className="w-fit rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink"
            />
            <p id="data-assinatura-ajuda" className="text-caption text-ink-muted">
              {dataAssinaturaUtc
                ? `Sai como "${formatarDataExtenso(dataAssinaturaUtc)}" em ${usamDataAssinatura} documento(s).`
                : "Escolha uma data válida."}
            </p>
          </div>
        )}

        {templatesDisponiveis.length > 0 && (
          <Button
            variant="primary"
            className="text-body-sm"
            onClick={gerar}
            disabled={
              geracao.estado === "andamento" ||
              idsParaGerar.length === 0 ||
              (usamDataAssinatura > 0 && !dataAssinaturaUtc)
            }
            loading={geracao.estado === "andamento"}
          >
            {geracao.estado === "andamento"
              ? `Gerando ${idsParaGerar.length} documento(s)...`
              : `Gerar ${idsParaGerar.length} documento(s)`}
          </Button>
        )}

        {geracao.estado !== "ocioso" && (
          <OperationProgress
            etapas={ETAPAS_GERACAO}
            etapaAtual={geracao.etapaAtual}
            estado={geracao.estado}
            tituloConcluido="Documentos gerados com sucesso"
            descricaoConcluido="Seus documentos foram gerados."
            tituloErro="Erro ao gerar documentos"
            mensagemErro={geracao.mensagemErro}
            onBaixar={gerados.length > 0 ? baixarTodos : undefined}
            onTentarNovamente={geracao.resetar}
          />
        )}

        {resultados.length > 0 && (
          <div className="space-y-2 border-t border-border pt-4">
            <div className="mb-2 flex justify-end">
              <Button
                variant="secondary"
                className="text-body-sm"
                onClick={baixarTodos}
                disabled={gerados.length === 0 || download.estado === "andamento"}
              >
                {download.estado === "andamento" ? "Montando .zip..." : "Baixar todos"}
              </Button>
            </div>

            {download.estado !== "ocioso" && (
              <OperationProgress
                etapas={ETAPAS_BAIXAR_TODOS}
                etapaAtual={download.etapaAtual}
                estado={download.estado}
                tituloConcluido="Download pronto"
                descricaoConcluido="O arquivo .zip foi baixado."
                tituloErro="Erro ao baixar documentos"
                mensagemErro={download.mensagemErro}
                onTentarNovamente={download.resetar}
              />
            )}

            {resultados.map((r, i) => (
              <div key={i} className="flex items-center justify-between text-body-sm">
                <span className="text-ink">{r.template}</span>
                {r.ok && r.documentoId ? (
                  <button
                    onClick={() => baixar(r.documentoId!)}
                    className="text-navy-600 hover:text-navy-700 dark:text-navy-300 dark:hover:text-navy-200 hover:underline"
                  >
                    Baixar
                  </button>
                ) : (
                  <span className="text-caption text-red-600 dark:text-red-400">{r.erro}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function JaGerado({ data }: { data: string | null }) {
  if (!data) return null;
  return <span className="text-caption text-ink-muted">Gerado em {data}</span>;
}
