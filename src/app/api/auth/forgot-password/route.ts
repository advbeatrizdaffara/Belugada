import { prisma } from "@/lib/prisma";
import { resend, REMETENTE } from "@/lib/email";
import crypto from "crypto";


export async function POST(req: Request) {
  const { emailOuLogin } = await req.json();

  const usuario = await prisma.usuario.findUnique({ where: { emailOuLogin } });

  // sempre responde sucesso, mesmo se não achar — evita confirmar quais e-mails existem
  if (!usuario) {
    return Response.json({ ok: true });
  }

  // um e-mail de redefinição a cada 5 minutos por conta: o token vale 30, então
  // sobrando entre 25 e 30 ele foi criado há menos de 5. Responde igual, sem enviar.
  // (Convites guardam o prazo no mesmo campo, mas com validade bem maior: não entram aqui.)
  const sobra = usuario.tokenResetExpira ? usuario.tokenResetExpira.getTime() - Date.now() : 0;
  if (sobra > 25 * 60 * 1000 && sobra <= 30 * 60 * 1000) {
    return Response.json({ ok: true });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expira = new Date(Date.now() + 1000 * 60 * 30); // 30 minutos

  await prisma.usuario.update({
    where: { id: usuario.id },
    data: { tokenReset: token, tokenResetExpira: expira },
  });

  const link = `${process.env.NEXT_PUBLIC_APP_URL}/redefinir-senha?token=${token}`;

  await resend.emails.send({
    from: REMETENTE,
    to: usuario.emailOuLogin,
    subject: "Redefinição de senha",
    html: `<p>Clique para redefinir sua senha (expira em 30 minutos):</p><a href="${link}">${link}</a>`,
  });

  return Response.json({ ok: true });
}