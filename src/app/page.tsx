/*
 * THESIS: a PACTA é a ferramenta que põe em prática os documentos da assessoria
 * jurídica — mostramos o documento saindo para cada funcionário, não o medo do
 * processo. Recusa o site de advocacia (balança, dourado, latim) e o SaaS roxo.
 * OWN-WORLD: cartaz suíço em pastel — papel #F3F1EA, tinta verde #22302A, sálvia
 * #3F6B55 para ação e destaque, sálvia clara #C9D6C8 em blocos; grade de 12
 * colunas exposta em fios; Schibsted Grotesk 800 enorme; barras planas, cantos retos.
 * STORY: o DP entende o que é (modelos da assessoria → documentos preenchidos),
 * vê como funciona e o que faz no dia a dia, sabe quem responde pelo jurídico e
 * chama no WhatsApp. Sem preço, sem promessa (OAB, ver PRODUCT.md).
 * FIRST VIEWPORT: título em 9 colunas à esquerda, "Para cada" em sálvia; texto e
 * CTA WhatsApp nas colunas 1–5; à direita (7–12) um lote de barras crescendo,
 * uma por funcionário.
 * FORM: Mural Suíço (alternativa do sorteio dbd6703c, escolhida pela usuária),
 * paleta Sálvia escolhida entre as opções suaves.
 */
import type { Metadata } from "next";
import { BotaoWhatsapp } from "@/components/BotaoWhatsapp";
import { BannerCookies } from "@/components/BannerCookies";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { HeaderPacta } from "@/components/landing/HeaderPacta";
import { HeroPacta } from "@/components/landing/HeroPacta";
import { SecaoComoFunciona } from "@/components/landing/SecaoComoFunciona";
import { SecaoRecursos } from "@/components/landing/SecaoRecursos";
import { SecaoQuemFaz } from "@/components/landing/SecaoQuemFaz";
import { SecaoFaq } from "@/components/landing/SecaoFaq";
import { SecaoContato } from "@/components/landing/SecaoContato";
import { FooterPacta } from "@/components/landing/FooterPacta";

export const metadata: Metadata = {
  title: "PACTA — Os documentos da sua empresa, preenchidos sozinhos",
  description:
    "Ferramenta que recebe os modelos de documentos que a empresa já usa e os torna automáticos: contratos, termos e aditivos preenchidos para cada funcionário, cliente ou prestador, com prazos e histórico.",
};

export default function Home() {
  return (
    <div className="landing-pacta">
      <SmoothScroll />
      <HeaderPacta />
      <main>
        <HeroPacta />
        <SecaoComoFunciona />
        <SecaoRecursos />
        <SecaoQuemFaz />
        <SecaoFaq />
        <SecaoContato />
      </main>
      <FooterPacta />
      <BotaoWhatsapp mensagem="Olá! Quero conhecer a PACTA." />
      <BannerCookies />
    </div>
  );
}
