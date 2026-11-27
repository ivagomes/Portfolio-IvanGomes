import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider';
import { collection, getDocs, onSnapshot } from 'firebase/firestore';
import {
  ArrowUpRight,
  Box,
  Disc,
  Eye,
  Film,
  Image,
  Layers,
  Lock,
  Maximize2,
  Play,
  Scissors,
  SlidersVertical,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { db, isFirebaseConfigured } from '../config/firebase';
import {
  getLocalCollections,
  INITIAL_PORTFOLIO_DATA,
  parseVideoEmbed,
} from '../utils/nleStore';
import { AudioDeckCard } from '../components/AudioDeckCard';
import { TrifoldScrubSection } from '../components/TrifoldScrubSection';

/* --- 1. AGULHA CTI (CURRENT TIME INDICATOR) DO AFTER EFFECTS / PREMIERE --- */
const AfterEffectsCTIHandle = () => (
  <div className="relative h-full flex flex-col items-center pointer-events-none select-none">
    {/* Cabeçote Poligonal Azul #31A8FF idêntico ao CTI do After Effects */}
    <div className="-mt-1 drop-shadow-[0_4px_10px_rgba(49,168,255,0.55)]">
      <svg width="28" height="32" viewBox="0 0 28 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon
          points="2,2 26,2 26,17 14,30 2,17"
          fill="#31A8FF"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line x1="14" y1="7" x2="14" y2="19" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>

    {/* Linha Vertical Azul #31A8FF da Agulha de Tempo */}
    <div className="w-[2.5px] flex-1 bg-[#31A8FF] shadow-[0_0_14px_rgba(49,168,255,0.85)]" />

    {/* Grip central sutil na agulha */}
    <div className="absolute top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#31A8FF] border-2 border-white shadow-lg flex items-center justify-center">
      <div className="flex items-center gap-0.5">
        <span className="w-0.5 h-3 bg-white rounded-full" />
        <span className="w-0.5 h-3 bg-white rounded-full" />
      </div>
    </div>
  </div>
);

/* --- 2. GALERIA DE DESIGN — EFEITO "CARTAS 3D" (Leque com perspective: 1200px e rotateY: 25deg -> 0deg) --- */
const DesignCards3DFan = ({ cards, onSelectDesign }) => {
  const fanRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: fanRef,
    offset: ['start 90%', 'center 48%'],
  });

  const smoothFan = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 22,
    restDelta: 0.001,
  });

  // Rotação Y de 25deg (inclinadas) para 0deg (de frente)
  const rotateY = useTransform(smoothFan, [0, 1], [25, 0]);
  // Rotação X sutil para reforçar profundidade tridimensional
  const rotateX = useTransform(smoothFan, [0, 1], [8, 0]);
  // Progresso de abertura horizontal do leque (0 = sobrepostas no centro, 1 = abertas)
  const spreadProgress = useTransform(smoothFan, [0, 1], [0, 1]);

  return (
    <div
      ref={fanRef}
      style={{ perspective: '1200px' }}
      className="relative w-full py-8"
    >
      <div
        style={{ transformStyle: 'preserve-3d' }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
      >
        {cards.map((design, idx) => {
          const total = Math.min(cards.length, 3);
          const colIdx = idx % 3;
          const centerOffset = (total - 1) / 2 - colIdx; // +1 (esq), 0 (centro), -1 (dir)

          return (
            <FanCardItem
              key={design.id || idx}
              design={design}
              idx={idx}
              centerOffset={centerOffset}
              rotateY={rotateY}
              rotateX={rotateX}
              spreadProgress={spreadProgress}
              onSelectDesign={onSelectDesign}
            />
          );
        })}
      </div>
    </div>
  );
};

