import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Maximize2, Volume2, X } from 'lucide-react';
import {
  BLOCK_TYPES,
  buildYouTubeEmbedUrl,
  getEmbedForSlot,
  getSlotThumbnail,
  isSlotFilled,
} from '../utils/videoBlocks';

const CROSSFADE = { duration: 0.65, ease: [0.16, 1, 0.3, 1] };

const VIGNETTE_MASK = {
  WebkitMaskImage: 'radial-gradient(ellipse, black 70%, transparent 100%)',
  maskImage: 'radial-gradient(ellipse, black 70%, transparent 100%)',
};

const useIsDesktop = () => {
  const query = '(min-width: 768px)';
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : true
  );
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = (e) => setIsDesktop(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
};

/** Placeholder elegante quando não há capa cadastrada (usado no bloco horizontal). */
const ThumbPlaceholder = ({ title }) => (
  <div className="absolute inset-0 z-20 pointer-events-none bg-gradient-to-br from-[#1b1b22] via-[#2a1730] to-[#14142a] flex items-end p-5">
    <span className="font-display text-white/80 text-sm font-bold line-clamp-2">{title}</span>
  </div>
);

/* ================================================================
 * FACADE (Usado pelo Bloco Horizontal 16:9)
 * ================================================================ */
const FacadeMedia = ({
  slot,
  showMedia,
  muted,
  videoRef,
  onPausedChange,
  objectFit = 'object-cover',
}) => {
  const embed = getEmbedForSlot(slot);
  const thumb = getSlotThumbnail(slot);
  const [mediaReady, setMediaReady] = useState(false);

  useEffect(() => {
    if (!showMedia) setMediaReady(false);
  }, [showMedia]);

  const youtubeSrc = embed.videoId
    ? buildYouTubeEmbedUrl(embed.videoId, { muted })
    : embed.src;

  return (
    <>
      {showMedia &&
        (embed.type === 'iframe' ? (
          <motion.iframe
            key={`${embed.videoId || embed.src}-${muted ? 'm' : 's'}`}
            src={youtubeSrc}
            title={slot.title || 'Vídeo YouTube'}
            onLoad={() => setTimeout(() => setMediaReady(true), 420)}
            initial={{ opacity: 0 }}
            animate={{ opacity: mediaReady ? 1 : 0 }}
            transition={CROSSFADE}
            className="absolute inset-0 z-10 w-full h-full border-0 pointer-events-none"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          />
        ) : (
          <motion.video
            ref={videoRef}
            src={embed.src}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            onLoadedData={() => setMediaReady(true)}
            onPause={() => onPausedChange?.(true)}
            onPlay={() => onPausedChange?.(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: mediaReady ? 1 : 0 }}
            transition={CROSSFADE}
            className={`absolute inset-0 z-10 w-full h-full ${objectFit}`}
          />
        ))}

      {thumb ? (
        <motion.img
          src={thumb}
          alt={slot.title || ''}
          loading="lazy"
          decoding="async"
          draggable={false}
          initial={false}
          animate={{ opacity: mediaReady && showMedia ? 0 : 1 }}
          transition={CROSSFADE}
          className={`pointer-events-none absolute inset-0 z-20 w-full h-full ${objectFit}`}
        />
      ) : (
        !(mediaReady && showMedia) && <ThumbPlaceholder title={slot.title} />
      )}
    </>
  );
};

/* ================================================================
 * 1. BLOCO VERTICAL (3 × 9:16) — Pinned Scroll 300vh, Retenção 0.6->1.0
 *    e Autoplay Imediato (Sem Facade) + Clique abre Modal Fullscreen
 * ================================================================ */
