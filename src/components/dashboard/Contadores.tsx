/** Faixa de números do Dashboard; cada um leva ao bloco ou à tela correspondente. */
export interface Contador {
  valor: number;
  nome: string;
  detalhe: string;
  href: string;
}

export function Contadores({ itens }: { itens: Contador[] }) {
  return (
    <ul className="flex flex-wrap gap-5">
      {itens.map((c) => (
        <li key={c.nome} className="flex-[1_1_10rem]">
          <a href={c.href} className="group block border-t-[3px] border-ink pt-2.5">
            <span className="block text-4xl font-extrabold leading-none tracking-tight text-ink">{c.valor}</span>
            <span className="mt-1 block text-body-sm font-semibold text-ink group-hover:underline">{c.nome}</span>
            <span className="block text-caption text-ink-muted">{c.detalhe}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
