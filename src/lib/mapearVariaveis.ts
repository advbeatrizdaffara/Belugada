import type { Funcionario, Empresa, ParteContrato, ContratoCivel } from "@prisma/client";
import { VARIAVEIS_DISPONIVEIS, CHAVES_LISTA_ESTATICA, VariavelDisponivel } from "./variaveis-disponiveis";
import {
  aplicarFormatador,
  formatarCep,
  formatarCnpj,
  formatarCpf,
  formatarDataCurta,
  formatarMoeda,
  formatarNumeroExtenso,
  padronizarEndereco,
} from "./formatadores";
import { nomeOficialCidade } from "./cidades";
import { descricaoPrazoContrato, PERIODICIDADE_NO_TEXTO } from "./contratos";
import {
  resolverLinhasTrajeto,
  calcularTotalDiarioTrajeto,
  resolverPeriodosFerias,
  type LinhaTrajetoInput,
  type PeriodoFeriasInput,
} from "./listasDocumento";
import { localDeTrabalho } from "./unidades";
import { jornadaVigente, textoJornada } from "./horario";

/** Sem campo de override nesta fase — ver nota em VARIAVEIS_SISTEMA. */
const VIAS_PADRAO = 2;

interface EnderecoBase {
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  cep?: string | null;
}

/** "Rua das Flores, 10, Sala 2, Centro, Maceió/AL, CEP 57051-130" */
function enderecoCompleto(dados: EnderecoBase): string {
  const partes = [
    dados.logradouro,
    dados.numero,
    dados.complemento,
    dados.bairro,
    [dados.cidade, dados.uf].filter(Boolean).join("/"),
    dados.cep ? `CEP ${formatarCep(dados.cep)}` : "",
  ];
  return partes.filter(Boolean).join(", ");
}

const CAMPOS_ENDERECO = [
  "logradouro",
  "complemento",
  "bairro",
  "cidade",
  "localTrabalhoLogradouro",
  "localTrabalhoComplemento",
  "localTrabalhoBairro",
  "localTrabalhoCidade",
];
const CAMPOS_UF = ["uf", "localTrabalhoUf"];
/** Cada campo de cidade e o campo da UF dele. */
const CIDADES = [
  ["cidade", "uf"],
  ["localTrabalhoCidade", "localTrabalhoUf"],
];

/** Cópia do registro com o endereço padronizado só para o documento; o banco não muda. */
function comEnderecoPadronizado<T extends object | null>(registro: T): T {
  if (!registro) return registro;
  const copia: Record<string, unknown> = { ...(registro as Record<string, unknown>) };
  for (const campo of CAMPOS_ENDERECO) {
    const v = copia[campo];
    if (typeof v === "string") copia[campo] = padronizarEndereco(v);
  }
  for (const campo of CAMPOS_UF) {
    const v = copia[campo];
    if (typeof v === "string") copia[campo] = v.toUpperCase();
  }
  for (const [campoCidade, campoUf] of CIDADES) {
    const cidade = copia[campoCidade];
    const uf = copia[campoUf];
    if (typeof cidade === "string" && typeof uf === "string") copia[campoCidade] = nomeOficialCidade(cidade, uf);
  }
  return copia as T;
}

/** De onde saem os valores. Funcionário no trabalhista; parte e contrato no cível. */
interface Fontes {
  empresa: Empresa;
  funcionario: Funcionario | null;
  parte: ParteContrato | null;
  contrato: ContratoCivel | null;
}

/** "FULANO, brasileiro, casado, engenheiro, ..." (PF) ou "EMPRESA LTDA, pessoa jurídica ..." (PJ). */
function qualificacaoParte(p: ParteContrato): string {
  const endereco = enderecoCompleto(p);
  if (p.pessoa === "JURIDICA") {
    const partes = [p.nome, "pessoa jurídica de direito privado", `inscrita no CNPJ sob o nº ${formatarCnpj(p.documento)}`];
    if (endereco) partes.push(`com sede em ${endereco}`);
    if (p.representanteNome) {
      let rep = `neste ato representada por ${p.representanteNome}`;
      if (p.representanteCargo) rep += `, ${p.representanteCargo}`;
      if (p.representanteCpf) rep += `, inscrito(a) no CPF sob o nº ${formatarCpf(p.representanteCpf)}`;
      partes.push(rep);
    }
    return partes.join(", ");
  }
  const partes = [p.nome, p.nacionalidade, p.estadoCivil, p.profissao].filter(Boolean) as string[];
  if (p.rg) partes.push(`portador(a) do RG nº ${p.rg}`);
  partes.push(`inscrito(a) no CPF sob o nº ${formatarCpf(p.documento)}`);
  if (endereco) partes.push(`residente e domiciliado(a) em ${endereco}`);
  return partes.join(", ");
}

