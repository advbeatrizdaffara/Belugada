"use client";

import { useRef } from "react";
import { useRevelar } from "./useRevelar";

// Separação clara entre o jurídico (assessoria) e a ferramenta (PACTA) —
// exigência das regras de publicidade da OAB, ver PRODUCT.md.
export function SecaoQuemFaz() {
  const escopo = useRef<HTMLElement>(null);
  useRevelar(escopo);

  return (
    <section ref={escopo} className="bg-[var(--pt-salvia-clara)]">
      <div className="grade-12 mx-auto max-w-[1240px] gap-y-10 px-5 py-20 sm:px-10 sm:py-24">
        <h2
          data-revelar
          className="col-span-12 text-balance text-[clamp(2rem,4vw,3rem)] font-extrabold leading-none tracking-[-0.03em] lg:col-span-4"
        >
          Quem faz o quê
        </h2>
        <div data-revelar className="col-span-12 border-t-[3px] border-[var(--pt-tinta)] pt-5 sm:col-span-6 lg:col-span-4">
          <h3 className="text-xl font-bold">A sua empresa</h3>
          <p className="mt-3 text-[var(--pt-tinta-suave)]">
            Envia os modelos que já usa, elaborados pela assessoria jurídica dela, que responde pelo
            conteúdo deles.
          </p>
        </div>
        <div data-revelar className="col-span-12 border-t-[3px] border-[var(--pt-salvia)] pt-5 sm:col-span-6 lg:col-span-4">
          <h3 className="text-xl font-bold">A PACTA</h3>
          <p className="mt-3 text-[var(--pt-tinta-suave)]">
            É a ferramenta: recebe os modelos, torna cada um automático, preenche com os dados de cada
            pessoa e organiza prazos e histórico. Não redige, não revisa e não presta serviço jurídico.
          </p>
        </div>
      </div>
    </section>
  );
}
