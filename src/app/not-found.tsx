import Link from "next/link";
import { PactaLogo } from "@/components/PactaLogo";

export default function NaoEncontrado() {
  return (
    <div className="landing-pacta flex min-h-screen flex-col">
      <div className="mx-auto w-full max-w-[1240px] px-5 pt-6 sm:px-10">
        <Link href="/" aria-label="PACTA — início" className="inline-block text-[var(--pt-tinta)]">
          <PactaLogo className="h-7 w-auto" />
        </Link>
      </div>
      <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-center px-5 pb-20 sm:px-10">
        <p className="text-sm font-semibold text-[var(--pt-tinta-suave)]">Erro 404</p>
        <h1 className="mt-3 max-w-[14ch] text-[clamp(2.6rem,6vw,4.8rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
          Esta página <span className="text-[var(--pt-salvia)]">não existe</span>.
        </h1>
        <p className="mt-6 max-w-[48ch] text-lg text-[var(--pt-tinta-suave)]">
          O endereço pode ter mudado ou o registro foi removido.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
          <Link href="/" className="bg-[var(--pt-salvia)] px-5 py-3.5 font-semibold text-white transition-colors hover:bg-[var(--pt-salvia-escura)]">
            Ir para o início
          </Link>
          <Link href="/login" className="border-b-2 border-current pb-0.5 font-semibold">
            Entrar
          </Link>
        </div>
      </main>
    </div>
  );
}
