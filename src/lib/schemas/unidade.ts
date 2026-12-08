import { z } from "zod";
import { cnpjSchema, cepOpcionalSchema, cpfOpcionalSchema } from "./comuns";

const textoOpcional = z.string().trim().max(200, "Use até 200 caracteres.").optional().default("");
const obrigatorio = (mensagem: string) => z.string().trim().min(1, mensagem).max(200, "Use até 200 caracteres.");

/** Outro CNPJ da empresa (filial ou segundo CNPJ). */
export const unidadeSchema = z.object({
  apelido: obrigatorio("Dê um nome para identificar este CNPJ."),
  cnpj: cnpjSchema,
  razaoSocial: obrigatorio("Razão social é obrigatória."),
  nomeFantasia: textoOpcional,
  cep: cepOpcionalSchema,
  logradouro: obrigatorio("Informe o logradouro."),
  numero: textoOpcional,
  complemento: textoOpcional,
  bairro: textoOpcional,
  cidade: obrigatorio("Informe a cidade."),
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => /^[A-Z]{2}$/.test(v), "UF com 2 letras."),
  representanteLegalNome: textoOpcional,
  representanteLegalCargo: textoOpcional,
  representanteLegalCpf: cpfOpcionalSchema.optional().default(""),
});

export type DadosUnidade = z.infer<typeof unidadeSchema>;
