---
name: PACTA
description: Ferramenta do DP/RH que preenche, para cada funcionário, os documentos elaborados pela assessoria jurídica da empresa
colors:
  papel: "#F3F1EA"
  tinta: "#22302A"
  tinta-suave: "#4F5B54"
  salvia: "#3F6B55"
  salvia-escura: "#335845"
  salvia-clara: "#C9D6C8"
  salvia-clara-texto-escuro: "#AEBDB2"
  branco: "#FFFFFF"
  linha: "rgba(34, 48, 42, 0.14)"
typography:
  display:
    fontFamily: "Schibsted Grotesk"
    fontWeight: 800
    fontSize: "clamp(3rem, 7vw, 5.6rem)"
    lineHeight: 0.93
    letterSpacing: "-0.04em"
  titulo-secao:
    fontFamily: "Schibsted Grotesk"
    fontWeight: 800
    fontSize: "clamp(2rem, 4vw, 3rem)"
    lineHeight: 1
    letterSpacing: "-0.03em"
  corpo:
    fontFamily: "Schibsted Grotesk"
    fontWeight: 400
    fontSize: "1.125rem"
    lineHeight: 1.5
  rotulo:
    fontFamily: "Schibsted Grotesk"
    fontWeight: 600
    fontSize: "0.875rem"
    lineHeight: 1.3
rounded:
  none: "0px"
spacing:
  gutter: "20px"
  margem: "40px"
  secao: "112px"
components:
  botao-primario:
    backgroundColor: "{colors.salvia}"
    textColor: "{colors.branco}"
    rounded: "{rounded.none}"
    padding: "14px 20px"
  botao-texto:
    textColor: "{colors.tinta}"
    border-bottom: "2px solid currentColor"
---

# Design System: PACTA

Este arquivo rege **todo o produto**: a marca (landing, login, telas de acesso, 404, política de cookies) e os painéis admin/empresa. Os painéis aplicam o mesmo mundo em modo de trabalho (seção 9).

## 1. Overview

**North Star: "Mural Sálvia"** — um cartaz suíço em tons pastel. Uma grade modular de 12 colunas, visível como linhas finas, disciplina toda a página; títulos enormes em grotesca firme; barras horizontais como única imagem — cada barra é um funcionário recebendo um documento. A cor é sálvia suave sobre papel, nunca saturada: a firmeza vem da tipografia e da grade, a calma vem da cor.

O sistema rejeita o site de advocacia antigo (serifa romana, dourado, balança), o SaaS genérico (gradiente roxo, 3D) e cores de marca-texto. Ver PRODUCT.md, "Regras de comunicação (OAB)".

**Key Characteristics:**
- Grade de 12 colunas com gutter de 20px e margem de 40px, exposta como fios a 7% da tinta
- Uma família tipográfica (Schibsted Grotesk), hierarquia por peso e tamanho
- Barras e formas geométricas planas como única ilustração; nada de foto, ícone de banco ou 3D
- Cantos retos (0px) em botões, barras e blocos — o cartaz não tem cantos arredondados
- Plano: sem sombras; separação por fio de 1px, por tom de fundo ou por régua de 3px

## 2. Colors

Paleta suave de sálvia sobre papel, com tinta verde-escura em vez de preto.

