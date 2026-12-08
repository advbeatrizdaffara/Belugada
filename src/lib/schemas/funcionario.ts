import { z } from "zod";
import { cpfSchema, telefoneOpcionalSchema, cepOpcionalSchema, emailOpcionalSchema } from "./comuns";

const textoOpcional = z.string().optional().default("");

const NOME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ\s]+$/;
const RG_REGEX = /^[A-Za-z0-9.\-\s]+$/;

const rgSchema = z
  .string()
  .refine((v) => v === "" || RG_REGEX.test(v), { message: "RG deve conter apenas letras e números." });

const dataNascimentoSchema = z
  .string()
  .refine((v) => v === "" || !isNaN(Date.parse(v)), { message: "Data de nascimento inválida." })
  .refine((v) => v === "" || new Date(v) <= new Date(), {
    message: "Data de nascimento não pode ser uma data futura.",
  });

/** Data opcional ("" = sem data). Sem isto, um texto qualquer virava Date inválida e derrubava o salvamento no banco. */
function dataOpcionalSchema(mensagem: string) {
  return z
    .string()
    .optional()
    .default("")
    .refine((v) => v === "" || !isNaN(Date.parse(v)), { message: mensagem });
}

const dependenteSchema = z.object({
  nome: z.string().optional().default(""),
  parentesco: z.string().optional().default(""),
  dataNascimento: z.string().optional().default(""),
});

// Usado no cadastro/edição de funcionário (FuncionarioForm) — cobre as 5 etapas do formulário
export const funcionarioSchema = z.object({
  nomeCompleto: z
    .string()
    .trim()
    .min(3, "Nome completo deve ter ao menos 3 caracteres.")
    .refine((v) => NOME_REGEX.test(v), {
      message: "Nome completo deve conter apenas letras e espaços.",
    }),
  cpf: cpfSchema,
  rg: rgSchema,
  dataNascimento: dataNascimentoSchema,
  estadoCivil: textoOpcional,
  nacionalidade: textoOpcional,
  logradouro: textoOpcional,
  numero: textoOpcional,
  complemento: textoOpcional,
  bairro: textoOpcional,
  cidade: textoOpcional,
  uf: textoOpcional,
  cep: cepOpcionalSchema,
  telefone: telefoneOpcionalSchema,
  email: emailOpcionalSchema,
  cargo: textoOpcional,
  departamento: textoOpcional,
  ctpsNumero: textoOpcional,
  ctpsSerie: textoOpcional,
  pisNis: textoOpcional,
  matriculaInterna: textoOpcional,
  dataAdmissao: dataOpcionalSchema("Data de admissão inválida."),
  dataTerminoContrato: dataOpcionalSchema("Data de término do contrato inválida."),
  tipoContrato: z.string().optional().default("CLT"),
  salarioBase: z
    .string()
    .optional()
    .default("")
    .refine((v) => v === "" || Number.isFinite(parseFloat(v)), { message: "Salário inválido." }),
  dependentes: z.array(dependenteSchema).optional().default([]),
  // "" = CNPJ principal
  unidadeId: textoOpcional,
  // Local de trabalho: tudo em branco = o endereço do CNPJ (ver erroLocalTrabalho)
  localTrabalhoLogradouro: textoOpcional,
  localTrabalhoNumero: textoOpcional,
  localTrabalhoComplemento: textoOpcional,
  localTrabalhoBairro: textoOpcional,
  localTrabalhoCidade: textoOpcional,
  localTrabalhoUf: textoOpcional,
  localTrabalhoCep: cepOpcionalSchema.optional().default(""),
});

// Etapa 1 (dados pessoais) — validada antes de avançar para a Etapa 2
export const funcionarioEtapa1Schema = funcionarioSchema.pick({
  nomeCompleto: true,
  cpf: true,
  rg: true,
  dataNascimento: true,
});

// Etapa 2 (endereço/contato) — validada antes de avançar para a Etapa 3
export const funcionarioEtapa2Schema = funcionarioSchema.pick({
  cep: true,
  telefone: true,
  email: true,
});

export type FuncionarioInput = z.infer<typeof funcionarioSchema>;

const CAMPOS_LOCAL = [
  "localTrabalhoLogradouro",
  "localTrabalhoNumero",
  "localTrabalhoComplemento",
  "localTrabalhoBairro",
  "localTrabalhoCidade",
  "localTrabalhoUf",
  "localTrabalhoCep",
] as const;

/** Outro local de trabalho pela metade deixaria o documento sem endereço ou sem praça. */
export function erroLocalTrabalho(d: Pick<FuncionarioInput, (typeof CAMPOS_LOCAL)[number]>): string | null {
  if (CAMPOS_LOCAL.every((c) => !d[c].trim())) return null;
  if (!d.localTrabalhoLogradouro.trim() || !d.localTrabalhoCidade.trim() || !/^[A-Za-z]{2}$/.test(d.localTrabalhoUf.trim())) {
    return "Local de trabalho: informe ao menos logradouro, cidade e UF (2 letras).";
  }
  return null;
}

/** Colunas de CNPJ e local de trabalho do funcionário ("" vira null). */
export function lotacaoParaBanco(d: FuncionarioInput) {
  const n = (v: string) => v.trim() || null;
  return {
    unidadeId: n(d.unidadeId),
    localTrabalhoLogradouro: n(d.localTrabalhoLogradouro),
    localTrabalhoNumero: n(d.localTrabalhoNumero),
    localTrabalhoComplemento: n(d.localTrabalhoComplemento),
    localTrabalhoBairro: n(d.localTrabalhoBairro),
    localTrabalhoCidade: n(d.localTrabalhoCidade),
    localTrabalhoUf: n(d.localTrabalhoUf)?.toUpperCase() ?? null,
    localTrabalhoCep: n(d.localTrabalhoCep),
  };
}
