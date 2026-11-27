# Design Agent Rules — "Adobe Creative White"

> **Diretriz Mestre Obrigatória**: Este documento define o Design System, a engenharia de animações e os padrões WebGL/Three.js do **Portfólio Ivan Gomes — Ecossistema Adobe**.

---

## 1. Design System "Adobe Creative White"
- **Fundo Principal**: Branco Gelo (`bg-[#FAFAFC]`) e Superfícies em Branco Puro (`#FFFFFF`).
- **Textos Principais**: Grafite Profundo (`#111115`) e Cinza Editorial (`#52525B`).
- **Acentos Oficiais Adobe Creative Cloud**:
  - **Photoshop Cyan (`#31A8FF`)**: Design Gráfico, Galeria Cartas 3D e Agulha CTI.
  - **Premiere Magenta (`#EA77FF`)**: Edição de Vídeo em Modo Teatro e Linha Guia Vertical de Scroll.
  - **After Effects Purple (`#9999FF`)**: Composição VFX, Lookdev e Palco WebGL 3D.
  - **Audition Teal (`#00E4B5`)**: Sonoplastia e Engenharia de Áudio.
- **Tipografia**:
  - **Headings (`font-display`)**: `Outfit` (pesos 600, 700, 800, 900) para títulos de alto impacto.
  - **Body (`font-sans`)**: `Inter` (pesos 300, 400, 500, 600, 700) para leitura limpa e interface.
  - **Sem fontes monoespaçadas antigas**: Toda a interface utiliza exclusivamente `Outfit` e `Inter`.

---

## 2. Engenharia do Trifold 3D (`TrifoldScrubSection.jsx`)
- **Pinned Scroll Track (`300vh`)**:
  - Container pai com `height: 300vh` e `position: relative`.
  - Container filho com `position: sticky`, `top: 0`, `height: 100vh`, `width: 100%` e `overflow: visible` (proibido `overflow-hidden` para que as folhas jamais sejam cortadas ao abrir ou girar).
- **Scroll Scrubbing**:
  - `useScroll({ target: trackRef })` captura `scrollYProgress` (`0` a `1`) ao longo dos `300vh` e injeta diretamente na variável `progress` do render loop do Three.js, controlando a abertura das dobradiças (`hingeLeft.rotation.y` e `hingeRight.rotation.y`), a curvatura física do papel (`applyBend`) e o alinhamento de inclinação em tempo real.

---

## 3. Experiências Interativas na Vitrine (`Home.jsx`)
- **Hero Impactante**: Título gigante `"Portfólio Ivan Gomes"` em `Outfit` revelado via máscara (`overflow-hidden` / `clip-path`) de baixo para cima.
- **Timeline Premiere (Guia Visual)**: Linha vertical contínua no fundo da página que se preenche com **Premiere Magenta (`#EA77FF`)** ao longo do scroll do usuário, acompanhada por uma agulha de tempo.
- **Vídeos em Modo Teatro**: Player de vídeo nativo/embed ocupando a largura total da janela (`w-full aspect-video`) sem bordas laterais restritivas.
- **Comparador VFX (Agulha CTI After Effects)**: Handle customizado no `ReactCompareSlider` idêntico ao Current Time Indicator (CTI) do After Effects/Premiere — linha vertical `#31A8FF` com cabeçote poligonal pentagonal `#31A8FF` no topo.
- **Galeria de Design — Efeito "Cartas 3D"**:
  - Container com `perspective: 1200px`.
  - Cartas sobrepostas no eixo Z e inclinadas inicialmente (`rotateY: 25deg`), que se abrem horizontalmente em leque e ficam frontais (`rotateY: 0deg`) sincronizadas ao `useScroll`.
