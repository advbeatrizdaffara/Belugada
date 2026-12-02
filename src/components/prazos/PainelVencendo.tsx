import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { descricaoPrazo } from "@/lib/vencimentos";
import type { ItemVencendo } from "@/lib/vencendo";

function IconeCalendario() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-6 w-6" aria-hidden="true">
      <rect x="3" y="4.5" width="14" height="12.5" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3 8.5h14M7 2.75v3.5M13 2.75v3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

const GRUPOS = [
  { id: "atrasado", titulo: "Venceu", filtro: (d: number) => d < 0 },
  { id: "semana", titulo: "Nos próximos 7 dias", filtro: (d: number) => d >= 0 && d <= 7 },
  { id: "depois", titulo: "Mais adiante", filtro: (d: number) => d > 7 },
] as const;

function classeSelo(dias: number): string {
  if (dias <= 7) return "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300";
  if (dias <= 15) return "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300";
  return "bg-surface-alt text-ink-muted";
}

export function PainelVencendo({
  itens,
  janelaDias,
  mostrarEmpresa,
  hrefItem,
  mostrarNatureza = true,
}: {
  itens: ItemVencendo[];
  janelaDias: number;
  mostrarEmpresa: boolean;
  /** Link de cada item: ficha do funcionário, do contrato ou, no prazo da empresa toda, onde ajustá-lo. */
  hrefItem: (item: ItemVencendo) => string;
  /** Etiqueta Trabalhista / Cível em cada item (some quando só há um dos lados). */
  mostrarNatureza?: boolean;
}) {
  if (itens.length === 0) {
    return (
      <EmptyState
        icone={<IconeCalendario />}
        titulo="Nada vencendo"
        descricao={`Nenhum prazo vence nos próximos ${janelaDias} dias.`}
      />
    );
  }

  return (
    <div className="space-y-6">
      {GRUPOS.map((g) => {
        const doGrupo = itens.filter((i) => g.filtro(i.diasRestantes));
        if (doGrupo.length === 0) return null;
        return (
          <Card key={g.id}>
            <CardHeader>
              <CardTitle>{g.titulo}</CardTitle>
              <CardDescription>{doGrupo.length} item(ns)</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border">
                {doGrupo.map((item) => (
                  <li key={item.chave} className="flex flex-wrap items-start justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-body-sm font-medium text-ink">
                        {item.titulo}
                        {mostrarNatureza && (
                          <span
                            className={[
                              "px-2 py-px text-caption font-semibold",
                              item.natureza === "CIVEL"
                                ? "bg-areia-100 text-areia-700 dark:bg-areia-900 dark:text-areia-200"
                                : "bg-salvia-50 text-salvia-700 dark:bg-salvia-900 dark:text-salvia-200",
                            ].join(" ")}
                          >
                            {item.natureza === "CIVEL" ? "Cível" : "Trabalhista"}
                          </span>
                        )}
                      </p>
                      <p className="text-body-sm">
                        <Link
                          href={hrefItem(item)}
                          className="text-salvia-600 hover:text-salvia-700 hover:underline dark:text-salvia-300 dark:hover:text-salvia-200"
                        >
                          {item.funcionarioNome ?? item.parteNome ?? "Todos sem acordo próprio"}
                        </Link>
                        {mostrarEmpresa && <span className="text-ink-muted"> · {item.empresaNome}</span>}
                      </p>
                      <p className="mt-0.5 text-caption text-ink-muted">{item.acao}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className={`rounded-pa-full px-2.5 py-0.5 text-caption font-medium ${classeSelo(item.diasRestantes)}`}>
                        {descricaoPrazo(item.diasRestantes)}
                      </span>
                      <span className="text-caption text-ink-muted">
                        {new Date(item.data).toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
