"use client";

import { useRef } from "react";
import { useRevelar } from "./useRevelar";

// A ordem é o próprio processo, por isso numerada.
const ETAPAS = [
  {
    titulo: "A assessoria jurídica elabora os modelos",
    texto: "Contratos, termos e aditivos da empresa entram na PACTA com os campos a preencher já marcados.",
  },
  {
    titulo: "O DP cadastra os funcionários",
    texto: "Um por um ou a equipe inteira por planilha. O que faltar fica sinalizado para completar depois.",
  },
  {
    titulo: "A PACTA preenche os documentos",
    texto: "Escolha o documento e para quem: uma pessoa, um setor ou todos. Cada um sai com os seus dados.",
  },
  {
    titulo: "Os prazos ficam à vista",
    texto: "Fim da experiência, do banco de horas e vencimento de documentos aparecem antes de chegar a data.",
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
            O conteúdo jurídico vem pronto nos modelos. O DP só informa os dados e escolhe o que gerar.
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
