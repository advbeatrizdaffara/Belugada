import { prisma } from "@/lib/prisma";
import { calcularBloqueio, JANELA_MINUTOS, type EstadoBloqueio } from "@/lib/bloqueioLogin";

/** Olha o registro de acessos dos últimos minutos e diz se a conta está bloqueada. */
export async function verificarBloqueioLogin(
  usuarioId: string
): Promise<EstadoBloqueio & { jaRegistrado: boolean }> {
  const logs = await prisma.logAcesso.findMany({
    where: { usuarioId, criadoEm: { gte: new Date(Date.now() - JANELA_MINUTOS * 60 * 1000) } },
    orderBy: { criadoEm: "desc" },
    take: 30,
    select: { sucesso: true, motivoFalha: true, criadoEm: true },
  });
  return {
    ...calcularBloqueio(logs),
    // evita encher o histórico: só a primeira tentativa bloqueada é anotada
    jaRegistrado: logs[0]?.motivoFalha === "conta_bloqueada",
  };
}
