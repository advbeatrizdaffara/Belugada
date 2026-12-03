import type { ItemVencendo } from "@/lib/vencendo";
import { descricaoPrazo } from "@/lib/vencimentos";
import { formatarDataCurta } from "@/lib/formatadores";

/** Prazo já pronto para o bloco do Dashboard (o link depende do painel). */
export interface LinhaPrazo {
  chave: string;
  titulo: string;
  quem: string;
  empresa: string;
  natureza: "TRABALHISTA" | "CIVEL";
  diasRestantes: number;
  quando: string;
  data: string;
  href: string;
}

export function linhasDePrazo(itens: ItemVencendo[], hrefItem: (i: ItemVencendo) => string): LinhaPrazo[] {
  return [...itens]
    .sort((a, b) => a.diasRestantes - b.diasRestantes)
    .map((i) => ({
      chave: i.chave,
      titulo: i.titulo,
      quem: i.funcionarioNome ?? i.parteNome ?? "Todos sem acordo próprio",
      empresa: i.empresaNome,
      natureza: i.natureza,
      diasRestantes: i.diasRestantes,
      quando: descricaoPrazo(i.diasRestantes),
      data: formatarDataCurta(new Date(i.data)),
      href: hrefItem(i),
    }));
}

/** "1 vencido · 2 nos próximos 7 dias" */
export function resumoDePrazos(itens: ItemVencendo[]): string {
  const vencidos = itens.filter((i) => i.diasRestantes < 0).length;
  const semana = itens.filter((i) => i.diasRestantes >= 0 && i.diasRestantes <= 7).length;
  return `${vencidos} ${vencidos === 1 ? "vencido" : "vencidos"} · ${semana} nos próximos 7 dias`;
}
