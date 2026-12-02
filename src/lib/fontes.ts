import localFont from "next/font/local";

// Fontes servidas do próprio projeto (src/fonts, licenças OFL ao lado), não
// pelo next/font/google: o download do Google na hora do build passou a falhar
// de forma intermitente ("next/font/google queries have exactly one entry"),
// derrubando o deploy na Vercel. Mesmos pesos e subconjunto (latin) de antes.
// Uma instância de cada, reaproveitada pelo layout e pelas páginas da landing.

export const cinzel = localFont({
  variable: "--font-cinzel",
  src: [
    { path: "../fonts/cinzel-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/cinzel-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  fallback: ["Georgia", "serif"],
});

export const montserrat = localFont({
  variable: "--font-montserrat",
  src: [
    { path: "../fonts/montserrat-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/montserrat-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/montserrat-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/montserrat-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  fallback: ["system-ui", "sans-serif"],
});

export const roboto = localFont({
  variable: "--font-roboto",
  src: [
    { path: "../fonts/roboto-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/roboto-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/roboto-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  fallback: ["system-ui", "sans-serif"],
});
