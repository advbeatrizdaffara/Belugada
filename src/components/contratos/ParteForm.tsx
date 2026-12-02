"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PessoaParte, TipoParte } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ROTULOS_TIPO_PARTE, TIPOS_PARTE } from "@/lib/contratos";
import { rotasCivel } from "@/lib/rotasCivel";

export interface DadosParteForm {
  tipo: TipoParte;
  pessoa: PessoaParte;
  nome: string;
  documento: string;
  nomeFantasia: string;
  nacionalidade: string;
  estadoCivil: string;
  profissao: string;
  rg: string;
  representanteNome: string;
  representanteCpf: string;
  representanteCargo: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
  email: string;
  telefone: string;
  observacoes: string;
}

export const PARTE_VAZIA: DadosParteForm = {
  tipo: "PRESTADOR",
  pessoa: "JURIDICA",
  nome: "",
  documento: "",
  nomeFantasia: "",
  nacionalidade: "brasileiro(a)",
  estadoCivil: "",
  profissao: "",
  rg: "",
  representanteNome: "",
  representanteCpf: "",
  representanteCargo: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  cep: "",
  email: "",
  telefone: "",
  observacoes: "",
};

export interface ParteSalva {
  id: string;
  nome: string;
  documento: string;
  pessoa: PessoaParte;
  tipo: TipoParte;
}

const ESTADOS_CIVIS = ["solteiro(a)", "casado(a)", "divorciado(a)", "viúvo(a)", "em união estável"];

/**
 * Cadastro e edição de cliente, prestador ou fornecedor. Também roda embutido
 * no "Novo contrato" (aoSalvar), para cadastrar a parte sem sair do fluxo.
 */
