"use client";

import { useEffect, useId, useRef } from "react";
import type { Aviso } from "@/lib/horario";

/** Janela modal nos moldes das demais do painel. */
export function Janela({
  titulo,
  aoFechar,
  larga = false,
  children,
}: {
  titulo: string;
  aoFechar: () => void;
  larga?: boolean;
  children: React.ReactNode;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    if (!janela.current?.open) janela.current?.showModal();
  }, []);

  return (
    <dialog
      ref={janela}
      aria-labelledby={idTitulo}
      onClose={aoFechar}
      className={`m-auto max-h-[92vh] ${larga ? "w-[min(52rem,calc(100vw-1rem))]" : "w-[min(34rem,calc(100vw-1rem))]"} border border-border bg-surface p-5 text-ink backdrop:bg-black/50`}
    >
      <h2 id={idTitulo} className="text-h3 text-ink">
        {titulo}
      </h2>
      {children}
    </dialog>
  );
}

export function ListaAvisos({ avisos }: { avisos: Aviso[] }) {
  if (avisos.length === 0) return null;
  return (
    <ul className="space-y-0.5 text-caption">
      {avisos.map((a) => (
        <li
          key={a.texto}
          className={a.nivel === "erro" ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}
        >
          {a.texto}
        </li>
      ))}
    </ul>
  );
}
