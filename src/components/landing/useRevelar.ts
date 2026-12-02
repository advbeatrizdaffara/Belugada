"use client";

import { type RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Fade curto ao rolar para os elementos [data-revelar] dentro do escopo.
 * O conteúdo nasce visível: só escondemos depois do primeiro frame de rAF
 * (renderers sem rAF — bot, prerender, aba oculta — veem tudo), e nunca com
 * prefers-reduced-motion.
 */
export function useRevelar(escopo: RefObject<HTMLElement | null>) {
  useGSAP(
    (_context, contextSafe) => {
      requestAnimationFrame(
        contextSafe!(() => {
          const mm = gsap.matchMedia();
          mm.add("(prefers-reduced-motion: no-preference)", () => {
            gsap.utils.toArray<HTMLElement>("[data-revelar]").forEach((el) => {
              gsap.from(el, {
                y: 24,
                autoAlpha: 0,
                duration: 0.7,
                ease: "expo.out",
                scrollTrigger: { trigger: el, start: "top 88%", once: true },
              });
            });
          });
        })
      );
    },
    { scope: escopo }
  );
}