const VerticalDirectCard = ({
  slot,
  centerOffset,
  progress,
  isDesktop,
  onSelectModal,
}) => {
  const embed = getEmbedForSlot(slot);

  // Abertura das cartas ocorre de 0 a 0.6; de 0.6 até 1.0 permanecem alinhadas (margem de retenção)
  const x = useTransform(progress, [0, 0.6, 1], [`${centerOffset * 107}%`, '0%', '0%']);
  const rotateZ = useTransform(progress, [0, 0.6, 1], [-centerOffset * 6, 0, 0]);
  const rotateY = useTransform(progress, [0, 0.6, 1], [centerOffset * 14, 0, 0]);
  const z = useTransform(progress, [0, 0.6, 1], [-Math.abs(centerOffset) * 60, 0, 0]);
  const cardOpenScale = useTransform(progress, [0, 0.6, 1], [0.92, 1, 1]);

  // URL de autoplay imediato silencioso e em loop para o YouTube
  const immediateYoutubeSrc = embed.videoId
    ? `https://www.youtube.com/embed/${embed.videoId}?autoplay=1&mute=1&controls=0&playsinline=1&loop=1&modestbranding=1&rel=0&playlist=${embed.videoId}`
    : embed.src;

  return (
    <motion.div
      style={
        isDesktop
          ? {
              x,
              rotateZ,
              rotateY,
              z,
              scale: cardOpenScale,
              zIndex: 10 - Math.round(Math.abs(centerOffset) * 2),
            }
          : undefined
      }
      className="relative min-w-[78vw] sm:min-w-[280px] md:min-w-0 snap-center"
    >
      <div
        role="button"
        tabIndex={0}
        aria-label={`Assistir ${slot.title || 'vídeo'} com áudio em tela cheia`}
        onClick={() => onSelectModal(slot)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectModal(slot);
          }
        }}
        className="group bg-white border border-[#E4E4EC] hover:border-[#EA77FF] rounded-3xl shadow-studio hover:shadow-studio-hover overflow-hidden cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#EA77FF] transition-colors"
      >
        <div className="relative w-full aspect-[9/16] max-h-[68vh] bg-[#111115] overflow-hidden">
          {embed.type === 'iframe' ? (
            <iframe
              src={immediateYoutubeSrc}
              title={slot.title || 'Vídeo Vertical'}
              className="absolute inset-0 w-full h-full border-0 pointer-events-none"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            />
          ) : (
            <video
              src={embed.src}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
          )}

          {/* Indicador sutil de clique para expandir com som */}
          <div className="pointer-events-none absolute top-3 right-3 z-20 px-3 py-1.5 rounded-full bg-[#111115]/65 backdrop-blur-md text-white text-[11px] font-bold flex items-center gap-1.5 opacity-85 group-hover:opacity-100 group-hover:bg-[#EA77FF] transition-all">
            <Volume2 className="w-3.5 h-3.5" />
            <Maximize2 className="w-3 h-3" />
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-white border-t border-[#E4E4EC]">
          {slot.category && (
            <span className="text-[11px] font-bold text-[#a81ec4] uppercase tracking-wider">
              {slot.category}
            </span>
          )}
          <h3 className="font-display text-base sm:text-lg font-extrabold text-[#111115] mt-0.5 truncate">
            {slot.title}
          </h3>
          {slot.description && (
            <p className="text-xs text-[#52525B] mt-1 line-clamp-1">{slot.description}</p>
          )}
        </div>
      </div>
    </motion.div>
  );
};

const GRID_COLS = {
  1: 'flex justify-center items-center mx-auto max-w-[340px]',
  2: 'flex flex-col sm:flex-row justify-center items-center gap-6 mx-auto max-w-3xl',
  3: 'flex md:grid md:grid-cols-3 gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-4 md:pb-0 items-center',
};

