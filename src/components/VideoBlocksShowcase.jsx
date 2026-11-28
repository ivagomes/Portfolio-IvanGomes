import React, { useEffect, useRef, useState } from 'react';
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
  getEmbedForSlot,
  getSlotThumbnail,
  isSlotFilled,
} from '../utils/videoBlocks';

/* Thresholds com histerese: capas viram vídeo ao alinhar e voltam a ser capas ao reempilhar. */
const ALIGN_ON = 0.97;
const ALIGN_OFF = 0.85;
const CROSSFADE = { duration: 0.6, ease: [0.16, 1, 0.3, 1] };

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

const withParams = (src, params) => `${src}${src.includes('?') ? '&' : '?'}${params}`;

const buildIframeSrc = (embed, { muted }) => {
  if (embed.platform === 'youtube' || embed.platform === 'youtube_shorts') {
    const id = (embed.src.match(/embed\/([a-zA-Z0-9_-]{11})/) || [])[1];
    return withParams(
      embed.src,
      `autoplay=1&mute=${muted ? 1 : 0}&controls=0&playsinline=1&loop=1${id ? `&playlist=${id}` : ''}`
    );
  }
  if (embed.platform === 'vimeo') {
    return withParams(embed.src, `autoplay=1&muted=${muted ? 1 : 0}&loop=1&background=${muted ? 1 : 0}`);
  }
  return embed.src;
};

/** Placeholder elegante quando não há capa cadastrada. */
const ThumbPlaceholder = ({ title }) => (
  <div className="absolute inset-0 bg-gradient-to-br from-[#1b1b22] via-[#2a1730] to-[#14142a] flex items-end p-5">
    <span className="font-display text-white/80 text-sm font-bold line-clamp-2">{title}</span>
  </div>
);

/* ================================================================
 * FACADE — capa (img) → crossfade → mídia real (video / iframe)
 * ================================================================ */
const FacadeMedia = ({ slot, showMedia, muted, videoRef, onPausedChange, objectFit = 'object-cover' }) => {
  const embed = getEmbedForSlot(slot);
  const thumb = getSlotThumbnail(slot);
  const [mediaReady, setMediaReady] = useState(false);

  useEffect(() => {
    if (!showMedia) setMediaReady(false);
  }, [showMedia]);

  return (
    <>
      {thumb ? (
        <motion.img
          src={thumb}
          alt={slot.title || ''}
          loading="lazy"
          decoding="async"
          draggable={false}
          initial={false}
          animate={{ opacity: mediaReady ? 0 : 1 }}
          transition={CROSSFADE}
          className={`absolute inset-0 w-full h-full ${objectFit}`}
        />
      ) : (
        !mediaReady && <ThumbPlaceholder title={slot.title} />
      )}

      {showMedia &&
        (embed.type === 'iframe' ? (
          <motion.iframe
            key={`${embed.src}-${muted ? 'm' : 's'}`}
            src={buildIframeSrc(embed, { muted })}
            title={slot.title || 'Vídeo'}
            onLoad={() => setTimeout(() => setMediaReady(true), 500)}
            initial={{ opacity: 0 }}
            animate={{ opacity: mediaReady ? 1 : 0 }}
            transition={CROSSFADE}
            className="absolute inset-0 w-full h-full border-0 pointer-events-none"
            allow="autoplay; encrypted-media; picture-in-picture"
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
            className={`absolute inset-0 w-full h-full ${objectFit}`}
          />
        ))}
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

  const embed = getEmbedForSlot(slot);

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

          {showMedia && embed.type === 'direct' && (
            <span className="pointer-events-none absolute top-3 right-3 w-8 h-8 rounded-full bg-[#111115]/55 backdrop-blur-md flex items-center justify-center text-white">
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
  const isDesktop = useIsDesktop();
  const inView = useInView(containerRef, { amount: 0.35 });
  const [aligned, setAligned] = useState(false);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 85%', 'center 55%'],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 24, restDelta: 0.001 });

  // GATILHO DE TROCA: quando o deck termina de se alinhar, as capas cedem lugar aos <video>.
  useMotionValueEvent(progress, 'change', (v) => {
    if (!isDesktop) return;
    if (v >= ALIGN_ON) setAligned(true);
    else if (v < ALIGN_OFF) setAligned(false);
  });

  useEffect(() => {
    if (isDesktop) {
      if (progress.get() >= ALIGN_ON) setAligned(true);
    } else {
      setAligned(inView);
    }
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
            showMedia={aligned || focusedId === slot.id}
            isFocused={focusedId === slot.id}
            onToggleFocus={() => onToggleFocus(slot.id)}
          />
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

  // Carrega a capa primeiro; só monta o vídeo quando o bloco está de fato na tela.
  useEffect(() => {
    if (!inView) {
      setShowMedia(false);
      setIsPaused(false);
      return undefined;
    }
    const t = setTimeout(() => setShowMedia(true), 300);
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
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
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
 * ================================================================ */
export const VideoBlocksShowcase = ({ blocks = [] }) => {
  const [focusedId, setFocusedId] = useState(null);

  useEffect(() => {
    if (!focusedId) return undefined;
    const onKey = (e) => e.key === 'Escape' && setFocusedId(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusedId]);

  const toggleFocus = (id) => setFocusedId((prev) => (prev === id ? null : id));

  return (
    <div className="relative space-y-20 lg:space-y-28">
      {blocks.map((block) =>
        block.type === BLOCK_TYPES.VERTICAL_GRID ? (
          <VerticalFacadeGrid
            key={block.id}
            block={block}
            focusedId={focusedId}
            onToggleFocus={toggleFocus}
          />
        ) : (
          <HorizontalFacadeBlock key={block.id} block={block} />
        )
      )}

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
