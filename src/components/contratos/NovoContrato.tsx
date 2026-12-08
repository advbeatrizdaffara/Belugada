"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PessoaParte, TipoParte } from "@prisma/client";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BuscaInput } from "@/components/ui/BuscaInput";
import { IconePasta } from "@/components/documentos/IconePasta";
import { SemLiberacao } from "@/components/documentos/SemLiberacao";
import { FormularioDocumento, type ValoresDocumento } from "@/components/FormularioDocumento";
import { ParteForm, type ParteSalva } from "./ParteForm";
import { CamposCondicoes, CONDICOES_VAZIAS, condicoesParaEnvio, fimCalculado, type CondicoesForm } from "./CamposCondicoes";
import { agruparPorPasta, NOME_SEM_PASTA, type PastaResumo } from "@/lib/pastas";
import { obterCamposDocumento } from "@/lib/schemas/documentoDinamico";
import { contemBusca } from "@/lib/normalizarTexto";
import { dataIsoParaUtc, formatarCnpj, formatarCpf, formatarDataCurta, formatarDataExtenso, formatarMoeda, hojeEmBrasilia } from "@/lib/formatadores";
import { ROTULOS_PERIODICIDADE, ROTULOS_TIPO_PARTE } from "@/lib/contratos";
import { rotasCivel } from "@/lib/rotasCivel";
import { SeletorCnpj } from "@/components/SeletorCnpj";
import type { OpcaoCnpj } from "@/lib/unidades";
import type { PeriodicidadeValor } from "@prisma/client";

export interface ParteOpcao {
  id: string;
  nome: string;
  documento: string;
  pessoa: PessoaParte;
  tipo: TipoParte;
}

export interface ModeloContrato {
  id: string;
  nome: string;
  pastaId: string | null;
  exclusivo: boolean;
  liberado: boolean;
  variaveisDetectadas: string[];
}

const ETAPAS = ["Parte", "Modelo", "Condições", "Revisar e gerar"];

export function documentoFormatado(p: { documento: string; pessoa: PessoaParte }) {
  return p.pessoa === "JURIDICA" ? formatarCnpj(p.documento) : formatarCpf(p.documento);
}

function Etapas({ atual, resumos }: { atual: number; resumos: (string | null)[] }) {
  return (
    <ol className="grid border border-border bg-surface sm:grid-cols-4">
      {ETAPAS.map((rotulo, i) => (
        <li
          key={rotulo}
          aria-current={i === atual ? "step" : undefined}
          className={[
            "border-b border-border px-4 py-3 text-body-sm sm:border-b-0 sm:border-r sm:last:border-r-0",
            i === atual ? "font-semibold text-ink shadow-[inset_0_-3px_0_var(--color-salvia-600)]" : i < atual ? "text-ink" : "text-ink-muted",
          ].join(" ")}
        >
          <span className="block text-caption">{i + 1}</span>
          <span className="block truncate">{i < atual && resumos[i] ? resumos[i] : rotulo}</span>
        </li>
      ))}
    </ol>
  );
}

