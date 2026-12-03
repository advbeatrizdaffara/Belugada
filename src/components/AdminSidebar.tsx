import { Sidebar, type SidebarItem } from "./Sidebar";

const LINKS: SidebarItem[] = [
  {
    href: "/admin",
    rotulo: "Dashboard",
    // telas abertas a partir dos blocos do Dashboard
    tambem: ["/admin/empresas", "/admin/pedidos", "/admin/vencendo", "/admin/templates-padrao", "/admin/notificacoes"],
  },
  { secao: "Trabalhista" },
  { href: "/admin/funcionarios", rotulo: "Funcionários" },
  { href: "/admin/criar-documento", rotulo: "Criar documento" },
  { href: "/admin/documentos", rotulo: "Documentos gerados" },
  { secao: "Cível" },
  { href: "/admin/contratos", rotulo: "Contratos", prefixo: true },
  { href: "/admin/partes", rotulo: "Clientes e prestadores" },
  { secao: "Geral" },
  { href: "/admin/feedback", rotulo: "Suporte" },
  { href: "/admin/configuracoes", rotulo: "Configurações" },
];

export function AdminSidebar() {
  return <Sidebar links={LINKS} hrefInicio="/admin" />;
}
