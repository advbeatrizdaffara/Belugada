import { Resend } from "resend";

/** Cliente único do Resend para o app inteiro. */
export const resend = new Resend(process.env.RESEND_API_KEY);

/**
 * Endereço de envio. Enquanto não houver domínio próprio verificado no Resend,
 * fica o remetente de teste (só entrega ao dono da conta Resend). Com o
 * domínio pronto, basta definir EMAIL_REMETENTE na Vercel, ex.:
 * "PACTA <avisos@seudominio.com.br>".
 */
export const REMETENTE = process.env.EMAIL_REMETENTE || "onboarding@resend.dev";

/** Remetente com um nome de exibição (ex.: "RH da Melhorança via PACTA"). */
export function remetenteComNome(nome: string): string {
  const endereco = REMETENTE.match(/<([^>]+)>/)?.[1] ?? REMETENTE;
  const limpo = nome.replace(/["<>]/g, "").trim();
  return `"${limpo}" <${endereco}>`;
}

/** Escapa texto para entrar em HTML de e-mail. */
export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
