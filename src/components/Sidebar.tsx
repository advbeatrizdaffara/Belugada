"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PactaLogo } from "./PactaLogo";
import LogoutButton from "./LogoutButton";

export interface SidebarLink {
  href: string;
  rotulo: string;
  /** Etiqueta ao lado do rótulo (ex.: "Em breve"). */
  selo?: string;
  /** Aparece no menu, mas ainda não abre. */
  desativado?: boolean;
  /** Também marca como ativo nas subpáginas (ex.: /empresa/contratos/123). */
  prefixo?: boolean;
  /** Outras telas que também marcam este item (as que são abertas por dentro dele). */
  tambem?: string[];
}

export interface SidebarSecao {
  secao: string;
}

export type SidebarItem = SidebarLink | SidebarSecao;

function ehSecao(item: SidebarItem): item is SidebarSecao {
  return "secao" in item;
}

/**
 * Barra lateral do `.painel-admin` — compartilhada por admin e empresa.
 * A única diferença entre os dois painéis é a lista de links; o visual
 * (logo, item ativo, logout) é sempre o mesmo, de propósito.
 */
export function Sidebar({ links, hrefInicio }: { links: SidebarItem[]; hrefInicio: string }) {
  const pathname = usePathname();
  const sob = (base: string) => pathname.startsWith(`${base}/`);
  // uma tela com item próprio no menu marca só o item dela
  const temItemProprio = links.some((l) => !ehSecao(l) && l.href === pathname);
  const ativo = (l: SidebarLink) =>
    pathname === l.href ||
    (!temItemProprio && ((!!l.prefixo && sob(l.href)) || !!l.tambem?.some((t) => pathname === t || sob(t))));

  return (
    <aside className="sidebar sticky top-0 flex h-screen w-56 shrink-0 flex-col overflow-y-auto p-4">
      <Link href={hrefInicio} className="sidebar-logo mb-8 block" aria-label="PACTA — início">
        <PactaLogo variante="horizontal" className="h-7 w-auto" />
      </Link>

      <nav className="flex flex-1 flex-col gap-1 text-body-sm">
        {links.map((item) =>
          ehSecao(item) ? (
            <p key={`secao-${item.secao}`} className="mt-4 px-3 pb-1 text-caption uppercase tracking-wider text-white/45 first:mt-0">
              {item.secao}
            </p>
          ) : item.desativado ? (
            <span
              key={item.href}
              aria-disabled="true"
              className="flex items-center justify-between gap-2 rounded-pa-md px-3 py-2 text-white/40"
            >
              {item.rotulo}
              {item.selo && <span className="shrink-0 border border-white/25 px-1.5 text-caption text-white/55">{item.selo}</span>}
            </span>
          ) : (
            <Link
              key={item.href}
              href={item.href}
              aria-current={ativo(item) ? "page" : undefined}
              className="flex items-center justify-between gap-2 rounded-pa-md px-3 py-2"
            >
              {item.rotulo}
              {item.selo && <span className="shrink-0 border border-white/25 px-1.5 text-caption text-white/70">{item.selo}</span>}
            </Link>
          )
        )}
      </nav>

      <div className="border-t border-white/10 pt-4">
        <LogoutButton className="text-body-sm text-white/70 transition-colors hover:text-white" />
      </div>
    </aside>
  );
}
