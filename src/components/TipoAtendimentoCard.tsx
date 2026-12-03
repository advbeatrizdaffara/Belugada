"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { OpcoesAtendimento } from "@/components/OpcoesAtendimento";
import type { TipoAtendimento } from "@/lib/tipoAtendimento";

export function TipoAtendimentoCard({
  empresaId,
  atual,
  logins,
}: {
  empresaId: string;
  atual: TipoAtendimento;
  /** Logins que a empresa já tem (bloqueados quando ela não usa o sistema). */
  logins: string[];
}) {
  const router = useRouter();
  const [tipo, setTipo] = useState(atual);
  const [loginAcesso, setLoginAcesso] = useState("");
  const [senhaAcesso, setSenhaAcesso] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [salvo, setSalvo] = useState(false);

  const mudou = tipo !== atual;
  const criarLogin = tipo === "SISTEMA" && logins.length === 0;
  const lista = logins.join(", ");

  function consequencia() {
    if (!mudou) return null;
    if (tipo === "SISTEMA") {
      return logins.length > 0 ? `O acesso volta a funcionar: ${lista}.` : "Crie o login com que a empresa vai entrar.";
    }
    const partes = [];
    if (atual === "SISTEMA" && logins.length > 0) partes.push(`O acesso fica bloqueado: ${lista}.`);
    if (tipo === "MODELOS") partes.push("Funcionários, contratos e pílulas deixam de aparecer.");
    partes.push("Nenhum dado é apagado.");
    return partes.join(" ");
  }

  async function salvar() {
    setErro("");
    setSalvando(true);
    const res = await fetch(`/api/admin/empresas/${empresaId}/tipo-atendimento`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo, loginAcesso, senhaAcesso }),
    }).catch(() => null);
    setSalvando(false);
    if (!res?.ok) {
      const data = await res?.json().catch(() => null);
      setErro(data?.error || "Não foi possível salvar. Tente de novo.");
      return;
    }
    setLoginAcesso("");
    setSenhaAcesso("");
    setSalvo(true);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Atendimento</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <OpcoesAtendimento
          valor={tipo}
          onChange={(novo) => {
            setTipo(novo);
            setErro("");
            setSalvo(false);
          }}
        />
        {mudou && criarLogin && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Login/e-mail de acesso" value={loginAcesso} onChange={(e) => setLoginAcesso(e.target.value)} />
            <Input label="Senha" value={senhaAcesso} onChange={(e) => setSenhaAcesso(e.target.value)} />
          </div>
        )}
        {mudou && <p className="text-body-sm text-ink">{consequencia()}</p>}
        {erro && (
          <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
            {erro}
          </p>
        )}
        {salvo && !mudou && (
          <p role="status" className="text-body-sm text-ink-muted">
            Atendimento atualizado.
          </p>
        )}
        {mudou && (
          <Button
            variant="primary"
            className="text-body-sm"
            onClick={salvar}
            loading={salvando}
            disabled={criarLogin && (!loginAcesso.trim() || !senhaAcesso)}
          >
            Salvar atendimento
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
