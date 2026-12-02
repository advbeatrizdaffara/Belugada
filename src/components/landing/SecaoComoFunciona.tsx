"use client";

import { useRef } from "react";
import { useRevelar } from "./useRevelar";

// A ordem é o próprio processo, por isso numerada.
const ETAPAS = [
  {
    titulo: "Você envia os seus modelos",
    texto: "Os documentos que a empresa já usa, elaborados pela assessoria jurídica dela, em Word, como estão hoje.",
  },
  {
    titulo: "Eles ficam prontos na PACTA",
    texto: "Nós deixamos cada modelo pronto para ser preenchido automaticamente. O texto continua o da sua empresa.",
  },
  {
    titulo: "Você cadastra as pessoas",
    texto: "Funcionários, clientes e prestadores, um a um ou por planilha. O que faltar fica sinalizado.",
  },
  {
    titulo: "Os documentos saem preenchidos",
    texto: "Para uma pessoa ou um setor inteiro, quantas vezes precisar, com os prazos avisados antes da data.",
  },
];

export function SecaoComoFunciona() {
  const escopo = useRef<HTMLElement>(null);
  useRevelar(escopo);

  return (
    <section id="como-funciona" ref={escopo} className="scroll-mt-16 border-t-[3px] border-[var(--pt-tinta)]">
      <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-10 sm:py-28">
        <div className="grade-12">
          <h2
            data-revelar
            className="col-span-12 text-balance text-[clamp(2rem,4vw,3rem)] font-extrabold leading-none tracking-[-0.03em] lg:col-span-5"
          >
            Como funciona
          </h2>
          <p data-revelar className="col-span-12 mt-5 max-w-[52ch] text-lg text-[var(--pt-tinta-suave)] lg:col-span-5 lg:col-start-7 lg:mt-1">
            O conteúdo dos documentos é o da sua empresa. Na PACTA, o DP só informa os dados e escolhe o que gerar.
          </p>
        </div>

        <ol className="grade-12 mt-16 gap-y-12">
          {ETAPAS.map((e, i) => (
            <li key={e.titulo} data-revelar className="col-span-12 border-t border-[var(--pt-linha)] pt-5 sm:col-span-6 lg:col-span-3">
              <span aria-hidden="true" className="block text-5xl font-extrabold leading-none tracking-[-0.04em] text-[var(--pt-salvia)]">
                {i + 1}
              </span>
              <h3 className="mt-8 text-xl font-bold leading-tight tracking-[-0.01em]">{e.titulo}</h3>
              <p className="mt-3 text-[var(--pt-tinta-suave)]">{e.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