- **Papel** (#F3F1EA): fundo dominante.
- **Tinta** (#22302A): texto, réguas, barras escuras e a seção de fechamento. Verde quase preto.
- **Tinta suave** (#4F5B54): texto de apoio. 6.3:1 sobre papel, 4.7:1 sobre sálvia clara.
- **Sálvia** (#3F6B55): a cor de ação e de destaque do título. Botões sálvia com texto branco (6.1:1); hover em **Sálvia escura** (#335845).
- **Sálvia clara** (#C9D6C8): blocos de fundo (faixa "quem faz o quê", barras claras). Texto sobre ela sempre em Tinta ou Tinta suave.
- **Sálvia clara em fundo escuro** (#AEBDB2): texto de apoio sobre Tinta (7:1).

### Named Rules
**A Regra do Pastel.** Nenhuma cor saturada. Se uma cor nova parecer marca-texto, ela está errada.
**A Regra da Ação Única.** Sálvia é a única cor de botão. Ação secundária é texto sublinhado em Tinta.
**Proibido:** texto Sálvia sobre Sálvia clara (4.0:1, reprova AA para texto comum).

## 3. Typography

**Família única:** Schibsted Grotesk (variável 400–900, auto-hospedada em `src/fonts`, licença OFL).

- **Display** (800, clamp(3rem, 7vw, 5.6rem), 0.93, -0.04em): o título da primeira tela, alinhado à esquerda sobre 9 colunas. Uma palavra-chave em Sálvia.
- **Título de seção** (800, clamp(2rem, 4vw, 3rem), 1.0, -0.03em).
- **Corpo** (400, 1.125rem, 1.5), máximo 60ch.
- **Rótulo** (600, 0.875rem): nav, botões, legenda das barras.

### Named Rules
**A Regra do Bandeirado.** Tudo alinhado à esquerda, bandeirado à direita, sobre a coluna da grade. Nada centralizado, exceto quando a peça inteira é um bloco simétrico.

## 4. Elevation

Nenhuma sombra. Profundidade só por tom (papel → sálvia clara → tinta) e por fios: 1px para divisões, régua de 3px em Tinta para abrir uma seção.

## 5. Components

- **Botão primário:** Sálvia, texto branco 600, padding 14px 20px, cantos retos. Hover escurece para Sálvia escura (150ms).
- **Botão de texto:** Tinta, peso 600, sublinhado de 2px.
- **Barra (assinatura):** 38px de altura, cantos retos, texto 0.875rem 500 dentro; cresce da esquerda (scaleX) ao entrar. Variações: Tinta (texto Papel), Sálvia (texto branco), Sálvia clara (texto Tinta).
- **Lista de recursos:** linhas separadas por fio de 1px, cada uma com uma forma geométrica plana (quadrado, círculo, meio quadrado) na primeira coluna — não cards.
- **Perguntas:** `<details>` em linhas com fio, sinal "+" que gira 45°.

## 6. Logo

Quadrado em Tinta com a faixa inferior (31%) em Sálvia, seguido de "pacta" em minúsculas, Schibsted Grotesk 800, tracking -1.2/27. O texto está convertido em contornos (`src/components/PactaLogo.tsx`) para não depender da fonte carregada. Sobre fundo escuro: quadrado e texto em Papel, faixa em Sálvia (a faixa precisa contrastar com o quadrado, não com o fundo). O ícone (favicon) é só o quadrado: Tinta com faixa Sálvia clara.

## 7. Motion

Um momento autoral: na primeira tela as barras crescem uma a uma, como um lote sendo gerado. O resto entra com fade curto ao rolar. Tudo respeita `prefers-reduced-motion` (conteúdo visível por padrão).

## 8. Do's and Don'ts

- **Do** alinhar tudo à grade de 12 colunas e à esquerda.
- **Do** usar barras e formas planas como única imagem.
- **Do** escrever o que o DP faz na ferramenta, em tom informativo.
- **Don't** usar balança, martelo, Têmis, latim, dourado ou serifa romana.
- **Don't** mostrar preço, prometer resultado ou usar medo de processo.
- **Don't** arredondar cantos, usar sombra, gradiente ou cor saturada.

## 9. Painéis (admin e empresa)

O mesmo Mural Sálvia, em modo de trabalho: a tarefa vem antes da expressão, a marca vive nos detalhes.

- **Tokens em `@theme`** (`src/app/globals.css`), viram utilities Tailwind:
  - `salvia-50…950` — ação e marca (`primary` = salvia-600, hover salvia-700; barra lateral = salvia-900, a Tinta).
  - `areia-50…950` — acento quente (avatares, realces; `accent` = areia-600).
  - `pedra-50…950` — neutros esverdeados (bordas pedra-200, texto de apoio pedra-600).
  - `red/amber/green/gray` do Tailwind redefinidos em tons suaves: continuam marcando erro, alerta e sucesso, sem saturação.
  - Semânticas: `surface` #FCFBF7 (cartões), `surface-alt` #F3F1EA (fundo, o Papel), `ink` (Tinta), `ink-muted`, `border`.
- **Tipografia:** Schibsted Grotesk em tudo. `text-h1` 2rem/800/-0.03em; `text-h2` 1.5rem/700; `text-h3` 1.25rem/700; corpo 0.875rem; `text-caption` 0.75rem/500 para metadados e selos.
- **Forma:** `rounded-pa-*` = 0 (cantos retos); `rounded-pa-full` só em avatar, selo de status e botões flutuantes.
- **Profundidade:** cartões planos com fio de 1px (`shadow-pa-sm` é nula). Sombra (`shadow-pa-lg/xl`, no tom da Tinta) só no que flutua: modal, menu, toast.
- **Barra lateral:** fundo Tinta; item ativo com fundo translúcido, texto sálvia clara e régua sálvia de 3px à esquerda; logo sempre em cor cheia.
- **Botões:** primário sálvia com texto branco, semibold, sem crescer no hover (só um leve afundar no clique).
- **Tema escuro:** só redefine as semânticas (`surface` pedra-800, fundo pedra-900, texto pedra-50/400); a barra lateral é igual nos dois temas.
- **Contraste:** todos os pares de texto passam AA (menor 4.69:1).
