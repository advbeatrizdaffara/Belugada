import { processarPilulas } from "@/lib/pilulas";

// Disparado de hora em hora pelo GitHub Actions (.github/workflows/pilulas.yml).
// O plano grátis da Vercel só agenda tarefas uma vez por dia, e cada cliente
// escolhe o próprio horário. Mesmo segredo do cron de vencimentos.
function autorizado(req: Request): boolean {
  const auth = req.headers.get("authorization");
  return !!process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`;
}

export async function GET(req: Request) {
  if (!autorizado(req)) {
    return Response.json({ error: "Não autorizado" }, { status: 401 });
  }
  const resultado = await processarPilulas();
  return Response.json({ ok: true, ...resultado });
}
