import Link from "next/link";

const OPCOES = [
  {
    href: "/empresa/funcionarios/importar",
    nome: "Importar planilha",
    descricao: "Cadastrar automaticamente: envie uma planilha e o sistema cadastra os funcionários.",
    acao: "Escolher a planilha",
  },
  {
    href: "/empresa/funcionarios/novo/manual",
    nome: "Cadastrar manualmente",
    descricao: "Cadastrar o funcionário manualmente, no próprio sistema.",
    acao: "Preencher os dados",
  },
];

export default function NovoFuncionarioPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Novo funcionário</h1>
        <p className="mt-1 text-body-sm text-ink-muted">Como você quer cadastrar?</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {OPCOES.map((o) => (
          <li key={o.href} className="flex">
            <Link
              href={o.href}
              className="flex min-h-44 w-full flex-col gap-2 border-2 border-border bg-surface p-6 transition-colors hover:border-primary hover:bg-salvia-50 dark:hover:bg-salvia-900"
            >
              <span className="text-h3 text-ink">{o.nome}</span>
              <span className="text-body-sm text-ink-muted">{o.descricao}</span>
              <span className="mt-auto pt-2 text-body-sm font-semibold text-ink">
                {o.acao} <span aria-hidden="true">→</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
