import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { registrarAtividade } from "@/lib/registrarAtividade";
import { notificarPorEmail } from "@/lib/notificarPorEmail";
import { descricaoPrazo } from "@/lib/vencimentos";
import { coletarVencimentos, type ItemVencendo } from "@/lib/vencendo";
import { marcoDeHoje } from "@/lib/prazos";

// Disparado diariamente pelo Vercel Cron (vercel.json). Vercel injeta o header
// abaixo automaticamente quando a env var CRON_SECRET existe no projeto.
function autorizado(req: Request): boolean {
  const auth = req.headers.get("authorization");
  return !!process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`;
}

/** Marca o aviso como enviado. false = já tinha saído (ou o cron rodou duas vezes ao mesmo tempo). */
async function reservarAviso(item: ItemVencendo, marco: number): Promise<boolean> {
  try {
    if (item.tipo === "DOCUMENTO") {
      await prisma.alertaVencimentoEnviado.create({
        data: { documentoGeradoId: item.documentoId!, diasAntecedencia: marco },
      });
    } else {
      await prisma.alertaPrazoEnviado.create({ data: { chave: item.chave, diasAntecedencia: marco } });
    }
    return true;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return false;
    throw err;
  }
}

export async function GET(req: Request) {
  if (!autorizado(req)) {
    return Response.json({ error: "Não autorizado" }, { status: 401 });
  }

  const itens = await coletarVencimentos();
  let notificacoesCriadas = 0;

  for (const item of itens) {
    // Só o marco de hoje: faltando 5 dias com 30/15/7, sai o de 7 e pronto.
    const marco = marcoDeHoje(item.diasRestantes, item.marcos);
    if (marco === null || !(await reservarAviso(item, marco))) continue;

    const data = new Date(item.data).toLocaleDateString("pt-BR", { timeZone: "UTC" });
    const quem = item.funcionarioNome ? ` de ${item.funcionarioNome}` : item.parteNome ? ` (${item.parteNome})` : "";
    const descricao = `${item.titulo}${quem} ${descricaoPrazo(item.diasRestantes)} (${data}). ${item.acao}`;

    await registrarAtividade({
      tipo: "VENCIMENTO_PROXIMO",
      descricao,
      entidade:
        item.tipo === "DOCUMENTO" ? "DocumentoGerado" : item.contratoId ? "ContratoCivel" : item.funcionarioId ? "Funcionario" : "Empresa",
      entidadeId: item.documentoId ?? item.contratoId ?? item.funcionarioId ?? item.empresaId,
      empresaId: item.empresaId,
      diasAntecedencia: marco,
    });
    await notificarPorEmail({ tipo: "VENCIMENTO_PROXIMO", descricao, empresaId: item.empresaId });
    notificacoesCriadas++;
  }

  return Response.json({ ok: true, itensVerificados: itens.length, notificacoesCriadas });
}
