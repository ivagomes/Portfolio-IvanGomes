import React, { useEffect, useRef, useState } from 'react';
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
  Eye,
  Maximize2,
  X,
} from 'lucide-react';
import { db, isFirebaseConfigured } from '../config/firebase';
import {
  getLocalCollections,
  INITIAL_PORTFOLIO_DATA,
  isVerticalVideoItem,
  parseVideoEmbed,
  sortByOrder,
} from '../utils/nleStore';
import { AudioDeckCard } from '../components/AudioDeckCard';
import { TrifoldScrubSection } from '../components/TrifoldScrubSection';

/* --- 1. AGULHA DE COMPARAÇÃO VFX (Estilo CTI After Effects #31A8FF) --- */
const AfterEffectsCTIHandle = () => (
  <div className="relative h-full flex flex-col items-center pointer-events-none select-none">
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

    <div className="w-[2.5px] flex-1 bg-[#31A8FF] shadow-[0_0_14px_rgba(49,168,255,0.85)]" />

    <div className="absolute top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#31A8FF] border-2 border-white shadow-lg flex items-center justify-center">
      <div className="flex items-center gap-0.5">
        <span className="w-0.5 h-3 bg-white rounded-full" />
        <span className="w-0.5 h-3 bg-white rounded-full" />
      </div>
    </div>
  </div>
);

