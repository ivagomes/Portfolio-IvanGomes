# Design Agent Rules — "Tech Studio Fluido"

> **Diretriz Mestre Obrigatória**: Este documento define a identidade visual, arquitetura de animações e padrões de UI/UX para todas as páginas, componentes e atualizações futuras deste portfólio audiovisual, VFX e 3D.

---

## 1. Estética e Conceito Visual: "Tech Studio Fluido"
- **Fim do visual 100% escuro genérico**: O layout simula uma workstation editorial e de pós-produção limpa, luminosa, tátil e fluida, inspirada em interfaces modernas de direção de arte e engenharia criativa.
- **Superfícies e Profundidade**: Cartões com bordas sutis (`#E4E4EE`), sombras difusas suaves (`0 20px 50px rgba(17, 17, 21, 0.06)`), cantos arredondados precisos (`rounded-2xl` / `rounded-3xl`) combinados com metadados técnicos monoespaçados (`JetBrains Mono`).
- **Continuidade Fluida**: As seções não possuem cortes abruptos; são conectadas por linhas guias vetoriais (`SVG Path Draw` animado no scroll), tipografia cinética e transições orgânicas de espaço.

---

## 2. Paleta de Cores Oficial

### Fundos & Superfícies
- **Fundo Global**: Branco Tecnológico / Cinza Gelo (`#FAFAFC` a `#FFFFFF`).
- **Superfícies Secundárias / Painéis**: Branco Puro (`#FFFFFF`) e Cinza Studio (`#F3F4F8`).
- **Bordas e Divisores**: Cinza Estrutural (`#E4E4EC`).

### Tipografia & Contrastes
- **Texto Principal / Títulos**: Grafite Profundo (`#111115`).
- **Texto Secundário / Técnico**: Cinza Técnico (`#52525B`).
- **Metadados / Timecodes**: Cinza Neutro (`#71717A`).

### Acento Global de UI
- **Ações Principais / CTAs / Links Ativos**: Azul Vibrante / Elétrico (`#0055FF`) com hover em `#0044CC`.

### Cores por Categoria (Ecossistema Adobe Creative Cloud)
1. **Design Gráfico & Key Art (Photoshop Cyan)**:
   - Cor Principal: `#31A8FF`
   - Fundo Suave / Badge: `rgba(49, 168, 255, 0.12)`
2. **Edição de Vídeo & Motion (Premiere Magenta)**:
   - Cor Principal: `#EA77FF`
   - Fundo Suave / Badge: `rgba(234, 119, 255, 0.12)`
3. **VFX Compositing & 3D Interativo (After Effects Purple)**:
   - Cor Principal: `#9999FF`
   - Fundo Suave / Badge: `rgba(153, 153, 255, 0.14)`
4. **Sonoplastia & Engenharia de Áudio (Audition Green/Teal)**:
   - Cor Principal: `#00E4B5`
   - Fundo Suave / Badge: `rgba(0, 228, 181, 0.12)`

---

## 3. Arquitetura de Animações (Referência Técnica: Beevrac)
- **Uso Massivo de Framer Motion**:
  - `useScroll`, `useTransform`, `useSpring` para animações contínuas acopladas ao scroll (`scrub`).
  - `staggerChildren` para revelação sequencial de palavras, linhas e cards.
- **Mask Text Reveal & Text Cut**:
  - Títulos de alto impacto divididos em palavras/linhas com máscara (`overflow-hidden`) que emergem verticalmente (`y: "100%" -> "0%"`) ou preenchem via `clip-path` sincronizado ao scroll.
- **SVG Path Draw Contínuo**:
  - Traçado vetorial orgânico conectando o Hero ao palco 3D e às seções do portfólio via `pathLength` controlado por `useScroll`.
- **Surgimento de Mídia (Fade + Scale-Up + Parallax)**:
  - Imagens, players e cards entram na viewport com `opacity: 0 -> 1`, `scale: 0.94 -> 1` e leve deslocamento parallax vertical.

---

## 4. Regras do Palco 3D (Trifold Interativo Three.js)
- **Transparência Total**: `WebGLRenderer({ antialias: true, alpha: true })` flutuando diretamente sobre o fundo `#FAFAFC` sem caixas pretas.
- **Scroll Livre na Página**: `enableZoom = false` e `enablePan = false` no `OrbitControls` (ou remoção total de interceptação de `wheel`) para jamais bloquear a rolagem vertical da página.
- **Interação Direta**: Arraste horizontal abre/fecha as abas do panfleto Trifold com curvatura física dos vértices (`applyBend`), além do botão **"Girar"** para inspecionar frente e verso.
- **Scroll Tilt 45° -> 0°**: Ao entrar na seção, o grupo 3D inicia inclinado em perspectiva isométrica (~45° / `Math.PI / 4`) e rotaciona suavemente conforme o usuário rola a página até ficar frontal (`0°`) para leitura, preservando o volume 3D e sombras suaves.
