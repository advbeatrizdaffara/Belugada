"use client";

/** Avisa, depois do envio, que o arquivo tem [[campos]] que o sistema não sabe preencher. */
export function AvisoVariaveis({ variaveis, aoFechar }: { variaveis: string[]; aoFechar: () => void }) {
  if (variaveis.length === 0) return null;

  return (
    <div
      role="status"
      className="flex items-start gap-4 rounded-pa-md border border-border bg-warning-bg px-4 py-3 text-body-sm text-warning"
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium">O arquivo foi enviado, mas tem campos que o sistema não conhece:</p>
        <p className="mt-1 break-words">{variaveis.map((v) => `[[${v}]]`).join(", ")}</p>
        <p className="mt-1">
          Eles sairão como &quot;undefined&quot; no documento. Preencha ou corrija no Word, remova este arquivo e envie
          de novo.
        </p>
      </div>
      <button onClick={aoFechar} className="shrink-0 font-medium hover:underline">
        Fechar
      </button>
    </div>
  );
}
