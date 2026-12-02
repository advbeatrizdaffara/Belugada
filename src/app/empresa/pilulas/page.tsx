import { auth } from "@/auth";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { DIAS_SEMANA } from "@/lib/pilulasRotulos";

/** A empresa acompanha as pílulas do regulamento enviadas aos funcionários. */
export default async function PilulasEmpresaPage() {
  const session = await auth();
  const empresaId = session?.user.empresaId;
  if (!empresaId) notFound();

  const [config, envios] = await Promise.all([
    prisma.configPilulas.findUnique({ where: { empresaId } }),
    prisma.envioPilula.findMany({ where: { empresaId }, orderBy: { enviadoEm: "desc" }, take: 30 }),
  ]);

  const agenda = !config?.ativo
    ? "O envio está desligado no momento."
    : config.frequencia === "DIARIA"
      ? `Todo dia, a partir das ${String(config.hora).padStart(2, "0")}h.`
      : `Toda ${DIAS_SEMANA[config.diaSemana].toLowerCase()}, a partir das ${String(config.hora).padStart(2, "0")}h.`;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Pílulas do regulamento</h1>
        <p className="mt-1 text-body text-ink-muted">
          Lembretes curtos do regulamento interno, enviados por e-mail aos funcionários. A assessoria cuida do conteúdo e
          da agenda.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Envios</CardTitle>
          <CardDescription>{agenda}</CardDescription>
        </CardHeader>
        <CardContent>
          {envios.length === 0 ? (
            <p className="text-body-sm text-ink-muted">Nenhuma pílula enviada ainda.</p>
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {envios.map((e) => (
                <li key={e.id} className="flex flex-wrap gap-x-4 gap-y-1 py-3 text-body-sm">
                  <span className="w-24 shrink-0 text-ink-muted">{e.dia.split("-").reverse().join("/")}</span>
                  <span className="min-w-0 flex-1 whitespace-pre-line text-ink">{e.texto}</span>
                  <span className="shrink-0 text-caption text-ink-muted">{e.destinatarios} funcionário(s)</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
