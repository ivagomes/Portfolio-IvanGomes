import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import {
  BLOCK_TYPES,
  buildYouTubeEmbedUrl,
  extractMarqueeImagesFromDesigns,
  getEmbedForSlot,
  getSlotThumbnail,
  isSlotFilled,
} from '../utils/videoBlocks';

/* Thresholds com histerese: capas viram iframe/vídeo quando o deck alinha e o scroll assenta. */
const ALIGN_ON = 0.93;
const ALIGN_OFF = 0.82;
const SCROLL_SETTLE_MS = 180;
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

/** Placeholder elegante quando não há capa cadastrada. */
const ThumbPlaceholder = ({ title }) => (
  <div className="absolute inset-0 z-20 pointer-events-none bg-gradient-to-br from-[#1b1b22] via-[#2a1730] to-[#14142a] flex items-end p-5">
    <span className="font-display text-white/80 text-sm font-bold line-clamp-2">{title}</span>
  </div>
);

/* ================================================================
 * FACADE — capa (hqdefault.jpg) na frente → fade-in revelando o
 * <iframe> do YouTube (ou <video>) por trás quando o scroll assenta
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
      {/* Camada de mídia por trás da capa (só existe no DOM após a animação assentar) */}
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

      {/* Capa estática (hqdefault.jpg ou upload) que conduz toda a coreografia de scroll */}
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
 * BLOCO VERTICAL (3 × 9:16) — Deck de Cartas guiado pelo scroll
 * ================================================================ */