function resolverDerivada(key: string, f: Fontes): unknown {
  switch (key) {
    case "empresa_endereco_completo":
      return enderecoCompleto(f.empresa);
    case "funcionario_endereco_completo":
      return f.funcionario ? enderecoCompleto(f.funcionario) : "";
    case "horario_trabalho": {
      const jornada = f.funcionario ? jornadaVigente(f.funcionario.horarios) : null;
      return jornada ? textoJornada(jornada) : "";
    }
    case "local_trabalho":
      return f.funcionario ? enderecoCompleto(localDeTrabalho(f.funcionario, f.empresa)) : "";
    case "local_trabalho_cidade":
      return f.funcionario ? localDeTrabalho(f.funcionario, f.empresa).cidade : "";
    case "local_trabalho_uf":
      return f.funcionario ? localDeTrabalho(f.funcionario, f.empresa).uf : "";
    case "parte_qualificacao":
      return f.parte ? qualificacaoParte(f.parte) : "";
    case "parte_documento":
      return f.parte ? (f.parte.pessoa === "JURIDICA" ? formatarCnpj(f.parte.documento) : formatarCpf(f.parte.documento)) : "";
    case "parte_cpf":
      return f.parte?.pessoa === "FISICA" ? formatarCpf(f.parte.documento) : "";
    case "parte_cnpj":
      return f.parte?.pessoa === "JURIDICA" ? formatarCnpj(f.parte.documento) : "";
    case "parte_endereco_completo":
      return f.parte ? enderecoCompleto(f.parte) : "";
    case "contrato_periodicidade":
      return f.contrato?.periodicidade ? PERIODICIDADE_NO_TEXTO[f.contrato.periodicidade] : "";
    case "contrato_prazo":
      return f.contrato ? descricaoPrazoContrato(f.contrato.inicioVigencia, f.contrato.fimVigencia, formatarNumeroExtenso) : "";
    default:
      return "";
  }
}

function resolverValorBruto(
  variavel: VariavelDisponivel,
  fontes: Fontes,
  dataAssinatura: Date,
  dadosDocumento: Record<string, unknown>
): unknown {
  const { empresa } = fontes;
  if (variavel.escopo === "sistema") {
    switch (variavel.key) {
      // praça: cidade do local de trabalho; sem funcionário, a do CNPJ
      case "cidade_assinatura":
        return (fontes.funcionario ? localDeTrabalho(fontes.funcionario, empresa).cidade : empresa.cidade) ?? "";
      case "data_assinatura":
        return dataAssinatura;
      case "documento_vias_quantidade":
        return VIAS_PADRAO;
      default:
        return "";
    }
  }

  if (variavel.escopo === "documento") {
    return dadosDocumento[variavel.key];
  }

  if (variavel.origem === "derivada") return resolverDerivada(variavel.key, fontes);

  // origem "Modelo.campo": Empresa, Funcionario, Parte ou Contrato
  if (!variavel.origem) return "";
  const [modelo, campo] = variavel.origem.split(".");
  const fonte =
    modelo === "Empresa"
      ? empresa
      : modelo === "Funcionario"
        ? fontes.funcionario
        : modelo === "Parte"
          ? fontes.parte
          : modelo === "Contrato"
            ? fontes.contrato
            : null;
  if (!fonte || !campo) return "";
  return (fonte as unknown as Record<string, unknown>)[campo] ?? "";
}

function formatarValor(variavel: VariavelDisponivel, bruto: unknown): unknown {
  if (bruto === undefined || bruto === null || bruto === "") {
    return variavel.tipo === "booleano" ? false : "";
  }
  if (variavel.formatador) return aplicarFormatador(variavel.formatador, bruto, variavel.genero);
  return bruto;
}

export interface OpcoesMapearVariaveis {
  dataGeracao?: Date;
  /** Data escolhida na geração pra [[data_assinatura]] (meia-noite UTC). Sem ela, vale a dataGeracao. */
  dataAssinatura?: Date;
  /**
   * Valores de escopo "documento" já validados (Zod dinâmico — ver
   * schemas/documentoDinamico.ts), chaveados por VariavelDisponivel.key.
   * Normalmente um subconjunto do catálogo: só as chaves que o template usa.
   */
  dadosDocumento?: Record<string, unknown>;
}