const VerticalPinnedGrid = ({ block, onSelectModal }) => {
  const slots = block.slots.filter(isSlotFilled);
  const trackRef = useRef(null);
  const isDesktop = useIsDesktop();

  // Pinned Scroll: acompanha a rolagem de 0 a 1 ao longo dos 300vh do container pai
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });
  const progress = useSpring(scrollYProgress, {
    stiffness: 95,
    damping: 24,
    restDelta: 0.001,
  });

  if (slots.length === 0) return null;

  return (
    <div ref={trackRef} className="relative w-full h-[300vh]">
      <div
        style={{ perspective: '1400px' }}
        className="sticky top-0 h-screen w-full flex items-center justify-center overflow-visible z-10"
      >
        <div className="w-full max-w-5xl mx-auto px-4 lg:px-8 flex justify-center items-center">
          <div
            style={{ transformStyle: 'preserve-3d' }}
            className={`w-full ${GRID_COLS[slots.length] || GRID_COLS[3]}`}
          >
            {slots.map((slot, idx) => (
              <div
                key={slot.id}
                className={
                  slots.length === 1
                    ? 'w-full max-w-[340px] mx-auto'
                    : slots.length === 2
                    ? 'w-full max-w-[340px]'
                    : 'w-full'
                }
              >
                <VerticalDirectCard
                  slot={slot}
                  centerOffset={(slots.length - 1) / 2 - idx}
                  progress={progress}
                  isDesktop={isDesktop}
                  onSelectModal={onSelectModal}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================================================================
 * 2. MODAL EM PRIMEIRO PLANO (Fullscreen z-[9999] + Som Ativado + Controles)
 * ================================================================ */
const VerticalVideoModal = ({ slot, onClose }) => {
  if (!slot) return null;
  const embed = getEmbedForSlot(slot);

  const modalYoutubeSrc = embed.videoId
    ? `https://www.youtube.com/embed/${embed.videoId}?autoplay=1&mute=0&controls=1&playsinline=1&loop=1&modestbranding=1&rel=0&playlist=${embed.videoId}`
    : embed.src;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
    >
      {/* Botão X fixo no canto superior direito */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar vídeo"
        className="fixed top-5 right-5 z-[10000] w-12 h-12 rounded-full bg-white/15 hover:bg-white text-white hover:text-[#111115] border border-white/25 backdrop-blur-md flex items-center justify-center transition-all shadow-2xl"
      >
        <X className="w-6 h-6" />
      </button>

      <motion.div
        initial={{ scale: 0.92, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.92, opacity: 0, y: 16 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[420px] max-h-[90vh] flex flex-col bg-[#111115] border border-white/20 rounded-3xl overflow-hidden shadow-[0_32px_120px_rgba(0,0,0,0.85)]"
      >
        <div className="relative w-full aspect-[9/16] max-h-[78vh] bg-black">
          {embed.type === 'iframe' ? (
            <iframe
              key={`modal-${embed.videoId || embed.src}`}
              src={modalYoutubeSrc}
              title={slot.title || 'Vídeo em Tela Cheia'}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <video
              key={`modal-${embed.src}`}
              src={embed.src}
              autoPlay
              controls
              loop
              playsInline
              className="w-full h-full object-contain"
            />
          )}
        </div>

        {(slot.title || slot.description) && (
          <div className="p-4 sm:p-5 bg-white text-[#111115] flex items-center justify-between gap-3">
            <div className="min-w-0">
              {slot.category && (
                <span className="text-[10px] font-bold text-[#a81ec4] uppercase tracking-wider block">
                  {slot.category}
                </span>
              )}
              {slot.title && (
                <h4 className="font-display text-base font-extrabold truncate">{slot.title}</h4>
              )}
              {slot.description && (
                <p className="text-xs text-[#52525B] line-clamp-1 mt-0.5">{slot.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-full bg-[#F3F4F8] hover:bg-rose-500 hover:text-white text-xs font-bold text-[#111115] transition-colors shrink-0"
            >
              Fechar
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};

/* ================================================================
 * 3. BLOCO FAIXA CONTÍNUA DE ARTES (Triple Infinite Marquee — Imagens Puras 4:5,
 *    mask-image agressivo 20%-80% e loop contínuo 4x com translateX(-25%))
 * ================================================================ */
const MARQUEE_EDGE_MASK = {
  WebkitMaskImage:
    'linear-gradient(to right, transparent 0%, black 20%, black 80%, transparent 100%)',
  maskImage:
    'linear-gradient(to right, transparent 0%, black 20%, black 80%, transparent 100%)',
};

const rotateArray = (arr, offset) => {
  if (!arr.length) return [];
  const shift = offset % arr.length;
  return [...arr.slice(shift), ...arr.slice(0, shift)];
};

const InfiniteImageMarquee = ({ block }) => {
  // Lê `block.items` (array de URLs puras) ou `block.images` (objetos { url })
  const rawFromItems = Array.isArray(block?.items)
    ? block.items
        .map((it, idx) => {
          const url = typeof it === 'string' ? it.trim() : String(it?.url || '').trim();
          return url ? { id: `item-${idx}`, url } : null;
        })
        .filter(Boolean)
    : [];

  const rawFromImages = Array.isArray(block?.images)
    ? block.images
        .filter((img) => img && img.url && String(img.url).trim())
        .map((img, idx) => ({ id: img.id || `img-${idx}`, url: String(img.url).trim() }))
    : [];

  const rawImages = (rawFromItems.length > 0 ? rawFromItems : rawFromImages).slice(0, 10);

  if (rawImages.length === 0) return null;

  const baseSpeed = Math.min(60, Math.max(28, Number(block?.speedSeconds) || 38));

  // 3 linhas horizontais independentes; linha central com direção invertida e velocidade distinta
  const rows = [
    {
      id: 'row-top',
      items: rotateArray(rawImages, 0),
      reverse: false,
      duration: baseSpeed,
    },
    {
      id: 'row-middle',
      items: rotateArray([...rawImages].reverse(), 1),
      reverse: true,
      duration: Math.round(baseSpeed * 1.18),
    },
    {
      id: 'row-bottom',
      items: rotateArray(rawImages, 2),
      reverse: false,
      duration: Math.round(baseSpeed * 0.92),
    },
  ];

  return (
    <div
      style={MARQUEE_EDGE_MASK}
      className="relative z-10 w-full py-6 space-y-6 sm:space-y-8 overflow-hidden select-none"
    >
      {rows.map((row) => {
        // Garante que 1 ciclo já preencha toda a largura da tela antes de quadruplicar para translateX(-25%)
        const minCycleLength = Math.max(5, row.items.length);
        const repeatCount = Math.ceil(minCycleLength / row.items.length);
        const singleCycle = Array.from({ length: repeatCount }, () => row.items).flat();

        // Quadruplica o ciclo ([...items, ...items, ...items, ...items]) para translateX(0) -> translateX(-25%) sem buracos
        const tickerTrack = [
          ...singleCycle,
          ...singleCycle,
          ...singleCycle,
          ...singleCycle,
        ];

        return (
          <div key={row.id} className="w-full overflow-hidden">
            <div
              className={`flex w-max items-center ${
                row.reverse ? 'animate-marquee-ticker-reverse' : 'animate-marquee-ticker'
              }`}
              style={{ '--marquee-duration': `${row.duration}s` }}
            >
              {tickerTrack.map((img, idx) => (
                <img
                  key={`${row.id}-${img.id || 'art'}-${idx}`}
                  src={img.url}
                  alt=""
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  className="aspect-[4/5] h-[400px] sm:h-[500px] w-auto object-cover rounded-xl shrink-0 mr-6 sm:mr-8"
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ================================================================
 * BLOCO HORIZONTAL (16:9) — largura total + Facade + Vignette
 * ================================================================ */
const HorizontalFacadeBlock = ({ block }) => {
  const slot = block.slots[0];
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const inView = useInView(containerRef, { amount: 0.4 });
  const [showMedia, setShowMedia] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (!inView) {
      setShowMedia(false);
      setIsPaused(false);
      return undefined;
    }
    const t = setTimeout(() => setShowMedia(true), 260);
    return () => clearTimeout(t);
  }, [inView]);

  if (!isSlotFilled(slot)) return null;
  const embed = getEmbedForSlot(slot);

  const handleTogglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 w-full"
    >
      <div
        ref={containerRef}
        onClick={embed.type === 'direct' ? handleTogglePlay : undefined}
        style={VIGNETTE_MASK}
        className={`relative w-full aspect-video bg-[#111115] overflow-hidden select-none ${
          embed.type === 'direct' ? 'cursor-pointer' : ''
        }`}
      >
        <FacadeMedia
          slot={slot}
          showMedia={showMedia}
          muted
          videoRef={videoRef}
          onPausedChange={setIsPaused}
        />

        <AnimatePresence>
          {isPaused && showMedia && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
            >
              <div className="w-16 h-16 rounded-full bg-white/85 backdrop-blur-md shadow-xl flex items-center justify-center">
                <div className="w-0 h-0 border-y-[10px] border-y-transparent border-l-[16px] border-l-[#111115] ml-1" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {(slot.title || slot.description) && (
        <div className="max-w-4xl mx-auto px-4 lg:px-8 mt-6 text-center space-y-1.5">
          {slot.category && (
            <span className="text-xs font-bold text-[#a81ec4] uppercase tracking-wider">
              {slot.category}
            </span>
          )}
          {slot.title && (
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111115]">
              {slot.title}
            </h3>
          )}
          {slot.description && (
            <p className="text-sm sm:text-base text-[#52525B] leading-relaxed">
              {slot.description}
            </p>
          )}
        </div>
      )}
    </motion.div>
  );
};

/* ================================================================
 * RENDERIZADOR DO BLOCK ENGINE
 * Alimenta o Triple Infinite Marquee EXCLUSIVAMENTE a partir do bloco
 * cujo `type === 'ImageMarquee'` (sem vazamento de Design/Destaque).
 * ================================================================ */
export const VideoBlocksShowcase = ({ blocks = [], marqueeBlock = null }) => {
  const [modalSlot, setModalSlot] = useState(null);

  useEffect(() => {
    if (!modalSlot) return undefined;
    const onKey = (e) => e.key === 'Escape' && setModalSlot(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalSlot]);

  const resolvedBlocks = useMemo(() => {
    const list = Array.isArray(blocks) ? [...blocks] : [];

    // Se existe o bloco dedicado `portfolio_blocks/image_marquee` (type === 'ImageMarquee'),
    // ele é a fonte exclusiva do Triple Infinite Marquee (posicionado antes do Vídeo Horizontal).
    if (marqueeBlock && marqueeBlock.type === BLOCK_TYPES.IMAGE_MARQUEE) {
      const hasItems =
        (Array.isArray(marqueeBlock.items) && marqueeBlock.items.length > 0) ||
        (Array.isArray(marqueeBlock.images) && marqueeBlock.images.length > 0);

      const withoutLegacyMarquee = list.filter((b) => b?.type !== BLOCK_TYPES.IMAGE_MARQUEE);
      if (!hasItems) return withoutLegacyMarquee;

      const firstHorizontalIdx = withoutLegacyMarquee.findIndex(
        (b) => b?.type === BLOCK_TYPES.HORIZONTAL
      );
      if (firstHorizontalIdx === -1) {
        return [...withoutLegacyMarquee, marqueeBlock];
      }
      const next = [...withoutLegacyMarquee];
      next.splice(firstHorizontalIdx, 0, marqueeBlock);
      return next;
    }

    return list;
  }, [blocks, marqueeBlock]);

  return (
    <div className="relative space-y-20 lg:space-y-28">
      {resolvedBlocks.map((block) => {
        if (block.type === BLOCK_TYPES.VERTICAL_GRID) {
          return (
            <VerticalPinnedGrid
              key={block.id}
              block={block}
              onSelectModal={(slot) => setModalSlot(slot)}
            />
          );
        }
        if (block.type === BLOCK_TYPES.IMAGE_MARQUEE) {
          return <InfiniteImageMarquee key={block.id} block={block} />;
        }
        return <HorizontalFacadeBlock key={block.id} block={block} />;
      })}

      {/* Modal Fullscreen (z-[9999]) com áudio ativado (mute=0) e controles visíveis */}
      <AnimatePresence>
        {modalSlot && (
          <VerticalVideoModal
            key={modalSlot.id}
            slot={modalSlot}
            onClose={() => setModalSlot(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default VideoBlocksShowcase;
