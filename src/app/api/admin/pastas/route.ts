import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const MAX_NOME = 60;

function normalizarNome(bruto: unknown): string {
  return typeof bruto === "string" ? bruto.trim().replace(/\s+/g, " ") : "";
}

/** Cria uma pasta da biblioteca, no fim da lista. */
export async function POST(req: Request) {
  const session = await auth();
  if (!session || session.user.papel !== "ADMIN") {
    return Response.json({ error: "Não autorizado" }, { status: 403 });
  }
  const corpo = await req.json().catch(() => ({}));
  const nome = normalizarNome(corpo.nome);
  const natureza = corpo.natureza === "CIVEL" ? "CIVEL" : "TRABALHISTA";
  if (!nome) return Response.json({ error: "Dê um nome para a pasta." }, { status: 400 });
  if (nome.length > MAX_NOME) return Response.json({ error: `Use até ${MAX_NOME} caracteres.` }, { status: 400 });

  const existente = await prisma.pastaDocumento.findFirst({
    where: { natureza, nome: { equals: nome, mode: "insensitive" } },
  });
  if (existente) return Response.json({ error: "Já existe uma pasta com esse nome." }, { status: 409 });

  const ultima = await prisma.pastaDocumento.aggregate({ _max: { ordem: true } });
  const pasta = await prisma.pastaDocumento.create({
    data: { nome, natureza, ordem: (ultima._max.ordem ?? 0) + 1 },
    select: { id: true, nome: true },
  });
  return Response.json({ pasta }, { status: 201 });
}
