"use client";

import { useRef, type ReactNode } from "react";
import { useRevelar } from "./useRevelar";

// Formas planas no lugar de ícones: cada recurso ganha uma geometria própria.
const FORMAS: Record<string, ReactNode> = {
  lote: (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden="true">
      <rect y="2" width="40" height="8" fill="var(--pt-tinta)" />
      <rect y="16" width="30" height="8" fill="var(--pt-salvia)" />
      <rect y="30" width="36" height="8" fill="var(--pt-salvia-clara)" />
    </svg>
  ),
  prazos: (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden="true">
      <circle cx="20" cy="20" r="19" fill="var(--pt-salvia-clara)" />
      <path d="M20 20V1a19 19 0 0 1 19 19z" fill="var(--pt-salvia)" />
    </svg>
  ),
  planilha: (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden="true">
      <rect x="1" y="1" width="38" height="38" fill="none" stroke="var(--pt-tinta)" strokeWidth="2" />
      <path d="M1 14h38M1 27h38M14 1v38" stroke="var(--pt-tinta)" strokeWidth="2" />
      <rect x="15" y="15" width="23" height="11" fill="var(--pt-salvia)" />
    </svg>
  ),
  data: (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden="true">
      <rect width="40" height="40" fill="var(--pt-tinta)" />
      <rect x="0" y="28" width="40" height="12" fill="var(--pt-salvia-clara)" />
    </svg>
  ),
  contratos: (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden="true">
      <rect x="0" y="0" width="18" height="40" fill="var(--pt-tinta)" />
      <rect x="22" y="0" width="18" height="40" fill="var(--pt-salvia-clara)" />
      <rect x="22" y="26" width="18" height="14" fill="var(--pt-salvia)" />
    </svg>
  ),
  historico: (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden="true">
      <rect x="12" y="0" width="28" height="28" fill="var(--pt-salvia-clara)" />
      <rect x="6" y="6" width="28" height="28" fill="var(--pt-salvia)" />
      <rect x="0" y="12" width="28" height="28" fill="var(--pt-tinta)" />
    </svg>
  ),
};

const RECURSOS = [
  {
    forma: "lote",
    titulo: "Gerar em lote",
    texto: "Escolha o documento e os funcionários — todos, um setor, um cargo ou alguns — e baixe um arquivo por pessoa, num único .zip.",
  },
  {
    forma: "prazos",
    titulo: "Prazos avisados",
    texto: "Fim do período de experiência, do banco de horas e vencimento de documentos aparecem no painel de prazos, com aviso antes da data.",
  },
  {
    forma: "contratos",
    titulo: "Contratos com clientes e prestadores",
    texto: "Além do trabalhista, os contratos de prestação de serviço da empresa: vigência, renovação e reajuste acompanhados, com aviso antes do prazo.",
  },
  {
    forma: "planilha",
    titulo: "Cadastro por planilha",
    texto: "A equipe entra de uma vez, só com nome e CPF se for o caso. A PACTA aponta o que falta completar em cada cadastro.",
  },
  {
    forma: "data",
    titulo: "Dados e datas no lugar",
    texto: "Cada documento sai com os dados do funcionário e da empresa, e a data da assinatura escrita por extenso.",
  },
  {
    forma: "historico",
    titulo: "Histórico de cada documento",
    texto: "Quem gerou, quando e com quais dados fica registrado. Dá para baixar de novo quando precisar.",
  },
];

export function SecaoRecursos() {
  const escopo = useRef<HTMLElement>(null);
  useRevelar(escopo);

  return (
    <section id="recursos" ref={escopo} className="scroll-mt-16 border-t-[3px] border-[var(--pt-tinta)]">
      <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-10 sm:py-28">
        <h2
          data-revelar
          className="max-w-[16ch] text-balance text-[clamp(2rem,4vw,3rem)] font-extrabold leading-none tracking-[-0.03em]"
        >
          O que o DP faz na PACTA
        </h2>

        <ul className="mt-14 border-b border-[var(--pt-linha)]">
          {RECURSOS.map((r) => (
            <li key={r.titulo} data-revelar className="grade-12 items-start gap-y-3 border-t border-[var(--pt-linha)] py-7">
              <div className="col-span-12 sm:col-span-2 lg:col-span-1">{FORMAS[r.forma]}</div>
              <h3 className="col-span-12 text-xl font-bold tracking-[-0.01em] sm:col-span-4 lg:col-span-4">{r.titulo}</h3>
              <p className="col-span-12 max-w-[60ch] text-[var(--pt-tinta-suave)] sm:col-span-6 sm:col-start-7 lg:col-span-6 lg:col-start-7">
                {r.texto}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
