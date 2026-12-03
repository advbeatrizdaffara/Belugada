import { prisma } from "@/lib/prisma";
import { resend, REMETENTE } from "@/lib/email";
import { preferenciaEmailAtiva } from "@/lib/preferencias";
import { ROTULOS_TIPO_ATIVIDADE } from "@/lib/notificacoes";
import type { TipoAtividade } from "@prisma/client";


interface NotificarPorEmailParams {
  tipo: TipoAtividade;
  descricao: string;
  empresaId: string;
}

/**
 * Envia e-mail de notificação pros admins e usuários da empresa que tiverem a
 * preferência ligada pra esse tipo de evento — chamado logo após
 * registrarAtividade() nos mesmos call sites e no cron de vencimento.
 * Nunca lança erro: mesma postura defensiva de registrarAtividade.
 */
export async function notificarPorEmail({ tipo, descricao, empresaId }: NotificarPorEmailParams): Promise<void> {
  try {
    const [admins, usuariosEmpresa] = await Promise.all([
      prisma.usuario.findMany({ where: { papel: "ADMIN" }, select: { emailOuLogin: true, preferencias: true } }),
      prisma.usuario.findMany({
        // login bloqueado (ex.: empresa que não usa o sistema) não recebe
        where: { papel: "EMPRESA", empresaId, ativo: true },
        select: { emailOuLogin: true, preferencias: true },
      }),
    ]);

    const destinatarios = [
      ...admins.filter((a) => preferenciaEmailAtiva(a.preferencias, "ADMIN", tipo)).map((a) => a.emailOuLogin),
      ...usuariosEmpresa
        .filter((u) => preferenciaEmailAtiva(u.preferencias, "EMPRESA", tipo))
        .map((u) => u.emailOuLogin),
    ];
    if (destinatarios.length === 0) return;

    await Promise.all(
      destinatarios.map((to) =>
        resend.emails.send({
          from: REMETENTE,
          to,
          subject: ROTULOS_TIPO_ATIVIDADE[tipo],
          html: `<p>${descricao}</p>`,
        })
      )
    );
  } catch (err) {
    console.error("Erro ao enviar e-mail de notificação:", err);
  }
}
