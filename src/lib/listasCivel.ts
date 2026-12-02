import { prisma } from "@/lib/prisma";
import { dataIsoParaUtc, formatarCnpj, formatarCpf, formatarDataCurta, formatarMoeda, hojeEmBrasilia } from "@/lib/formatadores";
import { diasAte, prazosDoContrato, ROTULOS_PRAZO } from "@/lib/prazos";
import { cicloAtual, ROTULOS_TIPO_PARTE, SUFIXO_PERIODICIDADE } from "@/lib/contratos";
import type { LinhaContrato } from "@/components/contratos/TabelaContratos";
import type { LinhaParte } from "@/components/contratos/TabelaPartes";
import type { ParteOpcao } from "@/components/contratos/NovoContrato";

const PRAZO_CURTO: Record<string, string> = {
  CONTRATO_AVISO: "Avisar até",
  CONTRATO_FIM: "Fim em",
  CONTRATO_REAJUSTE: "Reajuste em",
};

/** Linhas da lista de contratos (empresa e admin). empresaId undefined = todas as empresas. */
export async function linhasContratos(filtro: { empresaId?: string; parteId?: string }): Promise<LinhaContrato[]> {
  const hoje = dataIsoParaUtc(hojeEmBrasilia())!;
  const contratos = await prisma.contratoCivel.findMany({
    where: { ...(filtro.empresaId ? { empresaId: filtro.empresaId } : {}), ...(filtro.parteId ? { parteId: filtro.parteId } : {}) },
    orderBy: [{ situacao: "asc" }, { createdAt: "desc" }],
    include: {
      parte: { select: { nome: true, tipo: true } },
      empresa: { select: { razaoSocial: true, nomeFantasia: true, funcGestaoCivel: true } },
      _count: { select: { documentos: true } },
    },
  });

  return contratos.map((c) => {
    const ciclo = cicloAtual(c, hoje);
    const proximo = c.empresa.funcGestaoCivel
      ? prazosDoContrato(c, hoje)
          .map((p) => ({ ...p, dias: diasAte(p.data, hoje) }))
          .filter((p) => p.dias >= -30)
          .sort((a, b) => a.dias - b.dias)[0]
      : undefined;
    const vigencia = !c.inicioVigencia
      ? "Sem data"
      : ciclo
        ? `${formatarDataCurta(ciclo.inicio)} a ${formatarDataCurta(ciclo.fim)}`
        : `Desde ${formatarDataCurta(c.inicioVigencia)} · indeterminado`;
    return {
      id: c.id,
      empresaId: c.empresaId,
      empresaNome: c.empresa.nomeFantasia || c.empresa.razaoSocial,
      objeto: c.objeto,
      origem: c.origem === "CADASTRADO" ? "Cadastrado já assinado" : `${c._count.documentos} minuta(s)`,
      parteNome: c.parte.nome,
      parteTipo: ROTULOS_TIPO_PARTE[c.parte.tipo],
      valor: c.valor === null ? "" : `${formatarMoeda(c.valor)}${c.periodicidade ? SUFIXO_PERIODICIDADE[c.periodicidade] : ""}`,
      vigencia,
      renova: c.renovacaoAutomatica,
      situacao: c.situacao,
      proximoPrazo: proximo
        ? {
            rotulo: `${PRAZO_CURTO[proximo.tipo] ?? ROTULOS_PRAZO[proximo.tipo]} ${formatarDataCurta(proximo.data)}`,
            dias: proximo.dias,
          }
        : null,
    };
  });
}

/** Linhas da lista de clientes e prestadores. */
export async function linhasPartes(filtro: { empresaId?: string }): Promise<LinhaParte[]> {
  const partes = await prisma.parteContrato.findMany({
    where: filtro.empresaId ? { empresaId: filtro.empresaId } : {},
    orderBy: { nome: "asc" },
    include: {
      contratos: { select: { situacao: true } },
      empresa: { select: { razaoSocial: true, nomeFantasia: true } },
    },
  });
  return partes.map((p) => {
    const vigentes = p.contratos.filter((c) => c.situacao === "VIGENTE").length;
    const rascunhos = p.contratos.filter((c) => c.situacao === "RASCUNHO").length;
    const resumo = [vigentes && `${vigentes} vigente(s)`, rascunhos && `${rascunhos} rascunho(s)`].filter(Boolean).join(" · ");
    return {
      id: p.id,
      empresaId: p.empresaId,
      empresaNome: p.empresa.nomeFantasia || p.empresa.razaoSocial,
      nome: p.nome,
      tipo: p.tipo,
      pessoa: p.pessoa === "JURIDICA" ? "Pessoa jurídica" : "Pessoa física",
      documento: p.pessoa === "JURIDICA" ? formatarCnpj(p.documento) : formatarCpf(p.documento),
      contratos: resumo || (p.contratos.length > 0 ? `${p.contratos.length} encerrado(s)` : "Nenhum"),
    };
  });
}

export async function opcoesPartes(empresaId: string): Promise<ParteOpcao[]> {
  return prisma.parteContrato.findMany({
    where: { empresaId },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, documento: true, pessoa: true, tipo: true },
  });
}
