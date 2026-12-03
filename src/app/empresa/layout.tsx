import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { Sidebar, type SidebarItem } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { PainelAdminShell } from "@/components/PainelAdminShell";
import { TEMA_COOKIE, temaValido } from "@/lib/tema";
import { lerPreferencias } from "@/lib/preferencias";
import { funcionalidadesDe, SELECT_FUNCIONALIDADES, temCivel, temVencendo, type Funcionalidades } from "@/lib/funcionalidades";

/** O menu mostra só o que a empresa contratou. */
function montarMenu(f: Funcionalidades): SidebarItem[] {
  const itens: SidebarItem[] = [];
  // funcionários e prazos ficam juntos no Dashboard
  if (temVencendo(f)) itens.push({ href: "/empresa", rotulo: "Dashboard", tambem: ["/empresa/vencendo", "/empresa/funcionarios"] });
  if (f.trabalhista) {
    itens.push(
      { secao: "Trabalhista" },
      { href: "/empresa/funcionarios/novo", rotulo: "+ Novo funcionário", prefixo: true, tambem: ["/empresa/funcionarios/importar"] },
      { href: "/empresa/gerar-em-lote", rotulo: "Gerar documentos" },
      { href: "/empresa/pedidos", rotulo: "Pedidos de documento" }
    );
    if (f.pilulas) {
      itens.push({ href: "/empresa/pilulas", rotulo: "Pílulas do regulamento", selo: "Em breve", desativado: true });
    }
  }
  if (temCivel(f)) {
    itens.push(
      { secao: "Cível" },
      { href: "/empresa/contratos", rotulo: "Contratos", prefixo: true },
      { href: "/empresa/partes", rotulo: "Clientes e prestadores", prefixo: true }
    );
    if (f.geracaoCivel) itens.push({ href: "/empresa/pedidos-contrato", rotulo: "Pedidos de contrato" });
  }
  itens.push({ secao: "Empresa" }, { href: "/empresa/configuracoes", rotulo: "Configurações" });
  return itens;
}

export default async function EmpresaLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (!session || session.user.papel !== "EMPRESA" || session.error === "SessaoRevogada") {
    redirect("/login");
  }

  const [cookieStore, usuario, empresa] = await Promise.all([
    cookies(),
    prisma.usuario.findUnique({ where: { id: session.user.id }, select: { preferencias: true } }),
    session.user.empresaId
      ? prisma.empresa.findUnique({ where: { id: session.user.empresaId }, select: SELECT_FUNCIONALIDADES })
      : null,
  ]);
  const funcionalidades = funcionalidadesDe(
    empresa ?? { funcTrabalhista: false, funcPilulas: false, funcGeracaoCivel: false, funcGestaoCivel: false, tipoAtendimento: "SISTEMA" }
  );
  const hrefInicio = temVencendo(funcionalidades) || !temCivel(funcionalidades) ? "/empresa" : "/empresa/contratos";

  // Preferência salva na conta vence o cookie local do navegador — é assim
  // que a escolha de tema acompanha o usuário pra outro dispositivo.
  const preferencias = lerPreferencias(usuario?.preferencias);
  const tema = preferencias.tema ?? temaValido(cookieStore.get(TEMA_COOKIE)?.value);

  return (
    <PainelAdminShell temaInicial={tema}>
      <Sidebar links={montarMenu(funcionalidades)} hrefInicio={hrefInicio} />
      <main className="flex flex-1 justify-center p-8">
        <div className="w-full max-w-6xl">
          <Topbar
            escopo="empresa"
            nomeUsuario={session.user.nome ?? session.user.email ?? "Empresa"}
            avatarUrl={session.user.avatarUrl}
          />
          {children}
        </div>
      </main>
    </PainelAdminShell>
  );
}
