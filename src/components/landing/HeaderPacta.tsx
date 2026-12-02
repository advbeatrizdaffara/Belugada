"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PactaLogo } from "../PactaLogo";
import { NUMERO_WHATSAPP } from "../BotaoWhatsapp";

const LINKS = [
  { href: "#como-funciona", rotulo: "Como funciona" },
  { href: "#recursos", rotulo: "Recursos" },
  { href: "#duvidas", rotulo: "Dúvidas" },
];

export const LINK_WHATSAPP = `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(
  "Olá! Quero conhecer a PACTA."
)}`;

export function HeaderPacta() {
  const [aberto, setAberto] = useState(false);
  const [rolado, setRolado] = useState(false);

  useEffect(() => {
    const onScroll = () => setRolado(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 bg-[var(--pt-papel)] transition-[border-color] duration-200 border-b ${
        rolado || aberto ? "border-[var(--pt-linha)]" : "border-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 sm:px-10">
        <Link href="/" className="text-[var(--pt-tinta)]" aria-label="PACTA — início">
          <PactaLogo className="h-7 w-auto" />
        </Link>

        <nav className="hidden items-center gap-8 text-sm font-medium md:flex" aria-label="Navegação principal">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="hover:text-[var(--pt-salvia)] transition-colors">
              {l.rotulo}
            </a>
          ))}
          <Link href="/login" className="hover:text-[var(--pt-salvia)] transition-colors">
            Entrar
          </Link>
          <a
            href={LINK_WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-[var(--pt-salvia)] px-4 py-2.5 font-semibold text-white transition-colors hover:bg-[var(--pt-salvia-escura)]"
          >
            Conversar no WhatsApp
          </a>
        </nav>

        <button
          className="-mr-2 p-2 md:hidden"
          onClick={() => setAberto(!aberto)}
          aria-label={aberto ? "Fechar menu" : "Abrir menu"}
          aria-expanded={aberto}
        >
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
            {aberto ? (
              <path d="M4 4l14 14M18 4L4 18" stroke="currentColor" strokeWidth="2" />
            ) : (
              <path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" strokeWidth="2" />
            )}
          </svg>
        </button>
      </div>

      {aberto && (
        <nav className="flex flex-col px-5 pb-5 md:hidden" aria-label="Navegação principal">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={() => setAberto(false)}
              className="border-b border-[var(--pt-linha)] py-3.5 text-lg font-semibold"
            >
              {l.rotulo}
            </a>
          ))}
          <Link href="/login" className="border-b border-[var(--pt-linha)] py-3.5 text-lg font-semibold">
            Entrar
          </Link>
          <a
            href={LINK_WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 bg-[var(--pt-salvia)] px-4 py-3.5 text-center font-semibold text-white"
          >
            Conversar no WhatsApp
          </a>
        </nav>
      )}
    </header>
  );
}
