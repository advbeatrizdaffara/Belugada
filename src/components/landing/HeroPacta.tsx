"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { LINK_WHATSAPP } from "./HeaderPacta";

gsap.registerPlugin(useGSAP);

// Exemplo ilustrativo (nomes fictícios): um lote de documentos, uma barra por pessoa.
const LOTE = [
  { nome: "Ana", documento: "Aditivo de jornada 5x2", largura: 92, tom: "tinta" },
  { nome: "Bruno", documento: "Aditivo de jornada 5x2", largura: 78, tom: "clara" },
  { nome: "Carla", documento: "Aditivo de jornada 5x2", largura: 100, tom: "salvia" },
  { nome: "Diego", documento: "Aditivo de jornada 5x2", largura: 66, tom: "tinta" },
  { nome: "Elisa", documento: "Aditivo de jornada 5x2", largura: 86, tom: "clara" },
] as const;

const TOM = {
  tinta: "bg-[var(--pt-tinta)] text-[var(--pt-papel)]",
  clara: "bg-[var(--pt-salvia-clara)] text-[var(--pt-tinta)]",
  salvia: "bg-[var(--pt-salvia)] text-white",
};

export function HeroPacta() {
  const escopo = useRef<HTMLElement>(null);

  useGSAP(
    (_context, contextSafe) => {
      // Conteúdo nasce visível; a animação só entra depois do primeiro frame.
      requestAnimationFrame(
        contextSafe!(() => {
          const mm = gsap.matchMedia();
          mm.add("(prefers-reduced-motion: no-preference)", () => {
            const contador = escopo.current?.querySelector<HTMLElement>("[data-contador]");
            const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
            tl.from("[data-hero-texto]", { y: 28, autoAlpha: 0, duration: 0.9, stagger: 0.1 })
              .from(
                "[data-barra]",
                {
                  scaleX: 0,
                  transformOrigin: "left center",
                  duration: 1,
                  stagger: {
                    each: 0.22,
                    onComplete() {
                      // o "lote" vai sendo gerado: 1 de 5, 2 de 5...
                      if (contador) contador.textContent = String(Number(contador.dataset.feitos ?? 0) + 1);
                      if (contador) contador.dataset.feitos = contador.textContent;
                    },
                  },
                },
                "-=0.5"
              )
              .from("[data-barra] span", { autoAlpha: 0, duration: 0.4, stagger: 0.22 }, "<0.3");
            if (contador) {
              contador.dataset.feitos = "0";
              contador.textContent = "0";
            }
          });
        })
      );
    },
    { scope: escopo }
  );

  return (
    <section ref={escopo} className="relative overflow-hidden pt-16">
      {/* fios da grade de 12 colunas, como num cartaz suíço */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="grade-12 mx-auto h-full max-w-[1240px] px-5 sm:px-10">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="border-x border-[var(--pt-grade)]" />
          ))}
        </div>
      </div>

      <div className="grade-12 relative mx-auto max-w-[1240px] gap-y-0 px-5 pb-20 pt-14 sm:px-10 sm:pb-28 sm:pt-20">
        <h1
          data-hero-texto
          className="col-span-12 text-[clamp(2.6rem,6.6vw,5.4rem)] font-extrabold leading-[0.93] tracking-[-0.04em]"
        >
          Seus documentos,
          <br />
          <span className="text-[var(--pt-salvia)]">preenchidos</span> sozinhos.
        </h1>

        <div className="col-span-12 mt-8 sm:mt-10 lg:col-span-5">
          <p data-hero-texto className="max-w-[52ch] text-lg leading-relaxed text-[var(--pt-tinta-suave)]">
            A PACTA não escreve documentos: ela recebe os modelos que a sua empresa já usa e os torna
            automáticos. Contratos, termos e aditivos saem preenchidos para cada funcionário, cliente
            ou prestador — um de cada vez ou um setor inteiro.
          </p>
          <div data-hero-texto className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
            <a
              href={LINK_WHATSAPP}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[var(--pt-salvia)] px-5 py-3.5 font-semibold text-white transition-colors hover:bg-[var(--pt-salvia-escura)]"
            >
              Conversar no WhatsApp
            </a>
            <a href="#como-funciona" className="border-b-2 border-current pb-0.5 font-semibold">
              Como funciona
            </a>
          </div>
        </div>

        <figure className="col-span-12 mt-14 self-end lg:col-span-6 lg:col-start-7 lg:mt-0">
          <figcaption className="mb-3 flex items-baseline justify-between gap-4 text-sm font-semibold">
            <span>Gerar em lote · Aditivo de jornada 5x2</span>
            <span className="tabular-nums text-[var(--pt-tinta-suave)]">
              <span data-contador>{LOTE.length}</span> de {LOTE.length}
            </span>
          </figcaption>
          <ul className="flex flex-col gap-2.5" aria-label="Exemplo ilustrativo: um documento gerado para cada funcionário">
            {LOTE.map((b) => (
              <li
                key={b.nome}
                data-barra
                className={`flex h-[38px] items-center px-3 text-sm font-medium ${TOM[b.tom]}`}
                style={{ width: `${b.largura}%` }}
              >
                <span className="truncate">
                  {b.nome} — {b.documento}.docx
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-[var(--pt-tinta-suave)]">Exemplo ilustrativo, com nomes fictícios.</p>
        </figure>
      </div>
    </section>
  );
}
