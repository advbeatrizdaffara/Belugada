/**
 * Bloqueio temporário do login: depois de MAX_TENTATIVAS erradas dentro da
 * janela, a conta fica bloqueada até a última falha completar a janela.
 * Sem tabela nova: usa o registro de acessos (LogAcesso) que já existe.
 * Aqui só a conta, sem banco, para dar para testar sozinha.
 */

export const MAX_TENTATIVAS = 5;
export const JANELA_MINUTOS = 15;
const JANELA_MS = JANELA_MINUTOS * 60 * 1000;

/** Só estes motivos contam como tentativa errada (o próprio bloqueio não conta). */
const MOTIVOS_QUE_CONTAM = new Set(["senha_incorreta", "2fa_invalido"]);

export interface TentativaLogin {
  sucesso: boolean;
  motivoFalha: string | null;
  criadoEm: Date;
}

export interface EstadoBloqueio {
  bloqueado: boolean;
  liberaEm: Date | null;
}

/** `tentativas` em qualquer ordem. Um login certo zera a contagem. */
export function calcularBloqueio(tentativas: TentativaLogin[], agora: Date = new Date()): EstadoBloqueio {
  const inicio = agora.getTime() - JANELA_MS;
  const recentes = tentativas
    .filter((t) => t.criadoEm.getTime() > inicio)
    .sort((a, b) => b.criadoEm.getTime() - a.criadoEm.getTime());

  const falhas: TentativaLogin[] = [];
  for (const t of recentes) {
    if (t.sucesso) break;
    if (MOTIVOS_QUE_CONTAM.has(t.motivoFalha ?? "")) falhas.push(t);
  }
  if (falhas.length < MAX_TENTATIVAS) return { bloqueado: false, liberaEm: null };

  const liberaEm = new Date(falhas[0].criadoEm.getTime() + JANELA_MS);
  return { bloqueado: liberaEm.getTime() > agora.getTime(), liberaEm };
}