export function ParteForm({
  base,
  empresaId,
  parteId,
  inicial = PARTE_VAZIA,
  aoSalvar,
  aoCancelar,
}: {
  base: string;
  /** Só quando o admin opera pela empresa. */
  empresaId?: string;
  /** Preenchido = edição. */
  parteId?: string;
  inicial?: DadosParteForm;
  aoSalvar?: (parte: ParteSalva) => void;
  aoCancelar?: () => void;
}) {
  const router = useRouter();
  const [d, setD] = useState<DadosParteForm>(inicial);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [buscando, setBuscando] = useState<"cnpj" | "cep" | null>(null);
  const pj = d.pessoa === "JURIDICA";

  const set = <K extends keyof DadosParteForm>(campo: K, valor: DadosParteForm[K]) => setD((a) => ({ ...a, [campo]: valor }));

  async function buscarCnpj() {
    const digitos = d.documento.replace(/\D/g, "");
    if (digitos.length !== 14) return setErros((e) => ({ ...e, documento: "Digite os 14 números do CNPJ." }));
    setBuscando("cnpj");
    const res = await fetch(`/api/cnpj/${digitos}`).catch(() => null);
    const r = res?.ok ? await res.json().catch(() => null) : null;
    setBuscando(null);
    if (!r) return setErros((e) => ({ ...e, documento: "Não encontrei este CNPJ. Preencha à mão." }));
    setErros((e) => ({ ...e, documento: "" }));
    setD((a) => ({
      ...a,
      nome: r.razao_social || a.nome,
      nomeFantasia: r.nome_fantasia || a.nomeFantasia,
      logradouro: r.logradouro || a.logradouro,
      numero: r.numero || a.numero,
      complemento: r.complemento || a.complemento,
      bairro: r.bairro || a.bairro,
      cidade: r.municipio || a.cidade,
      uf: r.uf || a.uf,
      cep: r.cep || a.cep,
      email: a.email || r.email || "",
      telefone: a.telefone || r.ddd_telefone_1 || "",
    }));
  }

  async function buscarCep() {
    const digitos = d.cep.replace(/\D/g, "");
    if (digitos.length !== 8) return;
    setBuscando("cep");
    const res = await fetch(`/api/cep/${digitos}`).catch(() => null);
    const r = res?.ok ? await res.json().catch(() => null) : null;
    setBuscando(null);
    if (!r) return;
    setD((a) => ({
      ...a,
      logradouro: r.logradouro || a.logradouro,
      bairro: r.bairro || a.bairro,
      cidade: r.localidade || a.cidade,
      uf: r.uf || a.uf,
    }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErros({});
    setErro("");
    setSalvando(true);
    const res = await fetch(parteId ? `/api/partes/${parteId}` : "/api/partes", {
      method: parteId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...d, empresaId }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSalvando(false);
    if (!res?.ok) {
      setErros(data?.campos ?? {});
      setErro(data?.error || "Não foi possível salvar. Tente de novo.");
      return;
    }
    if (aoSalvar && data?.parte) return aoSalvar(data.parte);
    router.push(parteId ? rotasCivel.parte(base, parteId) : rotasCivel.partes(base));
    router.refresh();
  }

  return (
    <form onSubmit={salvar} noValidate className="space-y-6">
      <fieldset className="space-y-4">
        <legend className="mb-2 text-body-sm font-semibold text-ink">Quem é</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="parte-tipo" className="label">
              Tipo
            </label>
            <select id="parte-tipo" value={d.tipo} onChange={(e) => set("tipo", e.target.value as TipoParte)} className="input">
              {TIPOS_PARTE.map((t) => (
                <option key={t} value={t}>
                  {ROTULOS_TIPO_PARTE[t]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <span className="label">Pessoa</span>
            <div role="radiogroup" aria-label="Pessoa física ou jurídica" className="flex border border-border">
              {(["JURIDICA", "FISICA"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={d.pessoa === p}
                  onClick={() => set("pessoa", p)}
                  className={[
                    "flex-1 px-3 py-2 text-body-sm transition-colors",
                    d.pessoa === p ? "bg-primary text-white" : "bg-surface text-ink hover:bg-surface-alt",
                  ].join(" ")}
                >
                  {p === "JURIDICA" ? "Pessoa jurídica" : "Pessoa física"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="flex-1">
            <Input
              label={pj ? "CNPJ" : "CPF"}
              value={d.documento}
              onChange={(e) => set("documento", e.target.value)}
              inputMode="numeric"
              error={erros.documento}
            />
          </div>
          {pj && (
            <Button type="button" variant="secondary" className="mt-0.5 shrink-0 text-body-sm" loading={buscando === "cnpj"} onClick={buscarCnpj}>
              Buscar dados
            </Button>
          )}
        </div>

        <Input label={pj ? "Razão social" : "Nome completo"} value={d.nome} onChange={(e) => set("nome", e.target.value)} error={erros.nome} />

        {pj ? (
          <>
            <Input label="Nome fantasia (opcional)" value={d.nomeFantasia} onChange={(e) => set("nomeFantasia", e.target.value)} error={erros.nomeFantasia} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Representante legal" value={d.representanteNome} onChange={(e) => set("representanteNome", e.target.value)} error={erros.representanteNome} />
              <Input label="Cargo do representante" value={d.representanteCargo} onChange={(e) => set("representanteCargo", e.target.value)} error={erros.representanteCargo} />
              <Input label="CPF do representante" value={d.representanteCpf} onChange={(e) => set("representanteCpf", e.target.value)} inputMode="numeric" error={erros.representanteCpf} />
            </div>
          </>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nacionalidade" value={d.nacionalidade} onChange={(e) => set("nacionalidade", e.target.value)} error={erros.nacionalidade} />
            <div>
              <label htmlFor="parte-estado-civil" className="label">
                Estado civil
              </label>
              <select id="parte-estado-civil" value={d.estadoCivil} onChange={(e) => set("estadoCivil", e.target.value)} className="input">
                <option value="">Não informado</option>
                {ESTADOS_CIVIS.map((ec) => (
                  <option key={ec}>{ec}</option>
                ))}
              </select>
            </div>
            <Input label="Profissão" value={d.profissao} onChange={(e) => set("profissao", e.target.value)} error={erros.profissao} />
            <Input label="RG (opcional)" value={d.rg} onChange={(e) => set("rg", e.target.value)} error={erros.rg} />
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-body-sm font-semibold text-ink">{pj ? "Sede" : "Endereço"}</legend>
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <Input label="CEP" value={d.cep} onChange={(e) => set("cep", e.target.value)} onBlur={buscarCep} inputMode="numeric" error={erros.cep} />
          <Input label="Logradouro" value={d.logradouro} onChange={(e) => set("logradouro", e.target.value)} error={erros.logradouro} />
        </div>
        <div className="grid gap-4 sm:grid-cols-[8rem_1fr_1fr]">
          <Input label="Número" value={d.numero} onChange={(e) => set("numero", e.target.value)} error={erros.numero} />
          <Input label="Complemento" value={d.complemento} onChange={(e) => set("complemento", e.target.value)} error={erros.complemento} />
          <Input label="Bairro" value={d.bairro} onChange={(e) => set("bairro", e.target.value)} error={erros.bairro} />
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
          <Input label="Cidade" value={d.cidade} onChange={(e) => set("cidade", e.target.value)} error={erros.cidade} />
          <Input label="UF" value={d.uf} onChange={(e) => set("uf", e.target.value)} maxLength={2} error={erros.uf} />
        </div>
        {buscando === "cep" && <p className="text-caption text-ink-muted">Buscando o endereço...</p>}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-body-sm font-semibold text-ink">Contato</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="E-mail" type="email" value={d.email} onChange={(e) => set("email", e.target.value)} error={erros.email} />
          <Input label="Telefone" value={d.telefone} onChange={(e) => set("telefone", e.target.value)} inputMode="tel" error={erros.telefone} />
        </div>
        <div>
          <label htmlFor="parte-obs" className="label">
            Observações (opcional)
          </label>
          <textarea id="parte-obs" rows={3} value={d.observacoes} onChange={(e) => set("observacoes", e.target.value)} className="input resize-y" />
        </div>
      </fieldset>

      {erro && (
        <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap gap-3 border-t border-border pt-4">
        <Button type="submit" loading={salvando} className="text-body-sm">
          {parteId ? "Salvar alterações" : "Cadastrar"}
        </Button>
        {aoCancelar ? (
          <Button type="button" variant="ghost" className="text-body-sm" onClick={aoCancelar}>
            Cancelar
          </Button>
        ) : (
          <Button type="button" variant="ghost" className="text-body-sm" onClick={() => router.back()}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}