export function NovoContrato({
  base,
  empresaId,
  partes: partesIniciais,
  modelos,
  pastas,
  gestao,
  parteInicial,
  hrefPedido,
  cnpjs = [],
}: {
  base: string;
  empresaId?: string;
  partes: ParteOpcao[];
  modelos: ModeloContrato[];
  pastas: PastaResumo[];
  gestao: boolean;
  parteInicial?: string;
  /** Link para pedir um contrato personalizado (só a empresa pede). */
  hrefPedido?: string;
  /** CNPJs da empresa; vazio quando ela só tem um. */
  cnpjs?: OpcaoCnpj[];
}) {
  const router = useRouter();
  const [etapa, setEtapa] = useState(parteInicial ? 1 : 0);
  const [partes, setPartes] = useState(partesIniciais);
  const [parteId, setParteId] = useState(parteInicial ?? "");
  const [unidadeId, setUnidadeId] = useState("");
  const [cadastrandoParte, setCadastrandoParte] = useState(partesIniciais.length === 0);
  const [buscaParte, setBuscaParte] = useState("");
  const [buscaModelo, setBuscaModelo] = useState("");
  const [modeloId, setModeloId] = useState("");
  const [condicoes, setCondicoes] = useState<CondicoesForm>({ ...CONDICOES_VAZIAS, inicioVigencia: hojeEmBrasilia() });
  const [valoresDoc, setValoresDoc] = useState<ValoresDocumento>({});
  const [dataAssinatura, setDataAssinatura] = useState(hojeEmBrasilia());
  const [erros, setErros] = useState<Record<string, string>>({});
  const [errosDoc, setErrosDoc] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [gerando, setGerando] = useState(false);

  const parte = partes.find((p) => p.id === parteId) ?? null;
  const modelo = modelos.find((m) => m.id === modeloId) ?? null;
  const campos = useMemo(() => obterCamposDocumento(modelo?.variaveisDetectadas ?? []), [modelo]);
  const usaData = !!modelo?.variaveisDetectadas.includes("data_assinatura");
  const partesFiltradas = partes.filter((p) => contemBusca(`${p.nome} ${p.documento}`, buscaParte));
  // Exclusivos da empresa sem pasta (ex.: pedidos personalizados) ficam numa pasta própria, no topo.
  const modelosFiltrados = modelos.filter((m) => contemBusca(m.nome, buscaModelo));
  const exclusivosSemPasta = modelosFiltrados.filter((m) => m.exclusivo && !m.pastaId);
  const gruposModelos = [
    ...(exclusivosSemPasta.length > 0 ? [{ pasta: { id: "__exclusivos", nome: "Exclusivos desta empresa" }, itens: exclusivosSemPasta }] : []),
    ...agruparPorPasta(
      modelosFiltrados.filter((m) => !(m.exclusivo && !m.pastaId)),
      pastas
    ),
  ];

  function aoCadastrarParte(p: ParteSalva) {
    setPartes((atual) => [...atual, p].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
    setParteId(p.id);
    setCadastrandoParte(false);
    setEtapa(1);
  }

  function avancarCondicoes() {
    const e: Record<string, string> = {};
    if (condicoes.objeto.trim().length < 3) e.objeto = "Descreva o objeto do contrato.";
    if (condicoes.duracao === "data" && !condicoes.fimVigencia) e.fimVigencia = "Escolha a data de fim.";
    setErros(e);
    if (Object.keys(e).length === 0) setEtapa(3);
  }

  async function gerar() {
    setErro("");
    setErros({});
    setErrosDoc({});
    setGerando(true);
    const res = await fetch("/api/contratos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        empresaId,
        origem: "MODELO",
        parteId,
        unidadeId,
        templateId: modeloId,
        condicoes: condicoesParaEnvio(condicoes),
        dadosDocumento: valoresDoc,
        dataAssinatura,
      }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setGerando(false);
    if (!res?.ok) {
      setErro(data?.error || "Não foi possível gerar o contrato. Tente de novo.");
      if (data?.campos) {
        setErros(data.campos);
        setEtapa(2);
      }
      if (data?.camposDocumento) {
        setErrosDoc(data.camposDocumento);
        setEtapa(2);
      }
      return;
    }
    router.push(rotasCivel.contrato(base, data.contratoId));
    router.refresh();
  }

  const fim = fimCalculado(condicoes);
  const resumos = [parte?.nome ?? null, modelo?.nome ?? null, null, null];

  return (
    <div className="space-y-6">
      <Etapas atual={etapa} resumos={resumos} />

      {etapa === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Com quem é o contrato?</CardTitle>
            <CardDescription>Escolha um cliente, prestador ou fornecedor já cadastrado, ou cadastre agora.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {cadastrandoParte ? (
              <ParteForm
                base={base}
                empresaId={empresaId}
                aoSalvar={aoCadastrarParte}
                aoCancelar={partes.length > 0 ? () => setCadastrandoParte(false) : undefined}
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-60 flex-1">
                    <BuscaInput value={buscaParte} onChange={setBuscaParte} placeholder="Nome, CPF ou CNPJ" aria-label="Buscar parte" />
                  </div>
                  <Button variant="secondary" className="text-body-sm" onClick={() => setCadastrandoParte(true)}>
                    Cadastrar nova parte
                  </Button>
                </div>
                <ul role="radiogroup" aria-label="Parte do contrato" className="divide-y divide-border border border-border">
                  {partesFiltradas.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={parteId === p.id}
                        onClick={() => {
                          setParteId(p.id);
                          setEtapa(1);
                        }}
                        className={[
                          "flex w-full items-center justify-between gap-4 px-4 py-3 text-left text-body-sm transition-colors hover:bg-surface-alt",
                          parteId === p.id ? "bg-surface-alt" : "",
                        ].join(" ")}
                      >
                        <span>
                          <span className="block font-semibold text-ink">{p.nome}</span>
                          <span className="block text-caption text-ink-muted">
                            {ROTULOS_TIPO_PARTE[p.tipo]} · {documentoFormatado(p)}
                          </span>
                        </span>
                        <span className="shrink-0 text-salvia-600 dark:text-salvia-300">Escolher →</span>
                      </button>
                    </li>
                  ))}
                  {partesFiltradas.length === 0 && <li className="px-4 py-6 text-center text-body-sm text-ink-muted">Ninguém encontrado.</li>}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {etapa === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Qual modelo?</CardTitle>
            <CardDescription>Modelos que a assessoria preparou. A minuta sai com os dados da sua empresa e da parte.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {hrefPedido && (
              <Link
                href={hrefPedido}
                className="block border border-border p-4 transition-colors hover:border-ink"
              >
                <span className="block text-body-sm font-semibold text-ink">Nenhum modelo serve? Peça um contrato personalizado</span>
                <span className="block text-body-sm text-ink-muted">
                  A assessoria prepara e ele aparece aqui, na pasta só da sua empresa.
                </span>
              </Link>
            )}
            {modelos.length === 0 ? (
              <p className="text-body-sm text-ink-muted">Nenhum modelo de contrato liberado ainda. Fale com a assessoria.</p>
            ) : (
              <>
                <BuscaInput value={buscaModelo} onChange={setBuscaModelo} placeholder="Buscar modelo" aria-label="Buscar modelo" />
                <div role="radiogroup" aria-label="Modelo do contrato" className="border border-border">
                  {gruposModelos.map((g) => (
                      <div key={g.pasta?.id ?? "sem-pasta"} className="border-b border-border last:border-b-0">
                        <p className="flex items-center gap-2.5 bg-surface-alt px-4 py-2 text-body-sm font-semibold text-ink">
                          <IconePasta />
                          {g.pasta?.nome ?? NOME_SEM_PASTA}
                        </p>
                        {g.itens.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            role="radio"
                            aria-checked={modeloId === m.id}
                            onClick={() => {
                              setModeloId(m.id);
                              setValoresDoc({});
                              setEtapa(2);
                            }}
                            className={[
                              "flex w-full items-center justify-between gap-4 border-t border-border px-4 py-3 pl-11 text-left text-body-sm transition-colors hover:bg-surface-alt",
                              modeloId === m.id ? "bg-surface-alt font-semibold" : "",
                            ].join(" ")}
                          >
                            <span className="text-ink">
                              {m.nome} <SemLiberacao liberado={m.liberado} />
                            </span>
                            {m.exclusivo && <span className="shrink-0 text-caption text-ink-muted">exclusivo</span>}
                          </button>
                        ))}
                      </div>
                    ))}
                </div>
              </>
            )}
            <div className="flex gap-3">
              <Button variant="ghost" className="text-body-sm" onClick={() => setEtapa(0)}>
                Voltar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {etapa === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Condições e prazos</CardTitle>
            <CardDescription>Entram na minuta como variáveis{gestao ? " e alimentam os lembretes" : ""}.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {cnpjs.length > 0 && (
              <div className="max-w-md">
                <SeletorCnpj opcoes={cnpjs} valor={unidadeId} onChange={setUnidadeId} rotulo="Qual CNPJ da empresa assina?" />
              </div>
            )}
            <CamposCondicoes valores={condicoes} onChange={setCondicoes} erros={erros} mostrarLembretes={gestao} />
            {(campos.length > 0 || usaData) && (
              <div className="space-y-4 border-t border-border pt-5">
                <p className="text-body-sm font-semibold text-ink">Campos deste modelo</p>
                {campos.length > 0 && <FormularioDocumento campos={campos} valores={valoresDoc} onChange={setValoresDoc} erros={errosDoc} />}
                {usaData && (
                  <div className="max-w-xs">
                    <label htmlFor="contrato-data-doc" className="label">
                      Data do documento
                    </label>
                    <input id="contrato-data-doc" type="date" value={dataAssinatura} onChange={(e) => setDataAssinatura(e.target.value)} className="input" />
                    {dataIsoParaUtc(dataAssinatura) && (
                      <p className="mt-1 text-caption text-ink-muted">Sai como &quot;{formatarDataExtenso(dataIsoParaUtc(dataAssinatura)!)}&quot;.</p>
                    )}
                  </div>
                )}
              </div>
            )}
            {erro && (
              <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
                {erro}
              </p>
            )}
            <div className="flex gap-3 border-t border-border pt-4">
              <Button className="text-body-sm" onClick={avancarCondicoes}>
                Revisar
              </Button>
              <Button variant="ghost" className="text-body-sm" onClick={() => setEtapa(1)}>
                Voltar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {etapa === 3 && parte && modelo && (
        <Card>
          <CardHeader>
            <CardTitle>Revisar e gerar</CardTitle>
            <CardDescription>
              O contrato entra como rascunho. {gestao ? "Quando for assinado, marque a data na ficha e os lembretes passam a valer." : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <dl className="grid gap-x-8 gap-y-3 text-body-sm sm:grid-cols-2">
              <div>
                <dt className="text-caption text-ink-muted">Parte</dt>
                <dd className="font-semibold text-ink">{parte.nome}</dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Modelo</dt>
                <dd className="font-semibold text-ink">{modelo.nome}</dd>
              </div>
              {cnpjs.length > 0 && (
                <div className="sm:col-span-2">
                  <dt className="text-caption text-ink-muted">CNPJ da empresa</dt>
                  <dd className="font-semibold text-ink">
                    {cnpjs.find((c) => c.id === unidadeId)?.apelido} · {cnpjs.find((c) => c.id === unidadeId)?.cnpj}
                  </dd>
                </div>
              )}
              <div className="sm:col-span-2">
                <dt className="text-caption text-ink-muted">Objeto</dt>
                <dd className="font-semibold text-ink">{condicoes.objeto}</dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Valor</dt>
                <dd className="font-semibold text-ink">
                  {condicoes.valor
                    ? `${formatarMoeda(Number(condicoes.valor))} · ${ROTULOS_PERIODICIDADE[condicoes.periodicidade as PeriodicidadeValor]?.toLowerCase() ?? ""}`
                    : "Sem valor"}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Vigência</dt>
                <dd className="font-semibold text-ink">
                  {condicoes.inicioVigencia ? formatarDataCurta(dataIsoParaUtc(condicoes.inicioVigencia)!) : "Sem início"}
                  {" a "}
                  {fim ? formatarDataCurta(dataIsoParaUtc(fim)!) : "prazo indeterminado"}
                  {fim && condicoes.renovacaoAutomatica && " · renova sozinho"}
                </dd>
              </div>
            </dl>
            {erro && (
              <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
                {erro}
              </p>
            )}
            <div className="flex gap-3 border-t border-border pt-4">
              <Button className="text-body-sm" loading={gerando} onClick={gerar}>
                {gerando ? "Gerando..." : "Gerar contrato"}
              </Button>
              <Button variant="ghost" className="text-body-sm" onClick={() => setEtapa(2)}>
                Voltar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