/* --- 2. GALERIA DE DESIGN — LEQUE 3D ISOMÉTRICO (Sem rótulos técnicos) --- */
const DesignIsometricFan = ({ cards, onSelectDesign }) => {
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

  const rotateY = useTransform(smoothFan, [0, 1], [25, 0]);
  const rotateX = useTransform(smoothFan, [0, 1], [8, 0]);
  const spreadProgress = useTransform(smoothFan, [0, 1], [0, 1]);

  return (
    <div
      ref={fanRef}
      style={{ perspective: '1200px' }}
      className="relative w-full py-6"
    >
      <div
        style={{ transformStyle: 'preserve-3d' }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
      >
        {cards.map((design, idx) => {
          const total = Math.min(cards.length, 3);
          const colIdx = idx % 3;
          const centerOffset = (total - 1) / 2 - colIdx;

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
      <div className="relative aspect-[4/5] bg-[#F3F4F8] overflow-hidden">
        <img
          src={design.imageUrl}
          alt={design.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
        />
        {extraImagesCount > 1 && (
          <div className="absolute top-3.5 right-3.5 px-3 py-1 rounded-full bg-[#111115]/80 text-white text-xs font-bold backdrop-blur-md">
            +{extraImagesCount - 1} imagens
          </div>
        )}
        <div className="absolute inset-0 bg-[#111115]/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
          <span className="rounded-full bg-white text-[#111115] text-xs font-bold px-5 py-2.5 flex items-center gap-2 shadow-xl">
            <Maximize2 className="w-3.5 h-3.5 text-[#31A8FF]" />
            <span>Ampliar Arte</span>
          </span>
        </div>
      </div>

      <div className="p-5 border-t border-[#E4E4EC] flex items-center justify-between gap-3 bg-white">
        <div className="min-w-0">
          <span className="text-[11px] font-bold text-[#31A8FF] uppercase tracking-wider">
            {design.category || 'Direção de Arte'}
          </span>
          <h3 className="font-display text-lg font-extrabold text-[#111115] truncate mt-0.5">
            {design.title}
          </h3>
        </div>
        <span className="w-10 h-10 rounded-2xl border border-[#E4E4EC] group-hover:border-[#31A8FF] group-hover:bg-[#31A8FF] group-hover:text-white flex items-center justify-center text-[#52525B] transition-colors shrink-0">
          <Eye className="w-4 h-4" />
        </span>
      </div>
    </motion.div>
  );
};

/* --- 3. VÍDEO HORIZONTAL (16:9) — Autoplay Silencioso, Sem Controles, Vignette Esfumaçado e Clique Pausa/Retoma --- */
const HorizontalCinemaVideo = ({ videoUrl, title }) => {
  const videoRef = useRef(null);
  const [isPaused, setIsPaused] = useState(false);
  const embed = parseVideoEmbed(videoUrl);

  const handleTogglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().then(() => setIsPaused(false)).catch(() => {});
    } else {
      el.pause();
      setIsPaused(true);
    }
  };

  const getCleanIframeSrc = () => {
    if (embed.platform === 'youtube' || embed.platform === 'youtube_shorts') {
      const sep = embed.src.includes('?') ? '&' : '?';
      return `${embed.src}${sep}autoplay=1&mute=1&controls=0&playsinline=1`;
    }
    if (embed.platform === 'vimeo') {
      const sep = embed.src.includes('?') ? '&' : '?';
      return `${embed.src}${sep}autoplay=1&muted=1&background=1`;
    }
    return embed.src;
  };

  return (
    <div
      onClick={embed.type === 'direct' ? handleTogglePlay : undefined}
      className={`relative w-full aspect-video bg-[#FAFAFC] overflow-hidden select-none ${
        embed.type === 'direct' ? 'cursor-pointer' : ''
      }`}
    >
      {embed.type === 'iframe' ? (
        <iframe
          key={embed.src}
          src={getCleanIframeSrc()}
          title={title}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <video
          ref={videoRef}
          key={embed.src}
          src={embed.src}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="w-full h-full object-cover"
        />
      )}

      {/* Efeito de degradê esfumaçado (vignette) nas bordas para fundir suavemente com #FAFAFC */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(to bottom, #FAFAFC 0%, rgba(250,250,252,0) 14%, rgba(250,250,252,0) 86%, #FAFAFC 100%), linear-gradient(to right, #FAFAFC 0%, rgba(250,250,252,0) 10%, rgba(250,250,252,0) 90%, #FAFAFC 100%)',
          boxShadow: 'inset 0 0 90px 24px #FAFAFC',
        }}
      />

      {/* Indicador mínimo apenas quando pausado pelo clique */}
      <AnimatePresence>
        {isPaused && embed.type === 'direct' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="w-16 h-16 rounded-full bg-white/85 backdrop-blur-md shadow-xl flex items-center justify-center">
              <div className="w-0 h-0 border-y-[10px] border-y-transparent border-l-[16px] border-l-[#111115] ml-1" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* --- 4. DECK DE VÍDEOS VERTICAIS (9:16) — Empilhados no centro -> Espalham no Scroll + Pop 3D + Som + Dimmer --- */
const VerticalVideosDeck = ({ videos, activeVideoId, onToggleActive }) => {
  const deckRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: deckRef,
    offset: ['start 92%', 'center 48%'],
  });

  const smoothDeck = useSpring(scrollYProgress, {
    stiffness: 95,
    damping: 24,
    restDelta: 0.001,
  });

  const spreadProgress = useTransform(smoothDeck, [0, 1], [0, 1]);

  return (
    <div
      ref={deckRef}
      style={{ perspective: '1200px' }}
      className="max-w-7xl mx-auto px-4 lg:px-8 mb-16"
    >
      <div
        style={{ transformStyle: 'preserve-3d' }}
        className="flex md:grid md:grid-cols-3 gap-6 overflow-x-auto md:overflow-visible pb-4 md:pb-0 snap-x snap-mandatory"
      >
        {videos.map((vid, idx) => {
          const totalInRow = Math.min(videos.length, 3);
          const colIdx = idx % 3;
          const centerOffset = (totalInRow - 1) / 2 - colIdx;

          return (
            <VerticalDeckCard
              key={vid.id || idx}
              vid={vid}
              idx={idx}
              centerOffset={centerOffset}
              spreadProgress={spreadProgress}
              isFocused={activeVideoId === vid.id}
              onToggleFocus={() => onToggleActive(vid.id)}
            />
          );
        })}
      </div>
    </div>
  );
};

const VerticalDeckCard = ({
  vid,
  idx,
  centerOffset,
  spreadProgress,
  isFocused,
  onToggleFocus,
}) => {
  const videoRef = useRef(null);
  const embed = parseVideoEmbed(vid.videoUrl);

  const translateX = useTransform(spreadProgress, [0, 1], [centerOffset * 220, 0]);
  const translateZ = useTransform(spreadProgress, [0, 1], [-idx * 40, 0]);
  const rotateZ = useTransform(spreadProgress, [0, 1], [-centerOffset * 6, 0]);
  const rotateY = useTransform(spreadProgress, [0, 1], [centerOffset * 12, 0]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (isFocused) {
      el.muted = false;
      el.volume = 1;
      el.play().catch(() => {});
    } else {
      el.muted = true;
    }
  }, [isFocused]);

  return (
    <motion.div
      style={{
        x: translateX,
        z: translateZ,
        rotateZ,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
      animate={{
        scale: isFocused ? 1.07 : 1,
        y: isFocused ? -8 : 0,
      }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      onClick={onToggleFocus}
      className={`min-w-[82vw] sm:min-w-[320px] md:min-w-0 snap-center bg-white border rounded-3xl overflow-hidden flex flex-col justify-between cursor-pointer transition-shadow ${
        isFocused
          ? 'relative z-50 border-[#EA77FF] shadow-[0_32px_90px_rgba(0,0,0,0.45)]'
          : 'relative z-10 border-[#E4E4EC] shadow-studio hover:border-[#EA77FF]/60'
      }`}
    >
      <div className="w-full aspect-[9/16] bg-[#111115] relative overflow-hidden">
        {embed.type === 'iframe' ? (
          <iframe
            key={`${embed.src}-${isFocused ? 'sound' : 'muted'}`}
            src={`${embed.src}${embed.src.includes('?') ? '&' : '?'}autoplay=1&mute=${
              isFocused ? 0 : 1
            }`}
            title={vid.title}
            className="w-full h-full border-0 pointer-events-none"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <video
            ref={videoRef}
            key={embed.src}
            src={embed.src}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            className="w-full h-full object-cover"
          />
        )}
      </div>
      <div className="p-5 bg-white border-t border-[#E4E4EC]">
        <span className="text-[11px] font-bold text-[#a81ec4] uppercase tracking-wider">
          {vid.category || 'Reels'}
        </span>
        <h3 className="font-display text-lg font-extrabold text-[#111115] mt-0.5 truncate">
          {vid.title}
        </h3>
        {vid.description && (
          <p className="text-xs text-[#52525B] mt-1 line-clamp-2">{vid.description}</p>
        )}
      </div>
    </motion.div>
  );
};

export const Home = () => {
  const [data, setData] = useState(INITIAL_PORTFOLIO_DATA);
  const [activeHorizontalIndex, setActiveHorizontalIndex] = useState(0);
  const [activeVerticalId, setActiveVerticalId] = useState(null);
  const [activeVfxIndex, setActiveVfxIndex] = useState(0);
  const [selectedDesign, setSelectedDesign] = useState(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  // Linha Guia Vertical Magenta ao longo do scroll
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
        videos: videos.length > 0 ? sortByOrder(videos) : INITIAL_PORTFOLIO_DATA.videos,
        vfx_projects:
          vfx_projects.length > 0
            ? sortByOrder(vfx_projects)
            : INITIAL_PORTFOLIO_DATA.vfx_projects,
        audio_tracks:
          audio_tracks.length > 0
            ? sortByOrder(audio_tracks)
            : INITIAL_PORTFOLIO_DATA.audio_tracks,
        designs:
          designs.length > 0 ? sortByOrder(designs) : INITIAL_PORTFOLIO_DATA.designs,
        interactive_3d:
          interactive_3d.length > 0
            ? sortByOrder(interactive_3d)
            : INITIAL_PORTFOLIO_DATA.interactive_3d,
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

  // Separação dinâmica de Vídeos: Linha 1 (Verticais 9:16) e Linha 2 (Horizontais 16:9)
  const verticalVideos = data.videos.filter((v) => isVerticalVideoItem(v));
  const horizontalVideos = data.videos.filter((v) => !isVerticalVideoItem(v));
  const activeHorizontalVideo =
    horizontalVideos[activeHorizontalIndex] || horizontalVideos[0] || data.videos[0];

  const currentVfx = data.vfx_projects[activeVfxIndex] || data.vfx_projects[0];
  const currentTrifold = data.interactive_3d?.[0] || INITIAL_PORTFOLIO_DATA.interactive_3d[0];

  // Separação de Designs
  const fanDesigns = data.designs.filter((d) => d.layoutType !== 'single_highlight');
  const singleHighlightDesigns = data.designs.filter((d) => d.layoutType === 'single_highlight');

  const openDesignModal = (design) => {
    setSelectedDesign(design);
    setActiveSlideIndex(0);
  };

  return (
    <div className="relative min-h-screen bg-[#FAFAFC] text-[#111115] font-sans flex flex-col selection:bg-[#31A8FF] selection:text-white">
      {/* LINHA GUIA VERTICAL SUTIL NO FUNDO */}
      <div className="pointer-events-none fixed top-0 bottom-0 left-6 lg:left-1/2 lg:-translate-x-1/2 z-0 w-[2px] bg-[#E4E4EC]/65">
        <motion.div
          style={{ height: premiereLineHeight }}
          className="w-full bg-gradient-to-b from-[#31A8FF] via-[#EA77FF] to-[#EA77FF] relative shadow-[0_0_14px_rgba(234,119,255,0.65)]"
        >
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#EA77FF] border-2 border-white shadow-[0_0_12px_rgba(234,119,255,1)]" />
        </motion.div>
      </div>

      {/* PILAR 1: NAVBAR PÚBLICA LIMPA (Apenas "Design", "Vídeos", "VFX" e "Áudio", sem link para /admin) */}
      <header className="sticky top-0 z-40 border-b border-[#E4E4EC]/80 bg-white/85 backdrop-blur-xl px-4 lg:px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#31A8FF]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#EA77FF]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#9999FF]" />
            </div>
            <span className="font-display text-lg font-black tracking-tight text-[#111115]">
              Ivan Gomes
            </span>
          </a>

          <nav className="flex items-center gap-1 sm:gap-2 rounded-full border border-[#E4E4EC] bg-[#FAFAFC] p-1.5 text-xs sm:text-sm font-semibold">
            <a
              href="#design"
              className="px-3.5 sm:px-5 py-1.5 rounded-full text-[#111115] hover:bg-[#31A8FF]/15 hover:text-[#0974c2] transition-colors"
            >
              Design
            </a>
            <a
              href="#videos"
              className="px-3.5 sm:px-5 py-1.5 rounded-full text-[#111115] hover:bg-[#EA77FF]/15 hover:text-[#a81ec4] transition-colors"
            >
              Vídeos
            </a>
            <a
              href="#vfx"
              className="px-3.5 sm:px-5 py-1.5 rounded-full text-[#111115] hover:bg-[#9999FF]/20 hover:text-[#4848d6] transition-colors"
            >
              VFX
            </a>
            <a
              href="#audio"
              className="px-3.5 sm:px-5 py-1.5 rounded-full text-[#111115] hover:bg-[#00E4B5]/15 hover:text-[#008a6e] transition-colors"
            >
              Áudio
            </a>
          </nav>
        </div>
      </header>

      {/* HERO LIMPO — Sem jargões técnicos */}
      <section className="relative z-10 studio-grid-bg pt-20 pb-20 lg:pt-28 lg:pb-24 px-4 lg:px-8">
        <div className="max-w-6xl mx-auto flex flex-col items-center text-center space-y-6">
          <div className="overflow-hidden py-2">
            <motion.h1
              initial={{ y: '105%', clipPath: 'inset(100% 0% 0% 0%)' }}
              animate={{ y: '0%', clipPath: 'inset(0% 0% 0% 0%)' }}
              transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-5xl sm:text-7xl lg:text-8xl font-black tracking-tight text-[#111115] leading-[1.03]"
            >
              Portfólio{' '}
              <span className="bg-gradient-to-r from-[#31A8FF] via-[#EA77FF] to-[#9999FF] bg-clip-text text-transparent">
                Ivan Gomes
              </span>
            </motion.h1>
          </div>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="text-base sm:text-xl text-[#52525B] max-w-2xl leading-relaxed font-normal"
          >
            Direção de arte, produção audiovisual, efeitos visuais e design sonoro.
          </motion.p>
        </div>
      </section>

      {/* PILAR 4: TRIFOLD 3D (Separação Vertical: Texto no topo + Canvas 3D livre logo abaixo com Pinned Scroll) */}
      <TrifoldScrubSection projectData={currentTrifold} />

      {/* PILAR 3: GALERIA DE CRIATIVOS ("Design" sem nomenclatura técnica) */}
      <section id="design" className="relative z-10 py-20 lg:py-28 px-4 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="space-y-3 text-center md:text-left">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#31A8FF]/15 text-[#0974c2] text-xs font-bold uppercase tracking-wider">
              Identidade &amp; Criação
            </span>
            <h2 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-[#111115]">
              Design
            </h2>
            <p className="text-base text-[#52525B] max-w-2xl">
              Projetos gráficos, campanhas visuais e direção criativa para marcas e eventos.
            </p>
          </div>

          {/* Conjunto de Artes com abertura 3D isométrica em leque no scroll */}
          {fanDesigns.length > 0 && (
            <DesignIsometricFan
              cards={fanDesigns}
              onSelectDesign={openDesignModal}
            />
          )}

          {/* Destaques Individuais */}
          {singleHighlightDesigns.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-4">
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
                      <span className="inline-block px-3 py-1 rounded-full bg-[#31A8FF]/15 text-[#0974c2] text-xs font-bold">
                        {design.category || 'Design'}
                      </span>
                      <h3 className="font-display text-2xl font-black text-[#111115]">
                        {design.title}
                      </h3>
                      {design.dimensions && (
                        <p className="text-sm text-[#52525B]">{design.dimensions}</p>
                      )}
                    </div>
                    <div className="pt-6 flex items-center gap-2 text-xs font-bold text-[#31A8FF]">
                      <span>Ampliar Projeto</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* PILAR 2: LAYOUT DE VÍDEO DINÂMICO (MASONRY INTELIGENTE: Linha 1 Verticais 9:16 em 3 colunas + Linha 2 Horizontais 16:9 w-full) */}
      <section id="videos" className="relative z-10 py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 mb-12 space-y-3 text-center md:text-left">
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#EA77FF]/15 text-[#a81ec4] text-xs font-bold uppercase tracking-wider">
            Produção Audiovisual
          </span>
          <h2 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-[#111115]">
            Vídeos
          </h2>
          <p className="text-base text-[#52525B] max-w-2xl">
            Edição rítmica, narrativas visuais e produções para múltiplas telas.
          </p>
        </div>

        {/* LINHA 1: VÍDEOS VERTICAIS (9:16 — Deck de Cartas no Scroll + Pop 3D + Áudio + Dimmer ao Clicar) */}
        {verticalVideos.length > 0 && (
          <VerticalVideosDeck
            videos={verticalVideos}
            activeVideoId={activeVerticalId}
            onToggleActive={(id) =>
              setActiveVerticalId((prev) => (prev === id ? null : id))
            }
          />
        )}

        {/* Dimmer sutil no fundo ao focar um vídeo vertical 9:16 */}
        <AnimatePresence>
          {activeVerticalId && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveVerticalId(null)}
              className="fixed inset-0 z-40 bg-[#111115]/60 backdrop-blur-[3px]"
            />
          )}
        </AnimatePresence>

        {/* LINHA 2: VÍDEOS HORIZONTAIS (16:9) em Autoplay Silencioso, Sem Controles, Vignette Esfumaçado e Clique Pausa/Retoma */}
        {horizontalVideos.length > 0 && (
          <div className="w-full space-y-8">
            {horizontalVideos.length > 1 && (
              <div className="max-w-7xl mx-auto px-4 lg:px-8 flex flex-wrap items-center gap-2.5">
                {horizontalVideos.map((vid, idx) => {
                  const isActive = idx === activeHorizontalIndex;
                  return (
                    <button
                      key={vid.id || idx}
                      type="button"
                      onClick={() => setActiveHorizontalIndex(idx)}
                      className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all ${
                        isActive
                          ? 'bg-[#EA77FF] text-white shadow-md shadow-[#EA77FF]/25'
                          : 'bg-white border border-[#E4E4EC] text-[#52525B] hover:border-[#EA77FF]'
                      }`}
                    >
                      {vid.title}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Player 16:9 de Ponta a Ponta com Vignette Esfumaçado */}
            {activeHorizontalVideo && (
              <>
                <HorizontalCinemaVideo
                  videoUrl={activeHorizontalVideo.videoUrl}
                  title={activeHorizontalVideo.title}
                />

                <div className="max-w-7xl mx-auto px-4 lg:px-8">
                  <div className="bg-white border border-[#E4E4EC] rounded-3xl p-6 lg:p-8 shadow-studio flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-1.5 max-w-3xl">
                      <span className="text-xs font-bold text-[#a81ec4] uppercase tracking-wider">
                        {activeHorizontalVideo.category || 'Filme'}
                      </span>
                      <h3 className="font-display text-2xl font-extrabold text-[#111115]">
                        {activeHorizontalVideo.title}
                      </h3>
                      <p className="text-sm sm:text-base text-[#52525B] leading-relaxed">
                        {activeHorizontalVideo.description}
                      </p>
                    </div>

                    {horizontalVideos.length > 1 && (
                      <div className="flex flex-wrap gap-2 shrink-0">
                        {horizontalVideos.map((vid, idx) => (
                          <button
                            key={vid.id || idx}
                            type="button"
                            onClick={() => setActiveHorizontalIndex(idx)}
                            className={`px-4 py-2.5 rounded-2xl text-left border transition-all ${
                              idx === activeHorizontalIndex
                                ? 'border-[#EA77FF] bg-[#EA77FF]/10 text-[#111115]'
                                : 'border-[#E4E4EC] bg-[#FAFAFC] text-[#52525B] hover:border-[#EA77FF]'
                            }`}
                          >
                            <div className="font-display text-xs font-bold truncate max-w-[150px]">
                              {vid.title}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* SEÇÃO VFX — Antes e Depois Limpo com Agulha Azul #31A8FF */}
      <section id="vfx" className="relative z-10 py-20 lg:py-28 px-4 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#9999FF]/20 text-[#4848d6] text-xs font-bold uppercase tracking-wider">
                Pós-Produção &amp; Composição
              </span>
              <h2 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-[#111115]">
                VFX
              </h2>
              <p className="text-base text-[#52525B] max-w-2xl">
                Deslize o marcador central para comparar a gravação original e o resultado
                finalizado.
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
                    {proj.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {currentVfx && (
            <div className="bg-white border border-[#E4E4EC] rounded-[2rem] shadow-studio overflow-hidden">
              <div className="relative aspect-video max-h-[640px] w-full overflow-hidden bg-[#111115]">
                <ReactCompareSlider
                  className="w-full h-full"
                  handle={<AfterEffectsCTIHandle />}
                  itemOne={
                    <ReactCompareSliderImage
                      src={currentVfx.rawImageUrl}
                      alt={`${currentVfx.title} - Antes`}
                      style={{ objectFit: 'cover' }}
                    />
                  }
                  itemTwo={
                    <ReactCompareSliderImage
                      src={currentVfx.vfxImageUrl}
                      alt={`${currentVfx.title} - Depois`}
                      style={{ objectFit: 'cover' }}
                    />
                  }
                />
                <div className="pointer-events-none absolute bottom-5 left-5 bg-white/90 backdrop-blur-md border border-[#E4E4EC] rounded-full px-4 py-1.5 text-xs font-bold text-[#111115] shadow-md">
                  Antes
                </div>
                <div className="pointer-events-none absolute bottom-5 right-5 bg-[#31A8FF] text-white rounded-full px-4 py-1.5 text-xs font-bold shadow-md">
                  Depois
                </div>
              </div>

              <div className="p-6 lg:p-8 border-t border-[#E4E4EC]">
                <h3 className="font-display text-xl font-extrabold text-[#111115]">
                  {currentVfx.title}
                </h3>
                <p className="text-sm sm:text-base text-[#52525B] mt-1">
                  {currentVfx.description}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SEÇÃO ÁUDIO */}
      <section id="audio" className="relative z-10 py-20 lg:py-28 px-4 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="space-y-3">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#00E4B5]/15 text-[#008a6e] text-xs font-bold uppercase tracking-wider">
              Ambientação &amp; Mixagem
            </span>
            <h2 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-[#111115]">
              Áudio
            </h2>
            <p className="text-base text-[#52525B] max-w-2xl">
              Desenho sonoro, efeitos e trilhas produzidas sob medida.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {data.audio_tracks.map((track, idx) => (
              <AudioDeckCard key={track.id || idx} track={track} index={idx} />
            ))}
          </div>
        </div>
      </section>

      {/* MODAL DE VISUALIZAÇÃO DE DESIGN */}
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
                    {selectedDesign.category || 'Design'}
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
                          {slides.map((_, sIdx) => (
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
                              Imagem {sIdx + 1}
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

      {/* RODAPÉ PÚBLICO LIMPO (Sem link para /admin ou /login) */}
      <footer className="relative z-10 bg-white border-t border-[#E4E4EC] px-4 lg:px-8 py-10 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#31A8FF]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#EA77FF]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#9999FF]" />
            </div>
            <span className="font-display text-base font-black text-[#111115]">
              Portfólio Ivan Gomes
            </span>
          </div>

          <p className="text-xs text-[#52525B]">
            © {new Date().getFullYear()} Ivan Gomes. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
};
