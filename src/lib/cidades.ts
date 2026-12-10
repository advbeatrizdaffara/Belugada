// Nomes oficiais dos municípios, por UF (API de localidades do IBGE).
import municipios from "./municipios.json";

const chave = (nome: string) =>
  nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * "MACEIO" + "AL" -> "Maceió". A consulta de CNPJ devolve sem acento e em
 * maiúsculas. Cidade que não está na lista daquela UF volta como veio.
 */
export function nomeOficialCidade(cidade: string, uf: string): string {
  const lista = (municipios as Record<string, string[]>)[uf.trim().toUpperCase()];
  const procurada = chave(cidade);
  return lista?.find((nome) => chave(nome) === procurada) ?? cidade;
}
