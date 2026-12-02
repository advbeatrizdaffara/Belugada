import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/preCadastro";
import { PactaLogo } from "@/components/PactaLogo";
import { FormPreCadastro } from "@/components/preCadastro/FormPreCadastro";

export const metadata: Metadata = {
  title: "Pré-cadastro — PACTA",
  robots: { index: false, follow: false },
};

/**
 * Página pública do link de pré-cadastro. Não mostra nenhum dado já
 * cadastrado: só o primeiro nome (para a pessoa saber que o link é dela) e o
 * nome da empresa.
 */
export default async function PreCadastroPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const convite = await prisma.convitePreCadastro.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      funcionario: {
        select: { nomeCompleto: true, empresa: { select: { razaoSocial: true, nomeFantasia: true } } },
      },
    },
  });

  const valido = convite && convite.status === "ABERTO" && convite.expiraEm > new Date();
  const primeiroNome = convite?.funcionario.nomeCompleto.trim().split(/\s+/)[0] ?? "";
  const empresa = convite ? convite.funcionario.empresa.nomeFantasia || convite.funcionario.empresa.razaoSocial : "";

  return (
    <div className="app-interno min-h-screen px-4 py-10">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-8 text-[var(--ai-tinta)]">
          <PactaLogo className="h-8 w-auto" />
        </div>

        {!valido ? (
          <div className="card">
            <h1 className="text-2xl font-extrabold tracking-[-0.02em]">
              {convite?.status === "RESPONDIDO" || convite?.status === "APROVADO" ? "Pré-cadastro já enviado" : "Link expirado"}
            </h1>
            <p className="mt-3 text-sm text-[var(--ai-tinta-suave)]">
              {convite?.status === "RESPONDIDO" || convite?.status === "APROVADO"
                ? "Recebemos seus dados. Se precisar corrigir algo, peça um novo link ao RH da sua empresa."
                : "Este link não vale mais. Peça um novo ao RH da sua empresa."}
            </p>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Olá, {primeiroNome}!</h1>
            <p className="mt-2 text-[var(--ai-tinta-suave)]">
              O RH da <strong className="text-[var(--ai-tinta)]">{empresa}</strong> pediu que você complete seus dados
              de cadastro. Preencha o que tiver em mãos; o RH confere antes de salvar.
            </p>
            <FormPreCadastro token={token} />
          </>
        )}

        <p className="mt-8 text-xs text-[var(--ai-tinta-suave)]">
          Seus dados vão só para a sua empresa e são tratados conforme a LGPD. PACTA é a ferramenta usada pelo RH.
        </p>
      </div>
    </div>
  );
}
