import { z } from "zod";
import { validarCNPJ, validarCPF } from "@/lib/validacao";
import { cepOpcionalSchema, cpfOpcionalSchema, emailOpcionalSchema, telefoneOpcionalSchema } from "./comuns";
import { LIMITES_CONTRATO } from "@/lib/contratos";
import { dataIsoParaUtc } from "@/lib/formatadores";

const textoOpcional = (max = LIMITES_CONTRATO.texto) =>
  z
    .string()
    .trim()
    .max(max, `Use até ${max} caracteres.`)
    .optional()
    .default("");

/** Parte do contrato: cliente, prestador, fornecedor ou outro; PF ou PJ. */
export const parteSchema = z
  .object({
    tipo: z.enum(["CLIENTE", "PRESTADOR", "FORNECEDOR", "OUTRO"], { message: "Escolha o tipo." }),
    pessoa: z.enum(["FISICA", "JURIDICA"], { message: "Escolha pessoa física ou jurídica." }),
    nome: z.string().trim().min(2, "Informe o nome.").max(LIMITES_CONTRATO.texto, `Use até ${LIMITES_CONTRATO.texto} caracteres.`),
    documento: z.string().transform((v) => v.replace(/\D/g, "")),
    nomeFantasia: textoOpcional(),
    nacionalidade: textoOpcional(60),
    estadoCivil: textoOpcional(60),
    profissao: textoOpcional(100),
    rg: textoOpcional(30),
    representanteNome: textoOpcional(),
    representanteCpf: cpfOpcionalSchema.optional().default(""),
    representanteCargo: textoOpcional(100),
    logradouro: textoOpcional(),
    numero: textoOpcional(20),
    complemento: textoOpcional(100),
    bairro: textoOpcional(100),
    cidade: textoOpcional(100),
    uf: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => v === "" || /^[A-Z]{2}$/.test(v), "UF com 2 letras.")
      .optional()
      .default(""),
    cep: cepOpcionalSchema.optional().default(""),
    email: emailOpcionalSchema.optional().default(""),
    telefone: telefoneOpcionalSchema.optional().default(""),
    observacoes: textoOpcional(LIMITES_CONTRATO.observacoes),
  })
  .superRefine((p, ctx) => {
    if (p.pessoa === "FISICA" && !(p.documento.length === 11 && validarCPF(p.documento))) {
      ctx.addIssue({ code: "custom", path: ["documento"], message: "CPF inválido." });
    }
    if (p.pessoa === "JURIDICA" && !(p.documento.length === 14 && validarCNPJ(p.documento))) {
      ctx.addIssue({ code: "custom", path: ["documento"], message: "CNPJ inválido." });
    }
  });

export type DadosParte = z.infer<typeof parteSchema>;

/** Converte "" em null para gravar no banco. */
export function parteParaBanco(d: DadosParte) {
  const n = (v: string) => (v ? v : null);
  return {
    tipo: d.tipo,
    pessoa: d.pessoa,
    nome: d.nome,
    documento: d.documento,
    nomeFantasia: n(d.nomeFantasia),
    nacionalidade: n(d.nacionalidade),
    estadoCivil: n(d.estadoCivil),
    profissao: n(d.profissao),
    rg: n(d.rg),
    representanteNome: n(d.representanteNome),
    representanteCpf: n(d.representanteCpf),
    representanteCargo: n(d.representanteCargo),
    logradouro: n(d.logradouro),
    numero: n(d.numero),
    complemento: n(d.complemento),
    bairro: n(d.bairro),
    cidade: n(d.cidade),
    uf: n(d.uf),
    cep: n(d.cep),
    email: n(d.email),
    telefone: n(d.telefone),
    observacoes: n(d.observacoes),
  };
}

const dataOpcional = z
  .string()
  .optional()
  .default("")
  .refine((v) => v === "" || !!dataIsoParaUtc(v), "Data inválida.");

/** Condições do contrato (as mesmas na geração, no cadastro de contrato já assinado e na edição). */
export const condicoesContratoSchema = z
  .object({
    objeto: z
      .string()
      .trim()
      .min(3, "Descreva o objeto do contrato.")
      .max(LIMITES_CONTRATO.objeto, `Use até ${LIMITES_CONTRATO.objeto} caracteres.`),
    valor: z
      .union([z.number(), z.string()])
      .optional()
      .transform((v) => (v === undefined || v === "" ? null : Number(String(v).replace(",", "."))))
      .refine((v) => v === null || (Number.isFinite(v) && v >= 0), "Valor inválido."),
    periodicidade: z
      .enum(["MENSAL", "UNICO", "ANUAL", "POR_ENTREGA", "POR_HORA", ""])
      .optional()
      .default(""),
    formaPagamento: textoOpcional(),
    inicioVigencia: dataOpcional,
    fimVigencia: dataOpcional,
    renovacaoAutomatica: z.boolean().optional().default(false),
    avisoPrevioDias: z
      .union([z.number(), z.string()])
      .optional()
      .transform((v) => (v === undefined || v === "" ? null : Number(v)))
      .refine(
        (v) => v === null || (Number.isInteger(v) && v >= 0 && v <= LIMITES_CONTRATO.avisoPrevioMax),
        `Aviso prévio entre 0 e ${LIMITES_CONTRATO.avisoPrevioMax} dias.`
      ),
    indiceReajuste: textoOpcional(30),
    multaRescisao: textoOpcional(),
    responsavel: textoOpcional(100),
    observacoes: textoOpcional(LIMITES_CONTRATO.observacoes),
  })
  .superRefine((c, ctx) => {
    if (c.fimVigencia && !c.inicioVigencia) {
      ctx.addIssue({ code: "custom", path: ["inicioVigencia"], message: "Informe o início da vigência." });
    }
    if (c.inicioVigencia && c.fimVigencia && c.fimVigencia < c.inicioVigencia) {
      ctx.addIssue({ code: "custom", path: ["fimVigencia"], message: "O fim precisa ser depois do início." });
    }
    if (c.renovacaoAutomatica && !c.fimVigencia) {
      ctx.addIssue({ code: "custom", path: ["renovacaoAutomatica"], message: "Só renova sozinho contrato com data de fim." });
    }
  });

export type CondicoesContrato = z.infer<typeof condicoesContratoSchema>;

export function condicoesParaBanco(c: CondicoesContrato) {
  const n = (v: string) => (v ? v : null);
  return {
    objeto: c.objeto,
    valor: c.valor,
    periodicidade: c.periodicidade || null,
    formaPagamento: n(c.formaPagamento),
    inicioVigencia: dataIsoParaUtc(c.inicioVigencia),
    fimVigencia: dataIsoParaUtc(c.fimVigencia),
    renovacaoAutomatica: !!c.fimVigencia && c.renovacaoAutomatica,
    avisoPrevioDias: c.renovacaoAutomatica && c.fimVigencia ? c.avisoPrevioDias : null,
    indiceReajuste: n(c.indiceReajuste),
    multaRescisao: n(c.multaRescisao),
    responsavel: n(c.responsavel),
    observacoes: n(c.observacoes),
  };
}
