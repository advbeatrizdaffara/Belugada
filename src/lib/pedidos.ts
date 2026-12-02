import type { StatusPedido } from "@prisma/client";

// Sem import de valor do Prisma: também roda no navegador.
export const STATUS_PEDIDO: StatusPedido[] = ["ABERTO", "EM_ANDAMENTO", "CONCLUIDO", "CANCELADO"];

export const ROTULOS_STATUS_PEDIDO: Record<StatusPedido, string> = {
  ABERTO: "Aberto",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDO: "Concluído",
  CANCELADO: "Cancelado",
};

export const CLASSES_STATUS_PEDIDO: Record<StatusPedido, string> = {
  ABERTO: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  EM_ANDAMENTO: "bg-salvia-50 text-salvia-700 dark:bg-salvia-900 dark:text-salvia-200",
  CONCLUIDO: "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300",
  CANCELADO: "bg-pedra-100 text-pedra-600 dark:bg-pedra-700 dark:text-pedra-300",
};

export function ehStatusPedido(valor: unknown): valor is StatusPedido {
  return STATUS_PEDIDO.includes(valor as StatusPedido);
}

export const LIMITES_PEDIDO = { titulo: 120, descricao: 3000, resposta: 1000 };
