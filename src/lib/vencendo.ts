import { prisma } from "@/lib/prisma";
import { lerDiasAlertaPadrao } from "@/lib/configuracaoGlobal";
import { dataIsoParaUtc, hojeEmBrasilia } from "@/lib/formatadores";
import {
  ACAO_PRAZO,
  MARCOS_PRAZO,
  ROTULOS_PRAZO,
  diasAte,
  prazoBancoEmpresa,
  prazosDoContrato,
  prazosDoFuncionario,
  type TipoPrazo,
} from "@/lib/prazos";

export type TipoItemVencendo = TipoPrazo | "DOCUMENTO";

export interface ItemVencendo {
  /** Estável por prazo + data: serve de key na lista e de chave do alerta. */
  chave: string;
  tipo: TipoItemVencendo;
  titulo: string;
  acao: string;
  /** TRABALHISTA = funcionários; CIVEL = contratos com clientes e prestadores. */
  natureza: "TRABALHISTA" | "CIVEL";
  /** null = prazo da empresa toda (banco de horas geral) ou de contrato. */
  funcionarioId: string | null;
  funcionarioNome: string | null;
  /** Só nos prazos de contrato */
  contratoId?: string;
  parteNome?: string;
  empresaId: string;
  empresaNome: string;
  /** ISO, pra atravessar a fronteira servidor → cliente. */
  data: string;
  diasRestantes: number;
  marcos: number[];
  documentoId?: string;
}

/**
 * Tudo que tem prazo. Trabalhista (empresas com essa funcionalidade): de
 * funcionários ativos, documentos com vencimento (só a geração mais recente de
 * cada documento por pessoa — regerar substitui a anterior), experiência,
 * banco de horas individual e geral, retorno de afastamento. Cível (empresas
 * com a gestão de contratos): fim da vigência, aviso de não renovação e
 * reajuste dos contratos vigentes.
 */
