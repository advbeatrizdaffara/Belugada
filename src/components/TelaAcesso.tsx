import Link from "next/link";
import { PactaLogo } from "@/components/PactaLogo";

/**
 * Moldura das telas de acesso (esqueci/redefinir senha): logo, um cartão e,
 * opcionalmente, um rodapé. Mesmo visual do login (classes .app-interno).
 */
export function TelaAcesso({ titulo, children, rodape }: { titulo: string; children: React.ReactNode; rodape?: React.ReactNode }) {
  return (
    <div className="app-interno flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Link href="/" aria-label="PACTA — início" className="text-[var(--ai-tinta)]">
            <PactaLogo className="h-10 w-auto" />
          </Link>
        </div>
        <div className="card">
          <h1 className="mb-6 text-2xl font-extrabold tracking-[-0.02em]">{titulo}</h1>
          {children}
        </div>
        {rodape && <div className="mt-6 text-center text-sm">{rodape}</div>}
      </div>
    </div>
  );
}