const FanCardItem = ({
  design,
  idx,
  centerOffset,
  rotateY,
  rotateX,
  spreadProgress,
  onSelectDesign,
}) => {
  // Quando spreadProgress = 0, as cartas ficam deslocadas para o centro e empilhadas em Z.
  // Quando spreadProgress = 1, elas se abrem horizontalmente (x = 0, z = 0, rotateZ = 0).
  const translateX = useTransform(spreadProgress, [0, 1], [centerOffset * 130, 0]);
  const translateZ = useTransform(spreadProgress, [0, 1], [-idx * 45, 0]);
  const rotateZ = useTransform(spreadProgress, [0, 1], [-centerOffset * 7, 0]);
  const opacity = useTransform(spreadProgress, [0, 0.35, 1], [0.75, 1, 1]);

  const extraImagesCount = Array.isArray(design.images) ? design.images.length : 1;

  return (
    <motion.div
      style={{
        x: translateX,
        z: translateZ,
        rotateY,
        rotateX,
        rotateZ,
        opacity,
        transformStyle: 'preserve-3d',
      }}
      whileHover={{ y: -10, scale: 1.02 }}
      transition={{ duration: 0.35 }}
      onClick={() => onSelectDesign(design)}
      className="bg-white border border-[#E4E4EC] hover:border-[#31A8FF] rounded-3xl shadow-studio hover:shadow-studio-hover overflow-hidden cursor-pointer flex flex-col justify-between group"
    >
      <div className="px-5 py-3.5 border-b border-[#E4E4EC] bg-[#FAFAFC] flex items-center justify-between text-xs font-semibold text-[#52525B]">
        <span className="font-display font-bold text-[#111115]">
          CARTA 3D #{String(idx + 1).padStart(2, '0')}
        </span>
        <span className="px-3 py-0.5 rounded-full bg-[#31A8FF]/15 text-[#0974c2] font-bold">
          {design.category || 'PHOTOSHOP ART'}
        </span>
      </div>

      <div className="relative aspect-[4/5] bg-[#F3F4F8] overflow-hidden">
        <img
          src={design.imageUrl}
          alt={design.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
        />
        {extraImagesCount > 1 && (
          <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[#111115]/80 text-white text-xs font-bold backdrop-blur-md">
            {extraImagesCount} lâminas
          </div>
        )}
        <div className="absolute inset-0 bg-[#111115]/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
          <span className="rounded-full bg-white text-[#111115] text-xs font-bold px-5 py-2.5 flex items-center gap-2 shadow-xl">
            <Maximize2 className="w-3.5 h-3.5 text-[#31A8FF]" />
            <span>Abrir Carta 3D</span>
          </span>
        </div>
      </div>

      <div className="p-5 border-t border-[#E4E4EC] flex items-center justify-between gap-3 bg-white">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-extrabold text-[#111115] truncate">
            {design.title}
          </h3>
          <p className="text-xs text-[#52525B] mt-0.5">
            {design.dimensions || '300 DPI // Adobe RGB'}
          </p>
        </div>
        <span className="w-10 h-10 rounded-2xl border border-[#E4E4EC] group-hover:border-[#31A8FF] group-hover:bg-[#31A8FF] group-hover:text-white flex items-center justify-center text-[#52525B] transition-colors shrink-0">
          <Eye className="w-4 h-4" />
        </span>
      </div>
    </motion.div>
  );
};

export const Home = () => {
  const [data, setData] = useState(INITIAL_PORTFOLIO_DATA);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [activeVfxIndex, setActiveVfxIndex] = useState(0);
  const [selectedDesign, setSelectedDesign] = useState(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  // Timeline Premiere (Guia Visual Vertical que se preenche com Magenta #EA77FF ao longo do scroll)
  const { scrollYProgress } = useScroll();
  const smoothTimelineProgress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 26,
    restDelta: 0.001,
  });
  const premiereLineHeight = useTransform(smoothTimelineProgress, [0, 1], ['0%', '100%']);

  useEffect(() => {
    const syncData = (remoteData = {}) => {
      const local = getLocalCollections();
      const videos = [...(remoteData.videos || []), ...(local.videos || [])];
      const vfx_projects = [...(remoteData.vfx_projects || []), ...(local.vfx_projects || [])];
      const audio_tracks = [...(remoteData.audio_tracks || []), ...(local.audio_tracks || [])];
      const designs = [...(remoteData.designs || []), ...(local.designs || [])];
      const interactive_3d = [
        ...(remoteData.interactive_3d || []),
        ...(local.interactive_3d || []),
      ];

      setData({
        videos: videos.length > 0 ? videos : INITIAL_PORTFOLIO_DATA.videos,
        vfx_projects: vfx_projects.length > 0 ? vfx_projects : INITIAL_PORTFOLIO_DATA.vfx_projects,
        audio_tracks: audio_tracks.length > 0 ? audio_tracks : INITIAL_PORTFOLIO_DATA.audio_tracks,
        designs: designs.length > 0 ? designs : INITIAL_PORTFOLIO_DATA.designs,
        interactive_3d:
          interactive_3d.length > 0 ? interactive_3d : INITIAL_PORTFOLIO_DATA.interactive_3d,
      });
    };

    syncData();
    const handleLocalUpdate = () => syncData();
    window.addEventListener('nle-local-store-updated', handleLocalUpdate);

    if (!isFirebaseConfigured) {
      return () => window.removeEventListener('nle-local-store-updated', handleLocalUpdate);
    }

    const remoteBuffer = {
      videos: [],
      vfx_projects: [],
      audio_tracks: [],
      designs: [],
      interactive_3d: [],
    };

    const collectionsToWatch = [
      'videos',
      'vfx_projects',
      'audio_tracks',
      'designs',
      'interactive_3d',
    ];

    const unsubscribers = collectionsToWatch.map((colName) =>
      onSnapshot(
        collection(db, colName),
        (snapshot) => {
          remoteBuffer[colName] = snapshot.docs.map((docSnap) => ({
            id: docSnap.id,
            ...docSnap.data(),
          }));
          syncData(remoteBuffer);
        },
        async () => {
          try {
            const snap = await getDocs(collection(db, colName));
            remoteBuffer[colName] = snap.docs.map((docSnap) => ({
              id: docSnap.id,
              ...docSnap.data(),
            }));
            syncData(remoteBuffer);
          } catch {}
        }
      )
    );

    return () => {
      window.removeEventListener('nle-local-store-updated', handleLocalUpdate);
      unsubscribers.forEach((unsub) => unsub && unsub());
    };
  }, []);

  const currentVideo = data.videos[activeVideoIndex] || data.videos[0];
  const currentVfx = data.vfx_projects[activeVfxIndex] || data.vfx_projects[0];
  const currentTrifold = data.interactive_3d?.[0] || INITIAL_PORTFOLIO_DATA.interactive_3d[0];
  const videoEmbed = parseVideoEmbed(currentVideo?.videoUrl);

  // Separa designs entre "Galeria Cartas 3D" e "Destaque Singular"
  const cards3dDesigns = data.designs.filter((d) => d.layoutType !== 'single_highlight');
  const singleHighlightDesigns = data.designs.filter((d) => d.layoutType === 'single_highlight');

  const openDesignModal = (design) => {
    setSelectedDesign(design);
    setActiveSlideIndex(0);
  };

  return (
    <div className="relative min-h-screen bg-[#FAFAFC] text-[#111115] font-sans flex flex-col selection:bg-[#31A8FF] selection:text-white">
      {/* TIMELINE PREMIERE (Guia Visual Vertical no fundo que se preenche com Magenta #EA77FF ao longo do scroll) */}
      <div className="pointer-events-none fixed top-0 bottom-0 left-6 lg:left-1/2 lg:-translate-x-1/2 z-0 w-[2px] bg-[#E4E4EC]/75">
        <motion.div
          style={{ height: premiereLineHeight }}
          className="w-full bg-gradient-to-b from-[#31A8FF] via-[#EA77FF] to-[#EA77FF] relative shadow-[0_0_16px_rgba(234,119,255,0.75)]"
        >
          {/* Cabeça da Agulha Premiere na ponta da linha */}
          <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#EA77FF] border-2 border-white shadow-[0_0_14px_rgba(234,119,255,1)]" />
        </motion.div>
      </div>

      {/* NAVBAR FLUTUANTE ADOBE CREATIVE WHITE */}
      <header className="sticky top-0 z-40 border-b border-[#E4E4EC]/80 bg-white/85 backdrop-blur-xl px-4 lg:px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#31A8FF]" />
              <span className="w-3 h-3 rounded-full bg-[#EA77FF]" />
              <span className="w-3 h-3 rounded-full bg-[#9999FF]" />
            </div>
            <span className="font-display text-lg font-black tracking-tight text-[#111115]">
              Portfólio Ivan Gomes
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-1.5 rounded-full border border-[#E4E4EC] bg-[#FAFAFC] p-1.5 text-xs font-semibold">
            <a
              href="#trifold-3d-stage"
              className="px-4 py-1.5 rounded-full text-[#111115] hover:bg-[#9999FF]/20 hover:text-[#4848d6] transition-colors"
            >
              Trifold 3D
            </a>
            <a
              href="#premiere-theater"
              className="px-4 py-1.5 rounded-full text-[#111115] hover:bg-[#EA77FF]/20 hover:text-[#a81ec4] transition-colors"
            >
              Modo Teatro
            </a>
            <a
              href="#vfx-compositor"
              className="px-4 py-1.5 rounded-full text-[#111115] hover:bg-[#9999FF]/20 hover:text-[#4848d6] transition-colors"
            >
              Comparador VFX
            </a>
            <a
              href="#design-cards-3d"
              className="px-4 py-1.5 rounded-full text-[#111115] hover:bg-[#31A8FF]/20 hover:text-[#0974c2] transition-colors"
            >
              Cartas 3D
            </a>
            <a
              href="#audition-sound"
              className="px-4 py-1.5 rounded-full text-[#111115] hover:bg-[#00E4B5]/20 hover:text-[#008a6e] transition-colors"
            >
              Sonoplastia
            </a>
          </nav>

          <Link
            to="/admin"
            className="rounded-full bg-[#111115] hover:bg-[#31A8FF] text-white text-xs font-bold px-5 py-2.5 flex items-center gap-2 transition-all shadow-sm"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Painel Admin</span>
          </Link>
        </div>
      </header>

      {/* HERO IMPACTANTE — TÍTULO GIGANTE "Portfólio Ivan Gomes" (Fonte Outfit) revelado via mask/clip-path de baixo para cima */}
      <section className="relative z-10 studio-grid-bg pt-20 pb-24 lg:pt-28 lg:pb-32 px-4 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col items-center text-center space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex flex-wrap items-center justify-center gap-2 px-5 py-2 rounded-full bg-white border border-[#E4E4EC] shadow-studio text-xs font-bold"
          >
            <span className="text-[#31A8FF]">Photoshop Cyan</span>
            <span className="text-[#D4D4E0]">•</span>
            <span className="text-[#EA77FF]">Premiere Magenta</span>
            <span className="text-[#D4D4E0]">•</span>
            <span className="text-[#9999FF]">After Effects Purple</span>
          </motion.div>

          {/* Mask / Clip-path Reveal de baixo para cima */}
          <div className="overflow-hidden py-2">
            <motion.h1
              initial={{ y: '105%', clipPath: 'inset(100% 0% 0% 0%)' }}
              animate={{ y: '0%', clipPath: 'inset(0% 0% 0% 0%)' }}
              transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-5xl sm:text-7xl lg:text-8xl xl:text-[6.5rem] font-black tracking-tight text-[#111115] leading-[1.02]"
            >
              Portfólio{' '}
              <span className="bg-gradient-to-r from-[#31A8FF] via-[#EA77FF] to-[#9999FF] bg-clip-text text-transparent">
                Ivan Gomes
              </span>
            </motion.h1>
          </div>

          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25 }}
            className="text-base sm:text-xl text-[#52525B] max-w-3xl leading-relaxed font-normal"
          >
            Direção de Arte, Composição VFX, Edição Não-Linear e Experiências 3D Interativas em
            WebGL construídas sob a estética limpa do Ecossistema Criativo Adobe.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.38 }}
            className="flex flex-wrap items-center justify-center gap-4 pt-2"
          >
            <a
              href="#trifold-3d-stage"
              className="px-8 py-4 rounded-full bg-[#111115] hover:bg-[#31A8FF] text-white font-display font-bold text-sm tracking-wide transition-all shadow-lg flex items-center gap-2.5"
            >
              <Box className="w-4 h-4" />
              <span>Explorar Trifold 3D</span>
            </a>
            <a
              href="#premiere-theater"
              className="px-8 py-4 rounded-full bg-white hover:border-[#EA77FF] text-[#111115] border border-[#E4E4EC] font-display font-bold text-sm tracking-wide transition-all shadow-studio flex items-center gap-2.5"
            >
              <Play className="w-4 h-4 text-[#EA77FF] fill-current" />
              <span>Assistir em Modo Teatro</span>
            </a>
          </motion.div>
        </div>
      </section>

      {/* PILAR 2: O TRIFOLD 3D (PINNED SCROLL 300VH & SCRUBBING SOLTO NA TELA SEM CORTES) */}
      <TrifoldScrubSection projectData={currentTrifold} />

      {/* PILAR 3: VÍDEOS EM MODO TEATRO (Largura total da janela w-full aspect-video, sem bordas laterais) */}
      <section id="premiere-theater" className="relative z-10 py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#EA77FF]/15 border border-[#EA77FF]/40 text-xs font-bold text-[#a81ec4]">
              <Scissors className="w-3.5 h-3.5" />
              <span>PREMIERE PRO // MODO TEATRO FULL-BLEED</span>
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-[#111115]">
              Edição &amp; Cinema Digital em Tela Cheia
            </h2>
          </div>

          {/* Seletor Rápido de Sequências */}
          <div className="flex flex-wrap gap-2">
            {data.videos.map((vid, idx) => {
              const isActive = idx === activeVideoIndex;
              return (
                <button
                  key={vid.id || idx}
                  type="button"
                  onClick={() => setActiveVideoIndex(idx)}
                  className={`px-4 py-2.5 rounded-full text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-[#EA77FF] text-white shadow-md shadow-[#EA77FF]/30'
                      : 'bg-white border border-[#E4E4EC] text-[#52525B] hover:border-[#EA77FF]'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')} • {vid.title.split('//')[0].trim()}
                </button>
              );
            })}
          </div>
        </div>

        {/* Container Full-Width Modo Teatro (w-full aspect-video sem bordas laterais) */}
        <div className="w-full aspect-video bg-[#111115] relative overflow-hidden shadow-2xl">
          {videoEmbed.type === 'iframe' ? (
            <iframe
              key={videoEmbed.src}
              src={videoEmbed.src}
              title={currentVideo?.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <video
              key={videoEmbed.src}
              src={videoEmbed.src}
              controls
              playsInline
              preload="metadata"
              className="w-full h-full object-cover"
            />
          )}
        </div>

        {/* Barra de Metadados da Sequência abaixo do Modo Teatro */}
        <div className="max-w-7xl mx-auto px-4 lg:px-8 mt-8">
          <div className="bg-white border border-[#E4E4EC] rounded-3xl p-6 lg:p-8 shadow-studio flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <div className="flex items-center gap-3 text-xs font-bold text-[#a81ec4]">
                <span className="px-3 py-1 rounded-full bg-[#EA77FF]/15">
                  {currentVideo?.category || 'MASTER CUT'}
                </span>
                <span>{currentVideo?.codec || 'ProRes 4444 XQ'}</span>
              </div>
              <h3 className="font-display text-2xl font-extrabold text-[#111115]">
                {currentVideo?.title}
              </h3>
              <p className="text-sm sm:text-base text-[#52525B] leading-relaxed">
                {currentVideo?.description}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              {data.videos.map((vid, idx) => (
                <button
                  key={vid.id || idx}
                  type="button"
                  onClick={() => setActiveVideoIndex(idx)}
                  className={`px-4 py-3 rounded-2xl text-left border transition-all ${
                    idx === activeVideoIndex
                      ? 'border-[#EA77FF] bg-[#EA77FF]/10 text-[#111115]'
                      : 'border-[#E4E4EC] bg-[#FAFAFC] text-[#52525B] hover:border-[#EA77FF]'
                  }`}
                >
                  <div className="text-[10px] font-bold text-[#a81ec4]">
                    SEQ 0{idx + 1}
                  </div>
                  <div className="font-display text-xs font-bold truncate max-w-[140px]">
                    {vid.title}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PILAR 3: COMPARADOR VFX (AGULHA CTI AFTER EFFECTS #31A8FF) */}
      <section id="vfx-compositor" className="relative z-10 py-20 lg:py-28 px-4 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#9999FF]/20 border border-[#9999FF]/40 text-xs font-bold text-[#4848d6]">
                <Layers className="w-3.5 h-3.5" />
                <span>AFTER EFFECTS // COMPARADOR DE COMPOSIÇÃO VFX</span>
              </div>
              <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-[#111115]">
                Antes &amp; Depois com Agulha CTI
              </h2>
              <p className="text-base text-[#52525B] max-w-2xl">
                Arraste a agulha azul de tempo (Current Time Indicator) do After Effects para
                inspecionar a imagem bruta (Raw Plate) e a composição finalizada.
              </p>
            </div>

            {data.vfx_projects.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {data.vfx_projects.map((proj, idx) => (
                  <button
                    key={proj.id || idx}
                    type="button"
                    onClick={() => setActiveVfxIndex(idx)}
                    className={`px-4 py-2.5 rounded-full text-xs font-bold transition-all ${
                      idx === activeVfxIndex
                        ? 'bg-[#9999FF] text-[#111115] shadow-md'
                        : 'bg-white border border-[#E4E4EC] text-[#52525B] hover:border-[#9999FF]'
                    }`}
                  >
                    Shot 0{idx + 1} • {proj.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {currentVfx && (
            <div className="bg-white border border-[#E4E4EC] rounded-[2rem] shadow-studio overflow-hidden">
              {/* Régua Superior de Timeline do After Effects */}
              <div className="px-6 py-3.5 bg-[#FAFAFC] border-b border-[#E4E4EC] flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-[#52525B]">
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 rounded-full bg-[#31A8FF]/15 text-[#0974c2] font-bold">
                    CTI SCRUBBER ACTIVE
                  </span>
                  <span className="font-display font-bold text-[#111115]">
                    {currentVfx.title}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span>A: RAW LOG-C</span>
                  <span className="text-[#31A8FF] font-bold">B: FINAL VFX COMP</span>
                </div>
              </div>

              {/* ReactCompareSlider com Handle idêntico ao CTI (#31A8FF) */}
              <div className="relative aspect-video max-h-[640px] w-full overflow-hidden bg-[#111115]">
                <ReactCompareSlider
                  className="w-full h-full"
                  handle={<AfterEffectsCTIHandle />}
                  itemOne={
                    <ReactCompareSliderImage
                      src={currentVfx.rawImageUrl}
                      alt={`${currentVfx.title} - Raw Plate`}
                      style={{ objectFit: 'cover' }}
                    />
                  }
                  itemTwo={
                    <ReactCompareSliderImage
                      src={currentVfx.vfxImageUrl}
                      alt={`${currentVfx.title} - VFX Plate`}
                      style={{ objectFit: 'cover' }}
                    />
                  }
                />
                <div className="pointer-events-none absolute bottom-5 left-5 bg-white/90 backdrop-blur-md border border-[#E4E4EC] rounded-full px-4 py-1.5 text-xs font-bold text-[#111115] shadow-md">
                  Raw Plate (Sem Efeito)
                </div>
                <div className="pointer-events-none absolute bottom-5 right-5 bg-[#31A8FF] text-white rounded-full px-4 py-1.5 text-xs font-bold shadow-md">
                  Composição Final VFX
                </div>
              </div>

              <div className="p-6 lg:p-8 border-t border-[#E4E4EC] flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#4848d6] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>{currentVfx.nodes || 'After Effects & NukeX // ACEScct'}</span>
                  </div>
                  <p className="text-sm sm:text-base text-[#52525B]">
                    {currentVfx.description}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* PILAR 3: GALERIA DE DESIGN — EFEITO "CARTAS 3D" (Leque com perspective: 1200px e rotateY: 25deg -> 0deg) */}
      <section id="design-cards-3d" className="relative z-10 py-20 lg:py-28 px-4 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#31A8FF]/15 border border-[#31A8FF]/40 text-xs font-bold text-[#0974c2]">
                <Image className="w-3.5 h-3.5" />
                <span>PHOTOSHOP // GALERIA CARTAS 3D &amp; DESTAQUES</span>
              </div>
              <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-[#111115]">
                Direção de Arte &amp; Design Gráfico
              </h2>
              <p className="text-base text-[#52525B] max-w-2xl">
                Ao entrar na viewport, as cartas inclinadas no eixo Z abrem-se em um leque
                tridimensional interativo.
              </p>
            </div>
          </div>

          {/* Leque Tridimensional de Cartas 3D */}
          {cards3dDesigns.length > 0 && (
            <DesignCards3DFan
              cards={cards3dDesigns}
              onSelectDesign={openDesignModal}
            />
          )}

          {/* Projetos configurados como "Destaque Singular" */}
          {singleHighlightDesigns.length > 0 && (
            <div className="space-y-8 pt-6">
              <h3 className="font-display text-2xl font-extrabold text-[#111115]">
                Destaques Singulares
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {singleHighlightDesigns.map((design, idx) => (
                  <motion.div
                    key={design.id || idx}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    onClick={() => openDesignModal(design)}
                    className="bg-white border border-[#E4E4EC] hover:border-[#31A8FF] rounded-3xl shadow-studio overflow-hidden cursor-pointer grid grid-cols-1 sm:grid-cols-12 group transition-all"
                  >
                    <div className="sm:col-span-6 aspect-[4/5] bg-[#F3F4F8] overflow-hidden">
                      <img
                        src={design.imageUrl}
                        alt={design.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                    </div>
                    <div className="sm:col-span-6 p-6 lg:p-8 flex flex-col justify-between">
                      <div className="space-y-3">
                        <span className="inline-block px-3 py-1 rounded-full bg-[#9999FF]/20 text-[#4848d6] text-xs font-bold">
                          DESTAQUE SINGULAR
                        </span>
                        <h4 className="font-display text-2xl font-black text-[#111115]">
                          {design.title}
                        </h4>
                        <p className="text-sm text-[#52525B]">
                          {design.category} • {design.dimensions || 'Alta Resolução'}
                        </p>
                      </div>
                      <div className="pt-6 flex items-center gap-2 text-xs font-bold text-[#31A8FF]">
                        <span>Visualizar em Tela Cheia</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SONOPLASTIA & ÁUDIO (Audition Teal #00E4B5) */}
      <section id="audition-sound" className="relative z-10 py-20 lg:py-28 px-4 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#00E4B5]/15 border border-[#00E4B5]/40 text-xs font-bold text-[#008a6e]">
              <Volume2 className="w-3.5 h-3.5" />
              <span>AUDITION // SOUND DESIGN &amp; MASTERING</span>
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-[#111115]">
              Sonoplastia &amp; Engenharia Sonora
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {data.audio_tracks.map((track, idx) => (
              <AudioDeckCard key={track.id || idx} track={track} index={idx} />
            ))}
          </div>
        </div>
      </section>

      {/* MODAL LIGHTBOX DE DESIGN (Suporta múltiplas lâminas de "Galeria Cartas 3D") */}
      <AnimatePresence>
        {selectedDesign && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedDesign(null)}
            className="fixed inset-0 z-50 bg-[#111115]/70 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-4xl w-full bg-white border border-[#E4E4EC] rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-[#31A8FF]">
                    {selectedDesign.layoutType === 'single_highlight'
                      ? 'DESTAQUE SINGULAR'
                      : 'GALERIA CARTAS 3D'}
                  </span>
                  <h4 className="font-display text-lg font-black text-[#111115]">
                    {selectedDesign.title}
                  </h4>
                </div>
                <button
                  onClick={() => setSelectedDesign(null)}
                  className="px-4 py-2 rounded-full bg-[#F3F4F8] hover:bg-rose-500 hover:text-white text-xs font-bold text-[#52525B] flex items-center gap-1.5 transition-colors"
                >
                  <X className="w-4 h-4" />
                  <span>Fechar</span>
                </button>
              </div>

              <div className="p-6 bg-[#FAFAFC] flex flex-col items-center gap-4 max-h-[78vh] overflow-auto">
                {(() => {
                  const slides =
                    Array.isArray(selectedDesign.images) && selectedDesign.images.length > 0
                      ? selectedDesign.images
                      : [selectedDesign.imageUrl];
                  const currentImg = slides[activeSlideIndex] || selectedDesign.imageUrl;

                  return (
                    <>
                      <img
                        src={currentImg}
                        alt={selectedDesign.title}
                        className="max-h-[62vh] object-contain rounded-2xl border border-[#E4E4EC] shadow-md"
                      />
                      {slides.length > 1 && (
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                          {slides.map((imgUrl, sIdx) => (
                            <button
                              key={sIdx}
                              type="button"
                              onClick={() => setActiveSlideIndex(sIdx)}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                                sIdx === activeSlideIndex
                                  ? 'bg-[#31A8FF] border-[#31A8FF] text-white'
                                  : 'bg-white border-[#E4E4EC] text-[#52525B] hover:border-[#31A8FF]'
                              }`}
                            >
                              Carta #{sIdx + 1}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RODAPÉ ADOBE CREATIVE WHITE */}
      <footer className="relative z-10 bg-white border-t border-[#E4E4EC] px-4 lg:px-8 py-12 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#31A8FF]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#EA77FF]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#9999FF]" />
            </div>
            <span className="font-display text-lg font-black text-[#111115]">
              Portfólio Ivan Gomes — Ecossistema Criativo Adobe
            </span>
          </div>

          <div className="flex items-center gap-6 text-xs font-semibold text-[#52525B]">
            <span>Three.js • Framer Motion • Firebase</span>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-[#31A8FF] font-bold hover:underline"
            >
              <Disc className="w-3.5 h-3.5 text-[#EA77FF]" />
              <span>Acesso Operador</span>
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