export async function coletarVencimentos(filtro: { empresaId?: string } = {}): Promise<ItemVencendo[]> {
  // "hoje" no calendário de Brasília: depois das 21h o dia UTC já virou
  const hoje = dataIsoParaUtc(hojeEmBrasilia())!;
  const ondeEmpresa = filtro.empresaId ? { id: filtro.empresaId } : {};
  const ondeFuncionario = {
    dataDesligamento: null,
    empresa: { funcTrabalhista: true, tipoAtendimento: { not: "MODELOS" as const } },
    ...(filtro.empresaId ? { empresaId: filtro.empresaId } : {}),
  };

  const [empresas, funcionarios, documentos, ultimas, diasAlertaPadrao, contratos] = await Promise.all([
    prisma.empresa.findMany({
      where: ondeEmpresa,
      select: {
        id: true,
        razaoSocial: true,
        nomeFantasia: true,
        experienciaDias1: true,
        experienciaDias2: true,
        bancoHorasFim: true,
        funcTrabalhista: true,
        tipoAtendimento: true,
      },
    }),
    prisma.funcionario.findMany({
      where: ondeFuncionario,
      select: {
        id: true,
        empresaId: true,
        nomeCompleto: true,
        dataAdmissao: true,
        dataDesligamento: true,
        experienciaDias1: true,
        experienciaDias2: true,
        experienciaEncerrada: true,
        bancoHorasFim: true,
        afastadoDesde: true,
        retornoPrevisto: true,
      },
    }),
    prisma.documentoGerado.findMany({
      where: { dataVencimento: { not: null }, funcionario: ondeFuncionario },
      select: {
        id: true,
        funcionarioId: true,
        templateId: true,
        dataGeracao: true,
        dataVencimento: true,
        template: { select: { nome: true, diasAlertaVencimento: true } },
      },
    }),
    prisma.documentoGerado.groupBy({
      by: ["funcionarioId", "templateId"],
      where: { funcionario: ondeFuncionario },
      _max: { dataGeracao: true },
    }),
    lerDiasAlertaPadrao(),
    prisma.contratoCivel.findMany({
      where: { situacao: "VIGENTE", empresa: { funcGestaoCivel: true, tipoAtendimento: { not: "MODELOS" } }, ...(filtro.empresaId ? { empresaId: filtro.empresaId } : {}) },
      select: {
        id: true,
        empresaId: true,
        objeto: true,
        situacao: true,
        inicioVigencia: true,
        fimVigencia: true,
        renovacaoAutomatica: true,
        avisoPrevioDias: true,
        indiceReajuste: true,
        parte: { select: { nome: true } },
      },
    }),
  ]);

  const empresaPorId = new Map(empresas.map((e) => [e.id, e]));
  const nomeEmpresa = (id: string) => {
    const e = empresaPorId.get(id);
    return e ? e.nomeFantasia || e.razaoSocial : "";
  };
  const porFuncionario = new Map(funcionarios.map((f) => [f.id, f]));
  const ultimaGeracao = new Map(
    ultimas.map((u) => [`${u.funcionarioId}:${u.templateId}`, u._max.dataGeracao?.getTime() ?? 0])
  );
  const itens: ItemVencendo[] = [];

  function prazoParaItem(
    p: { tipo: TipoPrazo; data: Date; chave: string },
    empresaId: string,
    funcionario: { id: string; nomeCompleto: string } | null
  ): ItemVencendo {
    return {
      chave: p.chave,
      tipo: p.tipo,
      natureza: "TRABALHISTA",
      titulo: ROTULOS_PRAZO[p.tipo],
      acao: ACAO_PRAZO[p.tipo],
      funcionarioId: funcionario?.id ?? null,
      funcionarioNome: funcionario?.nomeCompleto ?? null,
      empresaId,
      empresaNome: nomeEmpresa(empresaId),
      data: p.data.toISOString(),
      diasRestantes: diasAte(p.data, hoje),
      marcos: MARCOS_PRAZO[p.tipo],
    };
  }

  for (const f of funcionarios) {
    const empresa = empresaPorId.get(f.empresaId);
    if (!empresa) continue;
    for (const p of prazosDoFuncionario(f, empresa)) itens.push(prazoParaItem(p, f.empresaId, f));
  }

  // banco de horas geral: só conta se a empresa tem alguém ativo sem acordo próprio
  const cobertasPeloGeral = new Set(funcionarios.filter((f) => !f.bancoHorasFim).map((f) => f.empresaId));
  for (const e of empresas) {
    if (!e.funcTrabalhista || e.tipoAtendimento === "MODELOS") continue;
    const p = prazoBancoEmpresa(e);
    if (p && cobertasPeloGeral.has(e.id)) itens.push(prazoParaItem(p, e.id, null));
  }

  for (const d of documentos) {
    const f = porFuncionario.get(d.funcionarioId);
    if (!f || !d.dataVencimento) continue;
    // substituído por uma geração mais nova do mesmo documento
    if (d.dataGeracao.getTime() < (ultimaGeracao.get(`${d.funcionarioId}:${d.templateId}`) ?? 0)) continue;

    itens.push({
      chave: `DOCUMENTO:${d.id}`,
      tipo: "DOCUMENTO",
      natureza: "TRABALHISTA",
      titulo: d.template.nome,
      acao: "Renovar ou regerar o documento.",
      funcionarioId: f.id,
      funcionarioNome: f.nomeCompleto,
      empresaId: f.empresaId,
      empresaNome: nomeEmpresa(f.empresaId),
      data: d.dataVencimento.toISOString(),
      diasRestantes: diasAte(d.dataVencimento, hoje),
      marcos: d.template.diasAlertaVencimento.length > 0 ? d.template.diasAlertaVencimento : diasAlertaPadrao,
      documentoId: d.id,
    });
  }

  for (const c of contratos) {
    for (const p of prazosDoContrato(c, hoje)) {
      itens.push({
        chave: p.chave,
        tipo: p.tipo,
        natureza: "CIVEL",
        titulo: ROTULOS_PRAZO[p.tipo],
        acao: p.tipo === "CONTRATO_FIM" && c.renovacaoAutomatica ? "Renova sozinho por igual período se ninguém avisar." : ACAO_PRAZO[p.tipo],
        funcionarioId: null,
        funcionarioNome: null,
        contratoId: c.id,
        parteNome: `${c.parte.nome} · ${c.objeto}`,
        empresaId: c.empresaId,
        empresaNome: nomeEmpresa(c.empresaId),
        data: p.data.toISOString(),
        diasRestantes: diasAte(p.data, hoje),
        marcos: MARCOS_PRAZO[p.tipo],
      });
    }
  }

  return itens.sort((a, b) => a.diasRestantes - b.diasRestantes);
}

/** Janela do painel: o que vence até `janelaDias` e o que venceu há pouco (exceto experiência, que já virou prazo indeterminado). */
export async function listarVencendo(filtro: { empresaId?: string; janelaDias?: number } = {}): Promise<ItemVencendo[]> {
  const janela = filtro.janelaDias ?? 45;
  const itens = await coletarVencimentos(filtro);
  return itens.filter((i) => {
    if (i.diasRestantes > janela) return false;
    if (i.tipo === "EXPERIENCIA_1" || i.tipo === "EXPERIENCIA_FIM") return i.diasRestantes >= 0;
    return i.diasRestantes >= -30;
  });
}
