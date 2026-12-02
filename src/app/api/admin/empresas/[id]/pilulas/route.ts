import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { LIMITE_TEXTO_PILULA } from "@/lib/pilulas";

type Contexto = { params: Promise<{ id: string }> };

async function admin() {
  const session = await auth();
  return session?.user.papel === "ADMIN" ? session : null;
}

/** Adiciona pílulas (uma por item da lista) a um cliente. */
export async function POST(req: Request, { params }: Contexto) {
  if (!(await admin())) return Response.json({ error: "Não autorizado" }, { status: 403 });
  const { id: empresaId } = await params;
  const { textos } = await req.json().catch(() => ({}));
  if (!Array.isArray(textos)) return Response.json({ error: "Envie a lista de pílulas." }, { status: 400 });

  const limpos = textos
    .filter((t): t is string => typeof t === "string")
    .map((t) => t.trim())
    .filter(Boolean);
  if (limpos.length === 0) return Response.json({ error: "Escreva pelo menos uma pílula." }, { status: 400 });
  if (limpos.length > 200) return Response.json({ error: "Envie até 200 pílulas por vez." }, { status: 400 });
  const longa = limpos.find((t) => t.length > LIMITE_TEXTO_PILULA);
  if (longa) {
    return Response.json(
      { error: `Cada pílula pode ter até ${LIMITE_TEXTO_PILULA} caracteres. Esta passou: "${longa.slice(0, 60)}..."` },
      { status: 400 }
    );
  }

  const empresa = await prisma.empresa.count({ where: { id: empresaId } });
  if (!empresa) return Response.json({ error: "Empresa não encontrada." }, { status: 404 });

  const { count } = await prisma.pilulaRegulamento.createMany({ data: limpos.map((texto) => ({ empresaId, texto })) });
  return Response.json({ criadas: count }, { status: 201 });
}

/** Salva a agenda de envio do cliente. */
export async function PATCH(req: Request, { params }: Contexto) {
  if (!(await admin())) return Response.json({ error: "Não autorizado" }, { status: 403 });
  const { id: empresaId } = await params;
  const corpo = await req.json().catch(() => ({}));

  const ativo = corpo.ativo === true;
  const frequencia = corpo.frequencia === "DIARIA" ? "DIARIA" : corpo.frequencia === "SEMANAL" ? "SEMANAL" : null;
  const diaSemana = Number(corpo.diaSemana);
  const hora = Number(corpo.hora);
  if (!frequencia) return Response.json({ error: "Escolha diária ou semanal." }, { status: 400 });
  if (!Number.isInteger(diaSemana) || diaSemana < 0 || diaSemana > 6) {
    return Response.json({ error: "Dia da semana inválido." }, { status: 400 });
  }
  if (!Number.isInteger(hora) || hora < 0 || hora > 23) return Response.json({ error: "Horário inválido." }, { status: 400 });

  if (ativo) {
    const pilulas = await prisma.pilulaRegulamento.count({ where: { empresaId, ativa: true } });
    if (pilulas === 0) return Response.json({ error: "Cadastre ao menos uma pílula ativa antes de ligar o envio." }, { status: 400 });
  }

  const dados = { ativo, frequencia, diaSemana, hora } as const;
  await prisma.configPilulas.upsert({ where: { empresaId }, create: { empresaId, ...dados }, update: dados });
  return Response.json({ ok: true });
}
