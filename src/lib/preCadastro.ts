import crypto from "node:crypto";
import { z } from "zod";
import { funcionarioSchema } from "@/lib/schemas/funcionario";

/** Quantos dias o link de pré-cadastro vale. */
export const DIAS_VALIDADE_PRE_CADASTRO = 7;

/** Token aleatório do link (vai só na URL) e o hash que fica no banco. */
export function gerarTokenPreCadastro(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * O que o próprio funcionário preenche: dados pessoais, endereço, contato,
 * documentos e dependentes. Cargo, salário e admissão são da empresa.
 */
export const preCadastroSchema = funcionarioSchema.pick({
  rg: true,
  dataNascimento: true,
  estadoCivil: true,
  nacionalidade: true,
  cep: true,
  logradouro: true,
  numero: true,
  complemento: true,
  bairro: true,
  cidade: true,
  uf: true,
  telefone: true,
  email: true,
  ctpsNumero: true,
  ctpsSerie: true,
  pisNis: true,
  dependentes: true,
});

export type DadosPreCadastro = z.infer<typeof preCadastroSchema>;

/** Rótulos para mostrar ao DP o que o funcionário enviou. */
export const ROTULOS_PRE_CADASTRO: Record<Exclude<keyof DadosPreCadastro, "dependentes">, string> = {
  rg: "RG",
  dataNascimento: "Data de nascimento",
  estadoCivil: "Estado civil",
  nacionalidade: "Nacionalidade",
  cep: "CEP",
  logradouro: "Logradouro",
  numero: "Número",
  complemento: "Complemento",
  bairro: "Bairro",
  cidade: "Cidade",
  uf: "UF",
  telefone: "Telefone",
  email: "E-mail",
  ctpsNumero: "CTPS — número",
  ctpsSerie: "CTPS — série",
  pisNis: "PIS/NIS",
};

/**
 * Dados do pré-cadastro → update do Funcionario. Só campos preenchidos: o que
 * o funcionário deixou em branco não apaga o que a empresa já tinha.
 */
export function preCadastroParaFuncionario(d: DadosPreCadastro) {
  const data: Record<string, unknown> = {};
  for (const campo of Object.keys(ROTULOS_PRE_CADASTRO) as (keyof typeof ROTULOS_PRE_CADASTRO)[]) {
    const valor = d[campo];
    if (typeof valor !== "string" || valor.trim() === "") continue;
    data[campo] = campo === "dataNascimento" ? new Date(valor) : campo === "uf" ? valor.trim().toUpperCase() : valor.trim();
  }
  const dependentes = (d.dependentes ?? []).filter((dep) => dep.nome.trim() !== "");
  if (dependentes.length > 0) data.dependentes = dependentes;
  return data;
}
