"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ParteForm, type ParteSalva } from "./ParteForm";
import { CamposCondicoes, CONDICOES_VAZIAS, condicoesParaEnvio, type CondicoesForm } from "./CamposCondicoes";
import { documentoFormatado, type ParteOpcao } from "./NovoContrato";
import { rotasCivel } from "@/lib/rotasCivel";
import { ROTULOS_TIPO_PARTE } from "@/lib/contratos";
import { SeletorCnpj } from "@/components/SeletorCnpj";
import type { OpcaoCnpj } from "@/lib/unidades";

/**
 * Dois usos:
 * - cadastrar contrato já assinado (gestão): parte + condições + data de assinatura;
 * - editar as condições de um contrato que já existe.
 */
export function ContratoDadosForm({
  base,
  empresaId,
  contratoId,
  partes: partesIniciais = [],
  parteInicial,
  inicial,
  gestao,
  cnpjs = [],
  unidadeInicial = "",
}: {
  base: string;
  empresaId?: string;
  /** Preenchido = edição. */
  contratoId?: string;
  partes?: ParteOpcao[];
  parteInicial?: string;
  inicial?: CondicoesForm;
  gestao: boolean;
  /** CNPJs da empresa; vazio quando ela só tem um. */
  cnpjs?: OpcaoCnpj[];
  unidadeInicial?: string;
}) {
  const router = useRouter();
  const edicao = !!contratoId;
  const [partes, setPartes] = useState(partesIniciais);
  const [parteId, setParteId] = useState(parteInicial ?? "");
  const [cadastrandoParte, setCadastrandoParte] = useState(!edicao && partesIniciais.length === 0);
  const [condicoes, setCondicoes] = useState<CondicoesForm>(inicial ?? CONDICOES_VAZIAS);
  const [assinadoEm, setAssinadoEm] = useState("");
  const [unidadeId, setUnidadeId] = useState(unidadeInicial);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  function aoCadastrarParte(p: ParteSalva) {
    setPartes((atual) => [...atual, p].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
    setParteId(p.id);
    setCadastrandoParte(false);
  }

  async function salvar() {
    setErros({});
    setErro("");
    setSalvando(true);
    const res = await fetch(edicao ? `/api/contratos/${contratoId}` : "/api/contratos", {
      method: edicao ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        edicao
          ? { condicoes: condicoesParaEnvio(condicoes), ...(cnpjs.length > 0 ? { unidadeId } : {}) }
          : { empresaId, unidadeId, origem: "CADASTRADO", parteId, condicoes: condicoesParaEnvio(condicoes), assinadoEm }
      ),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSalvando(false);
    if (!res?.ok) {
      setErros(data?.campos ?? {});
      setErro(data?.error || "Não foi possível salvar. Tente de novo.");
      return;
    }
    router.push(rotasCivel.contrato(base, edicao ? contratoId! : data.contratoId));
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {!edicao && (
        <section className="space-y-3">
          <h2 className="text-body font-semibold text-ink">Com quem é o contrato</h2>
          {cadastrandoParte ? (
            <div className="border border-border p-5">
              <ParteForm
                base={base}
                empresaId={empresaId}
                aoSalvar={aoCadastrarParte}
                aoCancelar={partes.length > 0 ? () => setCadastrandoParte(false) : undefined}
              />
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-64 flex-1">
                <label htmlFor="contrato-parte" className="label">
                  Parte
                </label>
                <select
                  id="contrato-parte"
                  value={parteId}
                  onChange={(e) => setParteId(e.target.value)}
                  aria-invalid={!!erros.parteId}
                  className="input"
                >
                  <option value="">Escolha...</option>
                  {partes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome} · {ROTULOS_TIPO_PARTE[p.tipo]} · {documentoFormatado(p)}
                    </option>
                  ))}
                </select>
                {erros.parteId && <p className="mt-1 text-caption text-red-600 dark:text-red-400">{erros.parteId}</p>}
              </div>
              <Button variant="secondary" className="text-body-sm" onClick={() => setCadastrandoParte(true)}>
                Cadastrar nova parte
              </Button>
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        {!edicao && <h2 className="text-body font-semibold text-ink">Condições e prazos</h2>}
        {cnpjs.length > 0 && (
          <div className="max-w-md">
            <SeletorCnpj opcoes={cnpjs} valor={unidadeId} onChange={setUnidadeId} rotulo="CNPJ da empresa neste contrato" />
          </div>
        )}
        <CamposCondicoes valores={condicoes} onChange={setCondicoes} erros={erros} mostrarLembretes={gestao} />
      </section>

      {!edicao && (
        <section className="max-w-xs">
          <label htmlFor="contrato-assinado" className="label">
            Assinado em (opcional)
          </label>
          <input id="contrato-assinado" type="date" value={assinadoEm} onChange={(e) => setAssinadoEm(e.target.value)} className="input" />
          {erros.assinadoEm && <p className="mt-1 text-caption text-red-600 dark:text-red-400">{erros.assinadoEm}</p>}
        </section>
      )}

      {!edicao && (
        <p className="border border-salvia-200 bg-salvia-50 px-4 py-3 text-body-sm text-salvia-800 dark:border-salvia-800 dark:bg-salvia-950 dark:text-salvia-200">
          O contrato entra como vigente. Nenhum arquivo é guardado: a via assinada continua com a empresa.
        </p>
      )}

      {erro && (
        <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap gap-3 border-t border-border pt-4">
        <Button className="text-body-sm" loading={salvando} onClick={salvar} disabled={cadastrandoParte}>
          {edicao ? "Salvar alterações" : "Salvar contrato"}
        </Button>
        <Button variant="ghost" className="text-body-sm" onClick={() => router.back()}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