const VerticalFacadeCard = ({
  slot,
  centerOffset,
  progress,
  isDesktop,
  showMedia,
  isFocused,
  onToggleFocus,
}) => {
  const videoRef = useRef(null);
  const x = useTransform(progress, [0, 1], [`${centerOffset * 107}%`, '0%']);
  const rotateZ = useTransform(progress, [0, 1], [-centerOffset * 6, 0]);
  const rotateY = useTransform(progress, [0, 1], [centerOffset * 14, 0]);
  const z = useTransform(progress, [0, 1], [-Math.abs(centerOffset) * 60, 0]);
  const scale = useTransform(progress, [0, 1], [0.92, 1]);

  // Áudio: só o card em foco toca com som.
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !isFocused;
    if (isFocused) {
      el.volume = 1;
      el.play().catch(() => {});
    }
  }, [isFocused, showMedia]);

  return (
    <motion.div
      style={
        isDesktop
          ? { x, rotateZ, rotateY, z, scale, zIndex: 10 - Math.round(Math.abs(centerOffset) * 2) }
          : undefined
      }
      className="relative min-w-[78vw] sm:min-w-[300px] md:min-w-0 snap-center"
    >
      <motion.div
        role="button"
        tabIndex={0}
        aria-pressed={isFocused}
        aria-label={slot.title || 'Vídeo'}
        onClick={onToggleFocus}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleFocus();
          }
        }}
        animate={{ scale: isFocused ? 1.05 : 1, y: isFocused ? -6 : 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className={`bg-white border rounded-3xl overflow-hidden cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#EA77FF] transition-shadow ${
          isFocused
            ? 'border-[#EA77FF] shadow-[0_32px_90px_rgba(0,0,0,0.45)]'
            : 'border-[#E4E4EC] shadow-studio hover:border-[#EA77FF]/60'
        }`}
      >
        <div className="relative w-full aspect-[9/16] bg-[#111115] overflow-hidden">
          <FacadeMedia
            slot={slot}
            showMedia={showMedia}
            muted={!isFocused}
            videoRef={videoRef}
          />

          {showMedia && (
            <span className="pointer-events-none absolute top-3 right-3 z-30 w-8 h-8 rounded-full bg-[#111115]/55 backdrop-blur-md flex items-center justify-center text-white">
              {isFocused ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </span>
          )}
        </div>

        <div className="p-5 bg-white border-t border-[#E4E4EC]">
          {slot.category && (
            <span className="text-[11px] font-bold text-[#a81ec4] uppercase tracking-wider">
              {slot.category}
            </span>
          )}
          <h3 className="font-display text-lg font-extrabold text-[#111115] mt-0.5 truncate">
            {slot.title}
          </h3>
          {slot.description && (
            <p className="text-xs text-[#52525B] mt-1 line-clamp-2">{slot.description}</p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

const GRID_COLS = {
  1: 'md:grid-cols-1 md:max-w-sm md:mx-auto',
  2: 'md:grid-cols-2 md:max-w-3xl md:mx-auto',
  3: 'md:grid-cols-3',
};

const VerticalFacadeGrid = ({ block, focusedId, onToggleFocus }) => {
  const slots = block.slots.filter(isSlotFilled);
  const containerRef = useRef(null);
  const settleTimerRef = useRef(null);
  const isDesktop = useIsDesktop();
  const inView = useInView(containerRef, { amount: 0.35 });
  const [settled, setSettled] = useState(false);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 85%', 'center 55%'],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 24, restDelta: 0.001 });

  const scheduleSettleCheck = (val) => {
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    if (val >= ALIGN_ON) {
      settleTimerRef.current = setTimeout(() => {
        setSettled(true);
      }, SCROLL_SETTLE_MS);
    } else if (val < ALIGN_OFF) {
      setSettled(false);
    }
  };

  // GATILHO DE TROCA: somente quando as 3 cartas estão alinhadas E o scroll/animação parar.
  useMotionValueEvent(progress, 'change', (v) => {
    if (!isDesktop) return;
    scheduleSettleCheck(v);
  });

  useEffect(() => {
    if (isDesktop) {
      scheduleSettleCheck(progress.get());
      const onWindowScroll = () => {
        if (progress.get() >= ALIGN_ON) {
          scheduleSettleCheck(progress.get());
        }
      };
      window.addEventListener('scroll', onWindowScroll, { passive: true });
      return () => {
        window.removeEventListener('scroll', onWindowScroll);
        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      };
    }
    if (!inView) {
      setSettled(false);
      return undefined;
    }
    const t = setTimeout(() => setSettled(true), SCROLL_SETTLE_MS);
    return () => clearTimeout(t);
  }, [isDesktop, inView, progress]);

  if (slots.length === 0) return null;
  const hasFocus = slots.some((s) => s.id === focusedId);

  return (
    <div
      ref={containerRef}
      style={{ perspective: '1400px' }}
      className={`relative ${hasFocus ? 'z-50' : 'z-10'} max-w-6xl mx-auto px-4 lg:px-8`}
    >
      <div
        style={{ transformStyle: 'preserve-3d' }}
        className={`flex md:grid ${GRID_COLS[slots.length]} gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-4 md:pb-0`}
      >
        {slots.map((slot, idx) => (
          <VerticalFacadeCard
            key={slot.id}
            slot={slot}
            centerOffset={(slots.length - 1) / 2 - idx}
            progress={progress}
            isDesktop={isDesktop}
            showMedia={settled || focusedId === slot.id}
            isFocused={focusedId === slot.id}
            onToggleFocus={() => onToggleFocus(slot.id)}
          />
        ))}
      </div>
    </div>
  );
};

/* ================================================================
 * BLOCO FAIXA CONTÍNUA DE ARTES (ImageMarquee — Infinite CSS Ticker)
 * ================================================================ */
const InfiniteImageMarquee = ({ block }) => {
  const rawImages = Array.isArray(block?.images)
    ? block.images.filter((img) => img && img.url).slice(0, 10)
    : [];

  if (rawImages.length === 0) return null;

  // Garante largura suficiente antes de duplicar [originais + cópia exata à direita]
  const baseImages =
    rawImages.length >= 5
      ? rawImages
      : Array.from({ length: Math.ceil(6 / rawImages.length) }, () => rawImages).flat();

  // Duplicação estrita: array original + cópia exata logo à direita para translateX(0) -> translateX(-50%)
  const tickerTrack = [...baseImages, ...baseImages];
  const durationSec = Math.min(45, Math.max(18, Number(block?.speedSeconds) || 26));

  return (
    <div className="relative z-10 w-full py-4 overflow-hidden select-none">
      {/* Esfumaçado sutil nas laterais da faixa para fusão com #FAFAFC */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-28 z-20"
        style={{
          background: 'linear-gradient(to right, #FAFAFC 0%, rgba(250,250,252,0) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-28 z-20"
        style={{
          background: 'linear-gradient(to left, #FAFAFC 0%, rgba(250,250,252,0) 100%)',
        }}
      />

      <div
        className="flex w-max animate-marquee-ticker"
        style={{ '--marquee-duration': `${durationSec}s` }}
      >
        {tickerTrack.map((img, idx) => (
          <div key={`${img.id || 'art'}-${idx}`} className="shrink-0 pr-5 sm:pr-6">
            <div className="h-56 sm:h-64 lg:h-72 aspect-[4/5] rounded-3xl overflow-hidden bg-white border border-[#E4E4EC] shadow-studio group">
              <img
                src={img.url}
                alt={img.title || `Arte ${(idx % rawImages.length) + 1}`}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
          </div>
        ))}
      </div>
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

  // Carrega a capa primeiro; só monta o vídeo quando o bloco está de fato na tela e o scroll assenta.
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
 * Garante que o bloco ImageMarquee apareça ANTES do Vídeo Horizontal.
 * ================================================================ */
export const VideoBlocksShowcase = ({ blocks = [], fallbackDesigns = [] }) => {
  const [focusedId, setFocusedId] = useState(null);

  useEffect(() => {
    if (!focusedId) return undefined;
    const onKey = (e) => e.key === 'Escape' && setFocusedId(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusedId]);

  const toggleFocus = (id) => setFocusedId((prev) => (prev === id ? null : id));

  const resolvedBlocks = useMemo(() => {
    const list = Array.isArray(blocks) ? [...blocks] : [];
    const hasMarqueeWithImages = list.some(
      (b) => b?.type === BLOCK_TYPES.IMAGE_MARQUEE && Array.isArray(b.images) && b.images.length > 0
    );

    if (hasMarqueeWithImages) {
      return list;
    }

    // Caso ainda não haja um ImageMarquee populado nos blocos salvos, injeta a faixa de artes ANTES do primeiro Vídeo Horizontal
    const fallbackImages = extractMarqueeImagesFromDesigns(fallbackDesigns);
    if (fallbackImages.length === 0) return list;

    const marqueeBlock = {
      id: 'auto-marquee-before-horizontal',
      type: BLOCK_TYPES.IMAGE_MARQUEE,
      title: 'Faixa Contínua de Artes',
      speedSeconds: 26,
      images: fallbackImages,
      slots: [],
    };

    const filtered = list.filter((b) => b?.type !== BLOCK_TYPES.IMAGE_MARQUEE);
    const firstHorizontalIdx = filtered.findIndex((b) => b?.type === BLOCK_TYPES.HORIZONTAL);
    if (firstHorizontalIdx === -1) {
      return [...filtered, marqueeBlock];
    }
    const next = [...filtered];
    next.splice(firstHorizontalIdx, 0, marqueeBlock);
    return next;
  }, [blocks, fallbackDesigns]);

  return (
    <div className="relative space-y-20 lg:space-y-28">
      {resolvedBlocks.map((block) => {
        if (block.type === BLOCK_TYPES.VERTICAL_GRID) {
          return (
            <VerticalFacadeGrid
              key={block.id}
              block={block}
              focusedId={focusedId}
              onToggleFocus={toggleFocus}
            />
          );
        }
        if (block.type === BLOCK_TYPES.IMAGE_MARQUEE) {
          return <InfiniteImageMarquee key={block.id} block={block} />;
        }
        return <HorizontalFacadeBlock key={block.id} block={block} />;
      })}

      {/* Dimmer de foco para os vídeos verticais */}
      <AnimatePresence>
        {focusedId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFocusedId(null)}
            className="fixed inset-0 z-40 bg-[#111115]/60 backdrop-blur-[3px]"
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default VideoBlocksShowcase;
