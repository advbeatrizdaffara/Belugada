import type { Funcionario } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** CNPJ de contratação e local de trabalho na ficha; nada aparece quando é o padrão. */
export async function LotacaoFuncionario({ funcionario }: { funcionario: Funcionario }) {
  const unidades = await prisma.unidadeEmpresa.findMany({
    where: { empresaId: funcionario.empresaId },
    select: { id: true, apelido: true },
  });
  const outroLocal = [funcionario.localTrabalhoCidade, funcionario.localTrabalhoUf].filter(Boolean).join("/");
  const itens = [
    unidades.length > 0 && `CNPJ: ${unidades.find((u) => u.id === funcionario.unidadeId)?.apelido ?? "Principal"}`,
    outroLocal && `Local de trabalho: ${funcionario.localTrabalhoLogradouro}, ${outroLocal}`,
  ].filter(Boolean);
  return itens.length ? <p className="text-body-sm text-ink-muted">{itens.join(" · ")}</p> : null;
}
