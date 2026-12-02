// Endereços das telas cíveis. As mesmas telas servem à empresa ("/empresa")
// e ao admin operando pela empresa ("/admin/empresas/<id>").

export function ehAdmin(base: string): boolean {
  return base.startsWith("/admin");
}

export const rotasCivel = {
  contratos: (base: string) => (ehAdmin(base) ? `${base}?aba=contratos` : `${base}/contratos`),
  novoContrato: (base: string, parteId?: string) => `${base}/contratos/novo${parteId ? `?parte=${parteId}` : ""}`,
  cadastrarContrato: (base: string, parteId?: string) => `${base}/contratos/cadastrar${parteId ? `?parte=${parteId}` : ""}`,
  contrato: (base: string, id: string) => `${base}/contratos/${id}`,
  editarContrato: (base: string, id: string) => `${base}/contratos/${id}/editar`,
  partes: (base: string) => (ehAdmin(base) ? `${base}?aba=contratos#partes` : `${base}/partes`),
  novaParte: (base: string) => `${base}/partes/nova`,
  parte: (base: string, id: string) => `${base}/partes/${id}`,
};
