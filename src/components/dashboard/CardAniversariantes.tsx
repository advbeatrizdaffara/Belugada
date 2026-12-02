import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import type { Aniversario } from "@/lib/aniversarios";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function quando(dias: number): string {
  if (dias === 0) return "Hoje";
  if (dias === 1) return "Amanhã";
  return `Em ${dias} dias`;
}

/** Aniversários de vida e de tempo de casa dos próximos dias, no painel da empresa. */
export function CardAniversariantes({
  itens,
  janelaDias,
  hrefFuncionario,
}: {
  itens: Aniversario[];
  janelaDias: number;
  hrefFuncionario: (id: string) => string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Aniversariantes</CardTitle>
        <CardDescription>
          {itens.length === 0
            ? `Nenhum aniversário ou tempo de casa nos próximos ${janelaDias} dias.`
            : `Próximos ${janelaDias} dias: aniversários e tempo de casa.`}
        </CardDescription>
      </CardHeader>
      {itens.length > 0 && (
        <CardContent>
          <ul className="divide-y divide-border border-t border-border">
            {itens.map((a) => (
              <li key={`${a.funcionarioId}-${a.tipo}`} className="flex items-center gap-4 py-3">
                <span
                  aria-hidden="true"
                  className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center leading-none ${
                    a.tipo === "vida"
                      ? "bg-areia-100 text-areia-700 dark:bg-areia-900 dark:text-areia-200"
                      : "bg-salvia-100 text-salvia-700 dark:bg-salvia-900 dark:text-salvia-200"
                  }`}
                >
                  <span className="text-body font-extrabold">{a.data.getUTCDate()}</span>
                  <span className="text-caption">{MESES[a.data.getUTCMonth()]}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={hrefFuncionario(a.funcionarioId)}
                    className="block truncate text-body-sm font-semibold text-ink hover:text-salvia-600 dark:hover:text-salvia-300"
                  >
                    {a.nome}
                  </Link>
                  <p className="text-caption text-ink-muted">
                    {a.tipo === "vida"
                      ? `Aniversário · faz ${a.anos} anos`
                      : `${a.anos} ${a.anos === 1 ? "ano" : "anos"} de empresa`}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-caption font-semibold ${
                    a.diasRestantes === 0 ? "text-salvia-600 dark:text-salvia-300" : "text-ink-muted"
                  }`}
                >
                  {quando(a.diasRestantes)}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  );
}
