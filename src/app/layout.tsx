import type { Metadata } from "next";
import { cinzel, montserrat, roboto } from "@/lib/fontes";
import "./globals.css";
import { Providers } from "./providers";
// Fontes na raiz para valerem em qualquer rota (ver src/lib/fontes.ts). Roboto é
// a do painel; Montserrat/Cinzel são da marca PACTA (landing/login).
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className={`${cinzel.variable} ${montserrat.variable} ${roboto.variable}`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

export const metadata: Metadata = {
  title: "PACTA",
  description: "Documentação trabalhista organizada e gerada automaticamente, com consultoria especializada.",
};
