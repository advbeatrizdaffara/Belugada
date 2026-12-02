import { Sidebar, type SidebarItem } from "./Sidebar";

const LINKS: SidebarItem[] = [
  { href: "/admin/empresas", rotulo: "Empresas", prefixo: true },
  { href: "/admin/pedidos", rotulo: "Pedidos" },
  { href: "/admin/vencendo", rotulo: "Vencendo" },
  { secao: "Trabalhista" },
  { href: "/admin/funcionarios", rotulo: "Funcionários" },
  { href: "/admin/criar-documento", rotulo: "Criar documento" },
  { href: "/admin/documentos", rotulo: "Documentos gerados" },
  { secao: "Cível" },
  { href: "/admin/contratos", rotulo: "Contratos", prefixo: true },
  { href: "/admin/partes", rotulo: "Clientes e prestadores" },
  { secao: "Geral" },
  { href: "/admin/templates-padrao", rotulo: "Biblioteca de documentos" },
  { href: "/admin/notificacoes", rotulo: "Atividades" },
  { href: "/admin/feedback", rotulo: "Feedback" },
  { href: "/admin/configuracoes", rotulo: "Configurações" },
];

export function AdminSidebar() {
  return <Sidebar links={LINKS} hrefInicio="/admin" />;
}
