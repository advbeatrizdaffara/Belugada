"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { formatarCnpj } from "@/lib/formatadores";
import type { DadosUnidade } from "@/lib/schemas/unidade";

export type UnidadeResumo = DadosUnidade & { id: string; funcionarios: number };

const VAZIA: DadosUnidade = {
  apelido: "",
  cnpj: "",
  razaoSocial: "",
  nomeFantasia: "",
  cep: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  representanteLegalNome: "",
  representanteLegalCargo: "",
  representanteLegalCpf: "",
};

/** CNPJs além do principal: filiais ou segundo CNPJ da mesma empresa. */
export function UnidadesEmpresaCard({ empresaId, unidades }: { empresaId: string; unidades: UnidadeResumo[] }) {
  const router = useRouter();
  // null = formulário fechado; "" = novo; id = editando
  const [editando, setEditando] = useState<string | null>(null);
  const [form, setForm] = useState<DadosUnidade>(VAZIA);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const base = `/api/admin/empresas/${empresaId}/unidades`;

  function abrir(unidade: UnidadeResumo | null) {
    setErros({});
    setErro("");
    setAviso("");
    setForm(unidade ? { ...VAZIA, ...unidade, cnpj: formatarCnpj(unidade.cnpj) } : VAZIA);
    setEditando(unidade?.id ?? "");
  }

  const campo = (chave: keyof DadosUnidade, label: string) => (
    <Input label={label} value={form[chave]} onChange={(e) => setForm((f) => ({ ...f, [chave]: e.target.value }))} error={erros[chave]} />
  );

  async function buscarCnpj() {
    setErro("");
    setAviso("");
    const cnpj = form.cnpj.replace(/\D/g, "");
    if (cnpj.length !== 14) {
      setErro("Digite os 14 números do CNPJ para buscar.");
      return;
    }
    setOcupado(true);
    const res = await fetch(`/api/cnpj/${cnpj}`).catch(() => null);
    const d = await res?.json().catch(() => null);
    setOcupado(false);
    if (!res?.ok || !d) {
      setAviso("Não encontrei esse CNPJ. Preencha os dados à mão.");
      return;
    }
    setForm((f) => ({
      ...f,
      razaoSocial: d.razao_social || f.razaoSocial,
      nomeFantasia: d.nome_fantasia || f.nomeFantasia,
      cep: d.cep || f.cep,
      logradouro: d.logradouro || f.logradouro,
      numero: d.numero || f.numero,
      complemento: d.complemento || f.complemento,
      bairro: d.bairro || f.bairro,
      cidade: d.municipio || f.cidade,
      uf: d.uf || f.uf,
    }));
    setAviso("Dados preenchidos pela consulta. Confira antes de salvar.");
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErros({});
    setErro("");
    setOcupado(true);
    const res = await fetch(editando ? `${base}/${editando}` : base, {
      method: editando ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    }).catch(() => null);
    const d = await res?.json().catch(() => null);
    setOcupado(false);
    if (!res?.ok) {
      setErros(d?.campos ?? {});
      setErro(d?.error || "Não foi possível salvar. Tente de novo.");
      return;
    }
    setEditando(null);
    router.refresh();
  }

  async function excluir(unidade: UnidadeResumo) {
    if (!confirm(`Excluir o CNPJ "${unidade.apelido}"? Os documentos já gerados continuam como estão.`)) return;
    setErro("");
    const res = await fetch(`${base}/${unidade.id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      const d = await res?.json().catch(() => null);
      setErro(d?.error || "Não foi possível excluir. Tente de novo.");
      return;
    }
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Filiais e outros CNPJs</CardTitle>
        <CardDescription>
          O CNPJ dos dados acima é o principal. Cadastre aqui os demais: cada funcionário e cada contrato indica qual usa.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {unidades.length > 0 && (
          <ul className="divide-y divide-border border-y border-border">
            {unidades.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-body-sm font-semibold text-ink">{u.apelido}</p>
                  <p className="text-caption text-ink-muted">
                    {formatarCnpj(u.cnpj)} · {u.razaoSocial} · {u.cidade}/{u.uf} · {u.funcionarios} funcionário(s)
                  </p>
                </div>
                <div className="flex gap-3 text-body-sm">
                  <button type="button" onClick={() => abrir(u)} aria-label={`Editar ${u.apelido}`} className="text-salvia-600 hover:underline dark:text-salvia-300">
                    Editar
                  </button>
                  <button type="button" onClick={() => excluir(u)} aria-label={`Excluir ${u.apelido}`} className="text-red-600 hover:underline dark:text-red-400">
                    Excluir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {erro && (
          <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
            {erro}
          </p>
        )}

        {editando === null ? (
          <Button variant="secondary" className="text-body-sm" onClick={() => abrir(null)}>
            + Adicionar CNPJ
          </Button>
        ) : (
          <form onSubmit={salvar} noValidate className="space-y-4 border border-border p-4">
            {campo("apelido", "Nome para identificar (ex.: Filial Cascavel)")}
            <div className="flex items-start gap-2">
              <div className="flex-1">{campo("cnpj", "CNPJ")}</div>
              <Button type="button" variant="secondary" className="text-body-sm" onClick={buscarCnpj} disabled={ocupado}>
                Buscar
              </Button>
            </div>
            <p role="status" className="text-caption text-ink-muted">
              {aviso}
            </p>
            {campo("razaoSocial", "Razão social")}
            {campo("nomeFantasia", "Nome fantasia")}
            <div className="grid gap-4 sm:grid-cols-2">
              {campo("cep", "CEP")}
              {campo("logradouro", "Logradouro")}
              {campo("numero", "Número")}
              {campo("complemento", "Complemento")}
              {campo("bairro", "Bairro")}
              {campo("cidade", "Cidade")}
              {campo("uf", "UF")}
            </div>
            <p className="text-caption text-ink-muted">Representante legal: em branco, vale o do CNPJ principal.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {campo("representanteLegalNome", "Representante — nome")}
              {campo("representanteLegalCargo", "Representante — cargo")}
              {campo("representanteLegalCpf", "Representante — CPF")}
            </div>
            <div className="flex gap-3">
              <Button type="submit" className="text-body-sm" loading={ocupado}>
                Salvar CNPJ
              </Button>
              <Button type="button" variant="ghost" className="text-body-sm" onClick={() => setEditando(null)}>
                Cancelar
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
