import type { Empresa } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatarCnpj } from "@/lib/formatadores";
import { empresaDaUnidade, type OpcaoCnpj } from "@/lib/unidades";

export function listarUnidades(empresaId: string) {
  return prisma.unidadeEmpresa.findMany({ where: { empresaId }, orderBy: { apelido: "asc" } });
}

/** Principal + demais CNPJs, para os seletores. Vazio = empresa de um CNPJ só (sem seletor). */
export async function opcoesCnpj(empresaId: string): Promise<OpcaoCnpj[]> {
  const [empresa, unidades] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: empresaId }, select: { cnpj: true } }),
    listarUnidades(empresaId),
  ]);
  if (!empresa || unidades.length === 0) return [];
  return [
    { id: "", apelido: "Principal", cnpj: formatarCnpj(empresa.cnpj) },
    ...unidades.map((u) => ({ id: u.id, apelido: u.apelido, cnpj: formatarCnpj(u.cnpj) })),
  ];
}

/**
 * A empresa com os dados do CNPJ pedido. null = o CNPJ não é desta empresa;
 * sem unidadeId = a própria empresa (principal).
 */
export async function empresaComCnpj(empresa: Empresa, unidadeId: string | null | undefined): Promise<Empresa | null> {
  if (!unidadeId) return empresa;
  const unidade = await prisma.unidadeEmpresa.findFirst({ where: { id: unidadeId, empresaId: empresa.id } });
  return unidade ? empresaDaUnidade(empresa, unidade) : null;
}
