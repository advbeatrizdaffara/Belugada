"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { TelaAcesso } from "@/components/TelaAcesso";

function RedefinirSenhaForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [novaSenha, setNovaSenha] = useState("");
  const [confirmaSenha, setConfirmaSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [sucesso, setSucesso] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro("");

    if (!token) {
      setErro("Link inválido — token não encontrado na URL.");
      return;
    }

    if (novaSenha !== confirmaSenha) {
      setErro("As senhas não coincidem.");
      return;
    }

    if (novaSenha.length < 8) {
      setErro("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }

    setCarregando(true);

    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, novaSenha }),
    });

    const data = await res.json();
    setCarregando(false);

    if (!res.ok) {
      setErro(data.error || "Não foi possível redefinir a senha.");
      return;
    }

    setSucesso(true);
    setTimeout(() => router.push("/login"), 2000);
  }

  if (!token) {
    return (
      <TelaAcesso
        titulo="Link inválido"
        rodape={
          <Link href="/esqueci-senha" className="link-acao">
            Pedir um novo link
          </Link>
        }
      >
        <p className="text-sm text-[var(--ai-tinta-suave)]">
          Este link de redefinição não é válido ou está incompleto. Peça um novo em &quot;Esqueci minha senha&quot;.
        </p>
      </TelaAcesso>
    );
  }

  if (sucesso) {
    return (
      <TelaAcesso titulo="Senha redefinida">
        <p className="text-sm text-[var(--ai-tinta-suave)]" role="status">
          Pronto. Redirecionando para o login...
        </p>
      </TelaAcesso>
    );
  }

  return (
    <TelaAcesso
      titulo="Redefinir senha"
      rodape={
        <Link href="/login" className="link-acao">
          Voltar para o login
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="nova-senha" className="label">
            Nova senha
          </label>
          <input
            id="nova-senha"
            type="password"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
            aria-describedby="nova-senha-ajuda"
            className="input"
          />
          <p id="nova-senha-ajuda" className="mt-1 text-xs text-[var(--ai-tinta-suave)]">
            Pelo menos 8 caracteres.
          </p>
        </div>
        <div>
          <label htmlFor="confirma-senha" className="label">
            Confirmar nova senha
          </label>
          <input
            id="confirma-senha"
            type="password"
            value={confirmaSenha}
            onChange={(e) => setConfirmaSenha(e.target.value)}
            required
            autoComplete="new-password"
            className="input"
          />
        </div>
        {erro && (
          <p role="alert" className="text-sm text-red-600">
            {erro}
          </p>
        )}
        <button type="submit" disabled={carregando} className="btn-primary w-full">
          {carregando ? "Salvando..." : "Redefinir senha"}
        </button>
      </form>
    </TelaAcesso>
  );
}

export default function RedefinirSenhaPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm">Carregando...</p>}>
      <RedefinirSenhaForm />
    </Suspense>
  );
}
