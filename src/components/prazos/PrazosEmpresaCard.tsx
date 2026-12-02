"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EXPERIENCIA_MAX_DIAS } from "@/lib/prazos";

interface Props {
  empresaId: string;
  iniciais: {
    experienciaDias1: number;
    experienciaDias2: number;
    /** "AAAA-MM-DD" ou "" */
    bancoHorasInicio: string;
    bancoHorasFim: string;
  };
}

export function PrazosEmpresaCard({ empresaId, iniciais }: Props) {
  const router = useRouter();
  const [dias1, setDias1] = useState(String(iniciais.experienciaDias1));
  const [dias2, setDias2] = useState(String(iniciais.experienciaDias2));
  const [bancoInicio, setBancoInicio] = useState(iniciais.bancoHorasInicio);
  const [bancoFim, setBancoFim] = useState(iniciais.bancoHorasFim);
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  async function salvar() {
    setSalvando(true);
    setErros({});
    setMensagem(null);
    const res = await fetch(`/api/empresas/${empresaId}/prazos`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        experienciaDias1: Number(dias1 || 0),
        experienciaDias2: Number(dias2 || 0),
        bancoHorasInicio: bancoInicio || null,
        bancoHorasFim: bancoFim || null,
      }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSalvando(false);

    if (!res?.ok) {
      const porCampo: Record<string, string> = data?.camposInvalidos ?? {};
      setErros(porCampo);
      // erro de campo já aparece embaixo do campo; aqui só o que não tem lugar
      if (Object.keys(porCampo).length === 0) {
        setMensagem({ tipo: "erro", texto: data?.error || "Não foi possível salvar. Tente de novo." });
      }
      return;
    }
    setMensagem({ tipo: "ok", texto: "Padrões salvos." });
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Padrões de prazo</CardTitle>
        <CardDescription>Valem para todos os funcionários, exceto quem tiver um prazo próprio na ficha.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <fieldset className="space-y-3">
          <legend className="text-label font-semibold text-ink">Contrato de experiência</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="1º período (dias)"
              type="number"
              min={0}
              max={EXPERIENCIA_MAX_DIAS}
              inputMode="numeric"
              value={dias1}
              onChange={(e) => setDias1(e.target.value)}
              error={erros.experienciaDias1}
            />
            <Input
              label="2º período (dias)"
              type="number"
              min={0}
              max={EXPERIENCIA_MAX_DIAS}
              inputMode="numeric"
              value={dias2}
              onChange={(e) => setDias2(e.target.value)}
              error={erros.experienciaDias2}
            />
          </div>
          <p className="text-caption text-ink-muted">
            Ex.: 45 + 45 ou 30 + 60, até {EXPERIENCIA_MAX_DIAS} dias no total. Use 0 no 1º período se a empresa não
            usa experiência.
          </p>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-label font-semibold text-ink">Banco de horas da empresa</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Início"
              type="date"
              value={bancoInicio}
              onChange={(e) => setBancoInicio(e.target.value)}
              error={erros.bancoHorasInicio}
            />
            <Input
              label="Fim"
              type="date"
              value={bancoFim}
              onChange={(e) => setBancoFim(e.target.value)}
              error={erros.bancoHorasFim}
            />
          </div>
          <p className="text-caption text-ink-muted">
            Em branco se cada funcionário tem o seu acordo. Acordo coletivo vale por até 1 ano.
          </p>
        </fieldset>

        {mensagem && (
          <p
            role={mensagem.tipo === "erro" ? "alert" : "status"}
            className={`text-body-sm ${mensagem.tipo === "erro" ? "text-red-600 dark:text-red-400" : "text-green-700 dark:text-green-400"}`}
          >
            {mensagem.texto}
          </p>
        )}

        <Button variant="primary" className="text-body-sm" onClick={salvar} loading={salvando}>
          Salvar padrões
        </Button>
      </CardContent>
    </Card>
  );
}
