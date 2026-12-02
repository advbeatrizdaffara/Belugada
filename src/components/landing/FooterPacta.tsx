"use client";

import Link from "next/link";
import { PactaLogo } from "../PactaLogo";
import { EVENTO_ABRIR_PREFERENCIAS_COOKIES } from "../BannerCookies";

export function FooterPacta() {
  return (
    <footer className="bg-[var(--pt-papel)]">
      <div className="grade-12 mx-auto max-w-[1240px] gap-y-8 px-5 py-12 text-sm sm:px-10">
        <div className="col-span-12 lg:col-span-5">
          <PactaLogo className="h-7 w-auto text-[var(--pt-tinta)]" />
          <p className="mt-4 max-w-[46ch] text-[var(--pt-tinta-suave)]">
            A PACTA é uma ferramenta de geração e organização de documentos. Não presta serviços
            jurídicos; o conteúdo dos modelos é de responsabilidade da assessoria jurídica de cada empresa.
          </p>
        </div>
        <nav className="col-span-12 flex flex-wrap items-start gap-x-6 gap-y-2 whitespace-nowrap lg:col-span-5 lg:col-start-6" aria-label="Rodapé">
          <Link href="/login" className="font-semibold hover:text-[var(--pt-salvia)]">
            Entrar
          </Link>
          <Link href="/politica-de-cookies" className="hover:text-[var(--pt-salvia)]">
            Política de cookies
          </Link>
          <button
            onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR_PREFERENCIAS_COOKIES))}
            className="hover:text-[var(--pt-salvia)]"
          >
            Preferências de cookies
          </button>
        </nav>
        <p className="col-span-12 text-[var(--pt-tinta-suave)] lg:col-span-1 lg:col-start-12 lg:text-right">
          © {new Date().getFullYear()} PACTA
        </p>
      </div>
    </footer>
  );
}
