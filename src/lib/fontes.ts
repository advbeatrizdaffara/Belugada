import localFont from "next/font/local";

// Fontes servidas do próprio projeto (src/fonts, licenças OFL ao lado), não
// pelo next/font/google: o download do Google na hora do build falhava de
// forma intermitente e derrubava o deploy na Vercel. Subconjunto latin.

/** Marca (landing, login, política de cookies). Variável: um arquivo cobre 400 a 900. */
export const schibsted = localFont({
  variable: "--font-schibsted",
  src: [{ path: "../fonts/SchibstedGrotesk-latin-variable.woff2", weight: "400 900", style: "normal" }],
  fallback: ["system-ui", "sans-serif"],
});

/** Painéis admin/empresa (tema de trabalho). */
export const roboto = localFont({
  variable: "--font-roboto",
  src: [
    { path: "../fonts/roboto-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/roboto-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/roboto-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  fallback: ["system-ui", "sans-serif"],
});
