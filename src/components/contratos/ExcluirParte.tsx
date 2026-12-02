"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

export function ExcluirParte({ parteId, nome, hrefDepois }: { parteId: string; nome: string; hrefDepois: string }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  async function excluir() {
    if (!confirm(`Excluir ${nome} de Clientes e prestadores?`)) return;
    setOcupado(true);
    setErro("");
    const res = await fetch(`/api/partes/${parteId}`, { method: "DELETE" }).catch(() => null);
    setOcupado(false);
    if (!res?.ok) {
      const d = await res?.json().catch(() => ({}));
      return setErro(d?.error || "Não foi possível excluir.");
    }
    router.push(hrefDepois);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <Button variant="ghost" className="text-body-sm text-red-700 dark:text-red-300" loading={ocupado} onClick={excluir}>
        Excluir parte
      </Button>
      {erro && (
        <p role="alert" className="text-body-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}
    </div>
  );
}
