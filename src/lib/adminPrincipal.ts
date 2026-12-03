import { prisma } from "@/lib/prisma";

/**
 * Admin principal: o único que pode revogar outros admins e excluir
 * empresas-cliente. Consultado no banco a cada pedido (e não no token da
 * sessão) para valer na hora. Não há tela para conceder o papel: a marca é
 * feita direto no banco, para nenhum admin conseguir se promover.
 */
export async function ehAdminPrincipal(usuarioId: string): Promise<boolean> {
  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { papel: true, ativo: true, principal: true },
  });
  return !!usuario && usuario.papel === "ADMIN" && usuario.ativo && usuario.principal;
}
