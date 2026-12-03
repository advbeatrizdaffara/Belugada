import crypto from "node:crypto";
import type { ConfigPilulas } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resend, remetenteComNome, escaparHtml } from "@/lib/email";
import { hojeEmBrasilia } from "@/lib/formatadores";

export { DIAS_SEMANA, LIMITE_TEXTO_PILULA } from "@/lib/pilulasRotulos";
const LOTE_RESEND = 100;

/** Hora e dia da semana agora, no horário de Brasília. */
export function agoraEmBrasilia(agora = new Date()): { dia: string; hora: number; diaSemana: number } {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "numeric",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(agora);
  const hora = Number(partes.find((p) => p.type === "hour")?.value ?? 0);
  const semana = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(partes.find((p) => p.type === "weekday")?.value ?? "Sun");
  return { dia: hojeEmBrasilia(), hora, diaSemana: semana };
}

/** Já passou o horário de hoje e hoje é dia de envio? (o "não enviou ainda" é garantido pelo banco) */
export function ehHoraDeEnviar(config: Pick<ConfigPilulas, "ativo" | "frequencia" | "diaSemana" | "hora">, agora = agoraEmBrasilia()): boolean {
  if (!config.ativo) return false;
  if (config.frequencia === "SEMANAL" && config.diaSemana !== agora.diaSemana) return false;
  return agora.hora >= config.hora;
}

// --- link de descadastro: assinatura HMAC, sem token guardado no banco ---
function segredo(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET não configurado");
  return s;
}

export function assinaturaDescadastro(funcionarioId: string): string {
  return crypto.createHmac("sha256", segredo()).update(`pilulas:${funcionarioId}`).digest("base64url").slice(0, 32);
}

export function assinaturaValida(funcionarioId: string, assinatura: string): boolean {
  const esperada = Buffer.from(assinaturaDescadastro(funcionarioId));
  const recebida = Buffer.from(assinatura);
  return esperada.length === recebida.length && crypto.timingSafeEqual(esperada, recebida);
}

function urlBase(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

function htmlPilula(texto: string, empresaNome: string, linkDescadastro: string): string {
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f3f1ea;font-family:Arial,Helvetica,sans-serif;color:#22302a">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
  <p style="margin:0 0 12px;font-size:13px;color:#545a55">Lembrete do regulamento interno · ${escaparHtml(empresaNome)}</p>
  <div style="background:#fcfbf7;border:1px solid #dcdcd3;border-top:3px solid #3f6b55;padding:22px 24px;font-size:17px;line-height:1.55;white-space:pre-line">${escaparHtml(texto)}</div>
  <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#676d67">Você recebe esta mensagem porque trabalha na ${escaparHtml(empresaNome)}.
  <a href="${linkDescadastro}" style="color:#3f6b55">Não quero mais receber estes lembretes</a>.</p>
</div></body></html>`;
}

/** Sorteia uma pílula ativa ainda não usada no ciclo; esgotou, recomeça o ciclo. */
async function sortearPilula(empresaId: string) {
  let candidatas = await prisma.pilulaRegulamento.findMany({ where: { empresaId, ativa: true, usadaNoCiclo: false }, select: { id: true, texto: true } });
  if (candidatas.length === 0) {
    await prisma.pilulaRegulamento.updateMany({ where: { empresaId, ativa: true }, data: { usadaNoCiclo: false } });
    candidatas = await prisma.pilulaRegulamento.findMany({ where: { empresaId, ativa: true }, select: { id: true, texto: true } });
  }
  if (candidatas.length === 0) return null;
  return candidatas[crypto.randomInt(candidatas.length)];
}

export interface Destinatario {
  id: string;
  email: string;
}

/** Funcionários ativos com e-mail, que não pediram para sair. */
export async function destinatariosPilulas(empresaId: string): Promise<Destinatario[]> {
  const lista = await prisma.funcionario.findMany({
    // Só funcionários CLT ativos. Clientes e prestadores (cível) nem estão nesta
    // tabela; PJ, estágio e temporário também não recebem.
    where: { empresaId, tipoContrato: "CLT", dataDesligamento: null, pilulasDesativadas: false, email: { not: null } },
    select: { id: true, email: true },
  });
  return lista.filter((f): f is Destinatario => !!f.email && /\S+@\S+\.\S+/.test(f.email));
}

/** Manda o mesmo texto para uma lista, em lotes de 100. Devolve quantos falharam. */
export async function enviarTexto(texto: string, empresaNome: string, destinatarios: Destinatario[]): Promise<number> {
  let falhas = 0;
  const from = remetenteComNome(`RH ${empresaNome} via PACTA`);
  for (let i = 0; i < destinatarios.length; i += LOTE_RESEND) {
    const lote = destinatarios.slice(i, i + LOTE_RESEND);
    const { error } = await resend.batch.send(
      lote.map((d) => ({
        from,
        to: d.email,
        subject: `Lembrete do regulamento · ${empresaNome}`,
        html: htmlPilula(texto, empresaNome, `${urlBase()}/descadastro/${d.id}/${assinaturaDescadastro(d.id)}`),
      }))
    );
    if (error) {
      console.error("Erro ao enviar pílulas:", error);
      falhas += lote.length;
    }
  }
  return falhas;
}

export interface ResultadoPilulas {
  empresas: number;
  enviados: number;
  falhas: number;
}

/**
 * Roda a cada hora (GitHub Actions): manda a pílula de cada cliente cujo
 * horário já chegou hoje e que ainda não recebeu. O registro do envio é criado
 * ANTES de mandar, com (empresa, dia) único — dois disparos ao mesmo tempo não
 * duplicam o e-mail.
 */
export async function processarPilulas(agora = agoraEmBrasilia()): Promise<ResultadoPilulas> {
  const configs = await prisma.configPilulas.findMany({
    // só empresas com o trabalhista e as pílulas contratados
    where: { ativo: true, empresa: { funcTrabalhista: true, funcPilulas: true, tipoAtendimento: { not: "MODELOS" } } },
    include: { empresa: { select: { id: true, razaoSocial: true, nomeFantasia: true } } },
  });
  const resultado: ResultadoPilulas = { empresas: 0, enviados: 0, falhas: 0 };

  for (const config of configs) {
    if (!ehHoraDeEnviar(config, agora)) continue;
    const pilula = await sortearPilula(config.empresaId);
    if (!pilula) continue;

    let envioId: string;
    try {
      const envio = await prisma.envioPilula.create({
        data: { empresaId: config.empresaId, pilulaId: pilula.id, texto: pilula.texto, dia: agora.dia, destinatarios: 0 },
        select: { id: true },
      });
      envioId = envio.id;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") continue; // já saiu hoje
      throw err;
    }

    const nome = config.empresa.nomeFantasia || config.empresa.razaoSocial;
    const destinatarios = await destinatariosPilulas(config.empresaId);
    const falhas = destinatarios.length > 0 ? await enviarTexto(pilula.texto, nome, destinatarios) : 0;

    await prisma.$transaction([
      prisma.envioPilula.update({ where: { id: envioId }, data: { destinatarios: destinatarios.length, falhas } }),
      prisma.pilulaRegulamento.update({ where: { id: pilula.id }, data: { usadaNoCiclo: true } }),
    ]);
    resultado.empresas++;
    resultado.enviados += destinatarios.length - falhas;
    resultado.falhas += falhas;
  }
  return resultado;
}
