/**
 * O que um cadastro de funcionário precisa ter para os documentos saírem
 * completos. Usado para marcar "cadastro incompleto" nas listas e na ficha —
 * quem importa por planilha costuma subir só nome e CPF e completar depois.
 */

export const CAMPOS_ESSENCIAIS = [
  { campo: "rg", rotulo: "RG" },
  { campo: "dataNascimento", rotulo: "Data de nascimento" },
  { campo: "estadoCivil", rotulo: "Estado civil" },
  { campo: "nacionalidade", rotulo: "Nacionalidade" },
  { campo: "cep", rotulo: "CEP" },
  { campo: "logradouro", rotulo: "Logradouro" },
  { campo: "numero", rotulo: "Número" },
  { campo: "bairro", rotulo: "Bairro" },
  { campo: "cidade", rotulo: "Cidade" },
  { campo: "uf", rotulo: "UF" },
  { campo: "cargo", rotulo: "Cargo" },
  { campo: "dataAdmissao", rotulo: "Data de admissão" },
  { campo: "salarioBase", rotulo: "Salário" },
  { campo: "ctpsNumero", rotulo: "CTPS — número" },
  { campo: "ctpsSerie", rotulo: "CTPS — série" },
  { campo: "pisNis", rotulo: "PIS/NIS" },
] as const;

function vazio(valor: unknown): boolean {
  return valor === null || valor === undefined || (typeof valor === "string" && valor.trim() === "");
}

/** Rótulos dos campos essenciais que estão vazios neste funcionário. */
export function camposFaltando(funcionario: Record<string, unknown>): string[] {
  return CAMPOS_ESSENCIAIS.filter((c) => vazio(funcionario[c.campo])).map((c) => c.rotulo);
}
