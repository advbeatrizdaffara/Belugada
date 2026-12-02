"use client";

import { useRouter } from "next/navigation";

export function EscolherEmpresa({
  empresaId,
  empresas,
}: {
  empresaId: string;
  empresas: { id: string; nome: string }[];
}) {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="criar-documento-empresa" className="text-label font-semibold text-ink">
        Empresa
      </label>
      <select
        id="criar-documento-empresa"
        value={empresaId}
        onChange={(e) =>
          router.push(e.target.value ? `/admin/criar-documento?empresa=${e.target.value}` : "/admin/criar-documento")
        }
        className="w-full max-w-md rounded-pa-md border border-border bg-surface px-3 py-2 text-body-sm text-ink outline-none focus:border-salvia-500"
      >
        <option value="">Escolha a empresa...</option>
        {empresas.map((e) => (
          <option key={e.id} value={e.id}>
            {e.nome}
          </option>
        ))}
      </select>
    </div>
  );
}
