/** Nomes dos arquivos baixados: legíveis, com acentos e espaços. */

/** Tira o que o Windows não aceita. "TERMO-ADITIVO---ANA" (nome sem espaços) vira "TERMO ADITIVO - ANA". */
export function limparNomeArquivo(nome: string): string {
  let texto = nome.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/_+/g, " ").trim();
  if (!/\s/.test(texto)) texto = texto.replace(/-{2,}/g, "\n").replace(/-/g, " ").replace(/\n/g, " - ");
  return texto.replace(/-{2,}/g, "-").replace(/\s+/g, " ").trim().slice(0, 150);
}

/** Nome fantasia, ou a razão social quando não há. */
export function nomeDaEmpresa(empresa: { razaoSocial: string; nomeFantasia?: string | null }): string {
  return limparNomeArquivo(empresa.nomeFantasia?.trim() || empresa.razaoSocial);
}

/** Primeiras palavras que não identificam a empresa sozinhas. */
const GENERICAS = new Set([
  "associacao", "auto", "bar", "cafe", "casa", "centro", "clinica", "comercial", "comercio", "construtora",
  "consultoria", "distribuidora", "escola", "familia", "grupo", "industria", "instituto", "loja", "material",
  "mercado", "mistura", "restaurante", "servicos", "sociedade", "transportes",
]);

const palavras = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * O modelo já cita a empresa? Vale o nome fantasia ou a razão social inteiros
 * (sem "Ltda" e afins) ou a primeira palavra deles: "TERMO ADITIVO ODA" já é
 * da "ODA VINOTECA".
 */
function citaEmpresa(nome: string, empresa: { razaoSocial: string; nomeFantasia?: string | null }): boolean {
  const texto = ` ${palavras(nome).join(" ")} `;
  return [empresa.nomeFantasia, empresa.razaoSocial].some((n) => {
    const partes = palavras(n ?? "").filter((p) => !["ltda", "me", "epp", "eireli", "mei", "sa"].includes(p));
    if (partes.length === 0) return false;
    if (texto.includes(` ${partes.join(" ")} `)) return true;
    return partes[0].length >= 3 && !GENERICAS.has(partes[0]) && texto.includes(` ${partes[0]} `);
  });
}

/** Nome do arquivo de um modelo baixado para uma empresa, sem a extensão. */
export function nomeModeloDaEmpresa(modelo: string, empresa: { razaoSocial: string; nomeFantasia?: string | null }): string {
  const base = limparNomeArquivo(modelo) || "Modelo";
  return citaEmpresa(base, empresa) ? base : `${base} - ${nomeDaEmpresa(empresa)}`;
}
