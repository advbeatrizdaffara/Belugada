"use client";

import { useState } from "react";
import Link from "next/link";
import { TelaAcesso } from "@/components/TelaAcesso";

export default function EsqueciSenhaPage() {
  const [emailOuLogin, setEmailOuLogin] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [carregando, setCarregando] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);

    await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailOuLogin }),
    });

    setCarregando(false);
    setEnviado(true);
  }

  const voltar = (
    <Link href="/login" className="link-acao">
      Voltar para o login
    </Link>
  );

  if (enviado) {
    return (
      <TelaAcesso titulo="Verifique seu e-mail" rodape={voltar}>
        <p className="text-sm text-[var(--ai-tinta-suave)]" role="status">
          Se o usuário ou e-mail existir na nossa base, você vai receber um link para redefinir a senha em
          instantes.
        </p>
      </TelaAcesso>
    );
  }

  return (
    <TelaAcesso titulo="Esqueci minha senha" rodape={voltar}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-[var(--ai-tinta-suave)]">
          Informe seu usuário ou e-mail para receber um link de redefinição.
        </p>
        <div>
          <label htmlFor="esqueci-login" className="label">
            Usuário ou e-mail
          </label>
          <input
            id="esqueci-login"
            type="text"
            value={emailOuLogin}
            onChange={(e) => setEmailOuLogin(e.target.value)}
            required
            autoComplete="username"
            className="input"
          />
        </div>
        <button type="submit" disabled={carregando} className="btn-primary w-full">
          {carregando ? "Enviando..." : "Enviar link de redefinição"}
        </button>
      </form>
    </TelaAcesso>
  );
}
