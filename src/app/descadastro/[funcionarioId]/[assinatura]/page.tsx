import type { Metadata } from "next";
import { assinaturaValida } from "@/lib/pilulas";
import { TelaAcesso } from "@/components/TelaAcesso";

export const metadata: Metadata = {
  title: "Parar de receber lembretes — PACTA",
  robots: { index: false, follow: false },
};

export default async function DescadastroPage({
  params,
  searchParams,
}: {
  params: Promise<{ funcionarioId: string; assinatura: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { funcionarioId, assinatura } = await params;
  const { ok, erro } = await searchParams;
  const valido = assinaturaValida(funcionarioId, assinatura);

  if (ok) {
    return (
      <TelaAcesso titulo="Pronto">
        <p className="text-sm text-[var(--ai-tinta-suave)]" role="status">
          Você não vai mais receber os lembretes do regulamento por e-mail. Se mudar de ideia, fale com o RH da sua empresa.
        </p>
      </TelaAcesso>
    );
  }

  if (!valido || erro) {
    return (
      <TelaAcesso titulo="Link inválido">
        <p className="text-sm text-[var(--ai-tinta-suave)]">
          Não conseguimos confirmar este link. Use o link do e-mail mais recente ou fale com o RH da sua empresa.
        </p>
      </TelaAcesso>
    );
  }

  return (
    <TelaAcesso titulo="Parar de receber lembretes?">
      <form action="/api/pilulas/descadastro" method="post" className="space-y-4">
        <p className="text-sm text-[var(--ai-tinta-suave)]">
          Você deixa de receber por e-mail os lembretes do regulamento interno da sua empresa.
        </p>
        <input type="hidden" name="funcionarioId" value={funcionarioId} />
        <input type="hidden" name="assinatura" value={assinatura} />
        <button type="submit" className="btn-primary w-full">
          Parar de receber
        </button>
      </form>
    </TelaAcesso>
  );
}