/**
 * Resolve todas as variáveis do catálogo (empresa/funcionário/sistema/documento)
 * pro objeto plano que o docxtemplater consome, aplicando os formatadores.
 * O dado de origem (Prisma ou formulário de emissão) fica sempre cru — quem
 * formata é essa função, nunca quem preenche o formulário ou o banco.
 */
export function mapearVariaveis(
  funcionario: Funcionario,
  empresa: Empresa,
  opcoes: OpcoesMapearVariaveis = {}
): Record<string, unknown> {
  return mapearComFontes({ empresa, funcionario, parte: null, contrato: null }, opcoes);
}

/** Só o que sai da própria empresa, para modelos que o cliente completa à mão. */
export function mapearVariaveisEmpresa(empresa: Empresa): Record<string, unknown> {
  return mapearComFontes({ empresa, funcionario: null, parte: null, contrato: null }, {});
}

/** Variáveis de um contrato cível: empresa + parte + condições do contrato. */
export function mapearVariaveisContrato(
  contrato: ContratoCivel & { parte: ParteContrato },
  empresa: Empresa,
  opcoes: OpcoesMapearVariaveis = {}
): Record<string, unknown> {
  return mapearComFontes({ empresa, funcionario: null, parte: contrato.parte, contrato }, opcoes);
}

/** UF que acompanha cada variável de cidade: nos documentos a cidade sai sempre como "Maceió/AL". */
function ufDaCidade(key: string, f: Fontes): string | null | undefined {
  // praça e local de trabalho seguem o funcionário; sem ele, a praça é a do CNPJ
  const local = f.funcionario ? localDeTrabalho(f.funcionario, f.empresa) : null;
  switch (key) {
    case "empresa_cidade":
      return f.empresa.uf;
    case "funcionario_cidade":
      return f.funcionario?.uf;
    case "parte_cidade":
      return f.parte?.uf;
    case "local_trabalho_cidade":
      return local?.uf;
    case "cidade_assinatura":
      return local ? local.uf : f.empresa.uf;
    default:
      return null;
  }
}

function mapearComFontes(fontes: Fontes, opcoes: OpcoesMapearVariaveis): Record<string, unknown> {
  const dataGeracao = opcoes.dataGeracao ?? new Date();
  const dataAssinatura = opcoes.dataAssinatura ?? dataGeracao;
  const dadosDocumento = opcoes.dadosDocumento ?? {};
  const resultado: Record<string, unknown> = {};
  const padronizadas: Fontes = {
    ...fontes,
    empresa: comEnderecoPadronizado(fontes.empresa),
    funcionario: comEnderecoPadronizado(fontes.funcionario),
    parte: comEnderecoPadronizado(fontes.parte),
  };

  for (const variavel of VARIAVEIS_DISPONIVEIS) {
    if (variavel.tipo === "lista" || CHAVES_LISTA_ESTATICA.includes(variavel.key)) continue;
    if (variavel.calculada) continue; // resolvidas à parte, abaixo

    const bruto = resolverValorBruto(variavel, padronizadas, dataAssinatura, dadosDocumento);
    const uf = ufDaCidade(variavel.key, padronizadas);
    resultado[variavel.key] = formatarValor(variavel, bruto && uf ? `${bruto}/${uf}` : bruto);
  }

  if (Array.isArray(dadosDocumento.trajeto_linhas)) {
    const linhas = resolverLinhasTrajeto(dadosDocumento.trajeto_linhas as LinhaTrajetoInput[]);
    resultado.trajeto_linhas = linhas.map((l) => ({
      linha: l.linha,
      valor_passagem: formatarMoeda(l.valor_passagem),
      quantidade: String(l.quantidade),
      total_dia: formatarMoeda(l.total_dia),
    }));
    resultado.trajeto_total_diario = formatarMoeda(calcularTotalDiarioTrajeto(linhas));
  }

  if (Array.isArray(dadosDocumento.ferias_periodos)) {
    const periodos = resolverPeriodosFerias(dadosDocumento.ferias_periodos as PeriodoFeriasInput[]);
    resultado.ferias_periodos = periodos.map((p) => ({
      data_inicio: formatarDataCurta(p.data_inicio),
      data_fim: formatarDataCurta(p.data_fim),
      dias_corridos: String(p.dias_corridos),
    }));
  }

  const cursoValorEmpresa = dadosDocumento.curso_valor_empresa;
  const permanenciaPrazoMeses = dadosDocumento.permanencia_prazo_meses;
  if (typeof cursoValorEmpresa === "number" && typeof permanenciaPrazoMeses === "number" && permanenciaPrazoMeses > 0) {
    resultado.permanencia_valor_mensal = formatarMoeda(cursoValorEmpresa / permanenciaPrazoMeses);
  }

  return resultado;
}
