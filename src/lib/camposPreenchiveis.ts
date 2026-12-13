import { VARIAVEIS_DISPONIVEIS } from "@/lib/variaveis-disponiveis";

/** Variáveis do funcionário que dá para completar digitando um texto curto. */
const PREENCHIVEIS = VARIAVEIS_DISPONIVEIS.flatMap((v) => {
  const [modelo, campo] = (v.origem ?? "").split(".");
  const texto = v.tipo === "texto" || v.tipo === "selecao";
  return modelo === "Funcionario" && campo && campo !== "nomeCompleto" && texto
    ? [{ chave: v.key, campo, rotulo: v.label, opcoes: v.opcoes }]
    : [];
});

export const CAMPOS_PREENCHIVEIS = new Set(PREENCHIVEIS.map((p) => p.campo));

export function campoPreenchivel(chave: string) {
  return PREENCHIVEIS.find((p) => p.chave === chave);
}
