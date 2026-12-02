"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import type { ChaveFuncionalidade, Funcionalidades } from "@/lib/funcionalidades";

interface Item {
  chave: ChaveFuncionalidade;
  titulo: string;
  descricao: string;
  itens?: string[];
  alerta?: string;
}

export const GRUPOS_FUNCIONALIDADES: { titulo: string; itens: Item[] }[] = [
  {
    titulo: "Trabalhista",
    itens: [
      {
        chave: "trabalhista",
        titulo: "Geração de documentos trabalhistas",
        descricao: "Funcionários e tudo o que gira em torno deles:",
        itens: [
          "Gerar documentos e gerar em lote",
          "Prazos: experiência, banco de horas, afastamento e desligamento",
          "Pré-cadastro por link, importação por planilha e aniversariantes",
          "Pedidos de documento trabalhista",
        ],
      },
      {
        chave: "pilulas",
        titulo: "Pílulas do regulamento",
        descricao: "E-mails curtos com as normas internas. Exige a geração trabalhista ligada. Para a empresa, aparece como Em breve.",
        alerta: "Enviadas somente a funcionários CLT. Nunca a clientes ou prestadores.",
      },
    ],
  },
  {
    titulo: "Cível",
    itens: [
      {
        chave: "geracaoCivel",
        titulo: "Geração de contratos cíveis",
        descricao: "Clientes e prestadores, minutas a partir dos modelos cíveis e pedidos de contrato personalizado.",
      },
      {
        chave: "gestaoCivel",
        titulo: "Gestão de contratos cíveis",
        descricao:
          "Vigência, aviso prévio para não renovar e reajuste no Vencendo e no e-mail diário. Sem a geração, a empresa cadastra contratos já assinados.",
      },
    ],
  },
];

/** Chave liga/desliga acessível (role="switch"). */
export function ChaveLiga({
  ligada,
  rotulo,
  desativada,
  onChange,
}: {
  ligada: boolean;
  rotulo: string;
  desativada?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligada}
      aria-label={rotulo}
      disabled={desativada}
      onClick={() => onChange(!ligada)}
      className={[
        "relative mt-0.5 h-6 w-11 shrink-0 border transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        ligada ? "border-salvia-600 bg-salvia-600" : "border-border bg-surface-alt",
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={[
          "absolute top-0.5 h-[18px] w-[18px] border bg-white transition-[left] duration-150 ease-out",
          ligada ? "left-[22px] border-salvia-600" : "left-0.5 border-border",
        ].join(" ")}
      />
    </button>
  );
}

/** Lista de chaves das 4 funcionalidades — usada na aba da empresa e no cadastro. */
export function ListaFuncionalidades({
  valores,
  onChange,
  ocupado,
}: {
  valores: Funcionalidades;
  onChange: (chave: ChaveFuncionalidade, valor: boolean) => void;
  ocupado?: boolean;
}) {
  return (
    <div className="divide-y divide-border border border-border">
      {GRUPOS_FUNCIONALIDADES.map((grupo) => (
        <div key={grupo.titulo}>
          <p className="bg-surface-alt px-4 py-2 text-caption font-semibold uppercase tracking-wider text-ink-muted">
            {grupo.titulo}
          </p>
          {grupo.itens.map((item) => {
            const bloqueada = item.chave === "pilulas" && !valores.trabalhista;
            return (
              <div
                key={item.chave}
                className={["flex gap-4 border-t border-border px-4 py-4", bloqueada ? "opacity-60" : ""].join(" ")}
              >
                <ChaveLiga
                  ligada={valores[item.chave]}
                  rotulo={item.titulo}
                  desativada={bloqueada || ocupado}
                  onChange={(v) => onChange(item.chave, v)}
                />
                <div className="min-w-0">
                  <p className="text-body-sm font-semibold text-ink">{item.titulo}</p>
                  <p className="text-body-sm text-ink-muted">{item.descricao}</p>
                  {item.itens && (
                    <ul className="mt-1 list-disc pl-5 text-body-sm text-ink">
                      {item.itens.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  )}
                  {item.alerta && <p className="mt-1.5 text-body-sm font-semibold text-red-700 dark:text-red-300">{item.alerta}</p>}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function resumo(f: Funcionalidades): string[] {
  const linhas: string[] = [];
  if (f.trabalhista) {
    linhas.push(
      `Trabalhista: Funcionários, Gerar em lote, Pedidos de documento${f.pilulas ? ", Pílulas (marcada Em breve)" : ""}`
    );
  }
  if (f.geracaoCivel || f.gestaoCivel) {
    const itens = ["Contratos", "Clientes e prestadores"];
    if (f.geracaoCivel) itens.push("Pedidos de contrato");
    const modo = f.geracaoCivel && f.gestaoCivel ? "" : f.geracaoCivel ? " (só gerar, sem lembretes)" : " (só cadastrar contratos já assinados)";
    linhas.push(`Cível: ${itens.join(", ")}${modo}`);
  }
  if (f.trabalhista || f.gestaoCivel) linhas.push("Vencendo, no menu e no e-mail diário");
  return linhas;
}

/** Aba Funcionalidades da página da empresa (admin): salva a cada clique. */
export function FuncionalidadesEmpresa({ empresaId, iniciais }: { empresaId: string; iniciais: Funcionalidades }) {
  const router = useRouter();
  const [valores, setValores] = useState(iniciais);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function alterar(chave: ChaveFuncionalidade, valor: boolean) {
    const anterior = valores;
    const novo = { ...valores, [chave]: valor };
    if (!novo.trabalhista) novo.pilulas = false;
    setValores(novo);
    setErro("");
    setSalvando(true);
    const res = await fetch(`/api/admin/empresas/${empresaId}/funcionalidades`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(novo),
    }).catch(() => null);
    setSalvando(false);
    if (!res?.ok) {
      setValores(anterior);
      setErro("Não foi possível salvar. Tente de novo.");
      return;
    }
    router.refresh();
  }

  const linhas = resumo(valores);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_18rem]">
      <ListaFuncionalidades valores={valores} onChange={alterar} ocupado={salvando} />
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>O que a empresa vê</CardTitle>
            <CardDescription>Salva na hora, a cada chave.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-body-sm text-ink">
            {linhas.length === 0 ? (
              <p className="text-ink-muted">Só Configurações. A empresa não tem nada contratado.</p>
            ) : (
              linhas.map((l) => <p key={l}>{l}</p>)
            )}
          </CardContent>
        </Card>
        <p className="border border-salvia-200 bg-salvia-50 px-4 py-3 text-body-sm text-salvia-800 dark:border-salvia-800 dark:bg-salvia-950 dark:text-salvia-200">
          Desligar não apaga nada. Os dados ficam guardados e voltam a aparecer se você ligar de novo.
        </p>
        {erro && (
          <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
            {erro}
          </p>
        )}
      </div>
    </div>
  );
}
