// Como a empresa é atendida. Sem import de valor do Prisma: também roda no navegador.

export const TIPOS_ATENDIMENTO = ["SISTEMA", "EQUIPE", "MODELOS"] as const;

export type TipoAtendimento = (typeof TIPOS_ATENDIMENTO)[number];

export const ATENDIMENTO: Record<TipoAtendimento, { rotulo: string; descricao: string }> = {
  SISTEMA: {
    rotulo: "Usa o sistema",
    descricao: "A empresa tem login, cadastra funcionários e gera os documentos.",
  },
  EQUIPE: {
    rotulo: "Gerado pela equipe",
    descricao: "Sem login do cliente. A equipe cadastra os funcionários e gera os documentos.",
  },
  MODELOS: {
    rotulo: "Somente modelos",
    descricao: "Sem login e sem funcionários. A equipe baixa os modelos em nome da empresa.",
  },
};
