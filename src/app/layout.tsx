import type { Metadata } from "next";
import { schibsted } from "@/lib/fontes";
import "./globals.css";
import { Providers } from "./providers";
// Fonte na raiz para valer em qualquer rota (ver src/lib/fontes.ts): Schibsted
// Grotesk, a mesma na marca e nos painéis.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className={schibsted.variable}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

export const metadata: Metadata = {
  title: "PACTA",
  description: "Documentação trabalhista organizada e gerada automaticamente, com consultoria especializada.",
};
