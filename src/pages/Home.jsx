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
  Activity,
  ArrowUpRight,
  Box,
  ChevronRight,
  Disc,
  Eye,
  Film,
  Image,
  Layers,
  Lock,
  Maximize2,
  Radio,
  Scissors,
  SlidersVertical,
  Sparkles,
  Terminal,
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
import { Trifold3DShowcase } from '../components/Trifold3DShowcase';

/* --- COMPONENTES DE ANIMAÇÃO ESTILO BEEVRAC --- */

// 1. Word-by-Word Mask Text Reveal (Inspirado no <c-text-reveal split="words"> do Beevrac)
const RevealHeading = ({ text, className = '', accentWord = '', accentColor = '#0055FF' }) => {
  const words = text.split(' ');
  const containerVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: 0.045,
        delayChildren: 0.05,
      },
    },
  };
  const wordVariants = {
    hidden: { y: '110%', opacity: 0, rotateZ: 2 },
    visible: {
      y: '0%',
      opacity: 1,
      rotateZ: 0,
      transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
    },
  };

  return (
    <motion.h2
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.25 }}
      className={`flex flex-wrap gap-x-[0.28em] gap-y-1 ${className}`}
    >
      {words.map((word, idx) => {
        const isAccent =
          accentWord && word.toLowerCase().includes(accentWord.toLowerCase());
        return (
          <span key={idx} className="inline-block overflow-hidden pb-1">
            <motion.span
              variants={wordVariants}
              style={isAccent ? { color: accentColor } : undefined}
              className="inline-block"
            >
              {word}
            </motion.span>
          </span>
        );
      })}
    </motion.h2>
  );
};

// 2. Kinetic Repeated Horizontal Scroll Title (Inspirado no <c-section-title> e <c-hero-heading> do Beevrac)
const KineticMarqueeBanner = ({ word, accentColor = '#0055FF', direction = 1 }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const x = useTransform(
    scrollYProgress,
    [0, 1],
    [direction > 0 ? '-12%' : '12%', direction > 0 ? '12%' : '-12%']
  );

  return (
    <div ref={ref} className="w-full overflow-hidden py-4 select-none pointer-events-none">
      <motion.div
        style={{ x }}
        className="flex items-center gap-8 whitespace-nowrap font-black tracking-tighter text-4xl sm:text-6xl lg:text-7xl uppercase"
      >
        {Array.from({ length: 7 }).map((_, idx) => {
          const isMain = idx === 3;
          return (
            <span
              key={idx}
              style={
                isMain
                  ? { color: accentColor }
                  : {
                      WebkitTextStroke: '1.5px #D4D4E0',
                      color: 'transparent',
                    }
              }
              className="transition-colors"
            >
              {word}
            </span>
          );
        })}
      </motion.div>
    </div>
  );
};

// 3. TextCut Fill no Scroll (Inspirado no <c-text-cut> do Beevrac)
const ScrollTextCut = ({ text, accentColor = '#0055FF' }) => {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 85%', 'end 40%'],
  });
  const clipRight = useTransform(scrollYProgress, [0, 1], [100, 0]);
  const clipPath = useTransform(clipRight, (val) => `inset(0 ${val}% 0 0)`);

  return (
    <div ref={ref} className="relative inline-block font-black tracking-tight">
      <span className="text-[#E4E4EC] select-none">{text}</span>
      <motion.span
        style={{ clipPath, color: accentColor }}
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
      >
        {text}
      </motion.span>
    </div>
  );
};

export const Home = () => {
  const [data, setData] = useState(INITIAL_PORTFOLIO_DATA);
  const [sourceMode, setSourceMode] = useState('STUDIO_SHOWCASE');
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [activeVfxIndex, setActiveVfxIndex] = useState(0);
  const [selectedDesign, setSelectedDesign] = useState(null);
  const [liveTimecode, setLiveTimecode] = useState('TC 00:00:57:13');

  const pageRef = useRef(null);
  const { scrollYProgress } = useScroll();
  const smoothScrollPath = useSpring(scrollYProgress, {
    stiffness: 70,
    damping: 22,
    restDelta: 0.001,
  });

  // Parallax suave para badges flutuantes do Hero (estilo <c-floating> do Beevrac)
  const floatY1 = useTransform(scrollYProgress, [0, 0.3], [0, -70]);
  const floatY2 = useTransform(scrollYProgress, [0, 0.3], [0, 55]);
  const floatRotate = useTransform(scrollYProgress, [0, 0.3], [0, 8]);

  useEffect(() => {
    let frames = 13;
    let secs = 57;
    let mins = 0;
    const timer = setInterval(() => {
      frames = (frames + 1) % 24;
      if (frames === 0) {
        secs = (secs + 1) % 60;
        if (secs === 0) {
          mins = (mins + 1) % 60;
        }
      }
      setLiveTimecode(
        `TC 00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`
      );
    }, 1000 / 24);
    return () => clearInterval(timer);
  }, []);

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

      const hasCustom =
        videos.length > 0 ||
        vfx_projects.length > 0 ||
        audio_tracks.length > 0 ||
        designs.length > 0 ||
        interactive_3d.length > 0;

      setSourceMode(
        isFirebaseConfigured
          ? 'FIRESTORE_REALTIME'
          : hasCustom
          ? 'LOCAL_WORKSTATION'
          : 'TECH_STUDIO_SHOWCASE'
      );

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

  return (
    <div
      ref={pageRef}
      className="relative min-h-screen bg-[#FAFAFC] text-[#111115] flex flex-col selection:bg-[#0055FF] selection:text-white overflow-x-hidden"
    >
      {/* LINHA GUIA CONTÍNUA SVG PATH DRAW (Inspirada no <c-path-draw> do Beevrac) */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-45">
        <svg
          className="w-full h-full"
          viewBox="0 0 1440 3200"
          fill="none"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="studioFlowGradient" x1="0" y1="0" x2="0" y2="3200" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0055FF" stopOpacity="0.25" />
              <stop offset="28%" stopColor="#9999FF" stopOpacity="0.4" />
              <stop offset="55%" stopColor="#EA77FF" stopOpacity="0.35" />
              <stop offset="78%" stopColor="#00E4B5" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#31A8FF" stopOpacity="0.3" />
            </linearGradient>
          </defs>
          <motion.path
            d="M1220 -20 C 1220 340, 220 420, 260 820 C 300 1220, 1180 1260, 1140 1680 C 1100 2100, 260 2150, 320 2560 C 380 2920, 980 3020, 720 3240"
            stroke="url(#studioFlowGradient)"
            strokeWidth="12"
            strokeLinecap="round"
            style={{ pathLength: smoothScrollPath }}
          />
        </svg>
      </div>

      {/* HEADER STICKY — TECH STUDIO FLUIDO */}
      <header className="sticky top-0 z-40 border-b border-[#E4E4EC]/80 bg-white/85 backdrop-blur-xl px-4 lg:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex items-center gap-2 rounded-full border border-[#0055FF]/20 bg-[#0055FF]/10 px-3 py-1">
              <span className="w-2 h-2 rounded-full bg-[#0055FF] animate-pulse" />
              <span className="font-mono text-[11px] font-bold tracking-widest text-[#0055FF]">
                STUDIO LIVE
              </span>
            </div>
            <div>
              <div className="font-mono text-xs font-extrabold tracking-wider text-[#111115] flex items-center gap-2">
                <span>IVAN GOMES // CREATIVE TECH STUDIO</span>
                <span className="hidden sm:inline-block text-[10px] text-[#0055FF] border border-[#0055FF]/25 bg-[#0055FF]/5 px-2 py-0.5 rounded-full">
                  v2026.5 FLUID
                </span>
              </div>
              <div className="font-mono text-[10px] text-[#52525B] hidden sm:block">
                VFX COMPOSITOR // 3D WEBGL // MOTION &amp; AUDIO ENGINEERING
              </div>
            </div>
          </div>

          <nav className="hidden xl:flex items-center gap-1 rounded-full border border-[#E4E4EC] bg-[#FAFAFC] p-1 font-mono text-[11px]">
            <a
              href="#trifold-3d-stage"
              className="px-3.5 py-1.5 rounded-full text-[#111115] hover:bg-[#9999FF]/20 hover:text-[#4b4bcf] transition-colors font-medium"
            >
              01 // TRIFOLD 3D
            </a>
            <a
              href="#edit-timeline"
              className="px-3.5 py-1.5 rounded-full text-[#111115] hover:bg-[#EA77FF]/20 hover:text-[#a822c2] transition-colors font-medium"
            >
              02 // PREMIERE EDIT
            </a>
            <a
              href="#vfx-compositor"
              className="px-3.5 py-1.5 rounded-full text-[#111115] hover:bg-[#9999FF]/20 hover:text-[#4b4bcf] transition-colors font-medium"
            >
              03 // AFTER EFFECTS VFX
            </a>
            <a
              href="#audio-fairlight"
              className="px-3.5 py-1.5 rounded-full text-[#111115] hover:bg-[#00E4B5]/20 hover:text-[#008a6e] transition-colors font-medium"
            >
              04 // AUDITION SFX
            </a>
            <a
              href="#design-gallery"
              className="px-3.5 py-1.5 rounded-full text-[#111115] hover:bg-[#31A8FF]/20 hover:text-[#0b76c4] transition-colors font-medium"
            >
              05 // PHOTOSHOP ART
            </a>
          </nav>

          <div className="flex items-center gap-3 font-mono text-xs">
            <div className="hidden lg:flex items-center gap-2 rounded-full border border-[#E4E4EC] bg-[#FAFAFC] px-3.5 py-1.5 text-[#52525B]">
              <Radio className="w-3.5 h-3.5 text-[#0055FF] animate-pulse" />
              <span>{liveTimecode}</span>
            </div>
            <Link
              to="/admin"
              className="rounded-full bg-[#111115] hover:bg-[#0055FF] text-white px-4 py-2 flex items-center gap-2 transition-all shadow-sm font-semibold"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>STUDIO ADMIN</span>
            </Link>
          </div>
        </div>
      </header>

      {/* HERO SECTION — ESTÉTICA TECH STUDIO FLUIDO + FLOATING BADGES */}
      <section className="relative z-10 studio-grid-bg pt-14 pb-20 lg:pt-20 lg:pb-28 px-4 lg:px-8">
        <div className="max-w-7xl mx-auto relative">
          {/* Badges Flutuantes com Parallax (Inspirados no <c-floating> do Beevrac) */}
          <motion.div
            style={{ y: floatY1, rotate: floatRotate }}
            className="hidden lg:flex items-center gap-2.5 absolute -top-6 right-10 bg-white border border-[#E4E4EC] shadow-studio rounded-2xl px-4 py-2.5 z-20"
          >
            <span className="w-3 h-3 rounded-full bg-[#EA77FF]" />
            <span className="font-mono text-xs font-bold text-[#111115]">PR // NLE 4K TIMELINE</span>
          </motion.div>

          <motion.div
            style={{ y: floatY2 }}
            className="hidden lg:flex items-center gap-2.5 absolute bottom-6 right-1/3 bg-white border border-[#E4E4EC] shadow-studio rounded-2xl px-4 py-2.5 z-20"
          >
            <span className="w-3 h-3 rounded-full bg-[#9999FF]" />
            <span className="font-mono text-xs font-bold text-[#111115]">AE // 3D &amp; VFX NODE COMP</span>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Coluna Principal Hero */}
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-8 bg-white border border-[#E4E4EC] rounded-[2rem] shadow-studio p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden"
            >
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
                  <span className="bg-[#0055FF] text-white font-bold px-3 py-1 rounded-full">
                    ● TECH STUDIO FLUIDO
                  </span>
                  <span className="border border-[#E4E4EC] bg-[#FAFAFC] text-[#52525B] px-3 py-1 rounded-full">
                    ACEScct // 24.000 FPS
                  </span>
                  <span className="border border-[#E4E4EC] bg-[#FAFAFC] text-[#0055FF] px-3 py-1 rounded-full font-semibold">
                    SOURCE: {sourceMode}
                  </span>
                </div>

                <div className="space-y-2">
                  <RevealHeading
                    text="DIREÇÃO DE ARTE, VFX COMPOSITING & EXPERIÊNCIAS 3D INTERATIVAS."
                    accentWord="EXPERIÊNCIAS"
                    accentColor="#0055FF"
                    className="text-3xl sm:text-5xl lg:text-[3.35rem] font-black tracking-tight text-[#111115] leading-[1.08]"
                  />
                </div>

                <p className="text-[#52525B] text-base sm:text-lg max-w-2xl leading-relaxed">
                  Workstation criativa unificando pós-produção audiovisual, engenharia visual em Three.js/WebGL,
                  composição multi-pass e design gráfico de alta precisão em um fluxo contínuo.
                </p>

                {/* Pílulas de Categorias com Cores da Suite Adobe */}
                <div className="flex flex-wrap items-center gap-2.5 pt-2 font-mono text-xs">
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#31A8FF]/12 text-[#0974c2] border border-[#31A8FF]/30 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-[#31A8FF]" />
                    Photoshop Cyan // Design
                  </span>
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#EA77FF]/12 text-[#a81ec4] border border-[#EA77FF]/30 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-[#EA77FF]" />
                    Premiere Magenta // Vídeo
                  </span>
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#9999FF]/15 text-[#4e4ed4] border border-[#9999FF]/35 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-[#9999FF]" />
                    After Effects Purple // VFX &amp; 3D
                  </span>
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#00E4B5]/12 text-[#008a6e] border border-[#00E4B5]/30 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-[#00E4B5]" />
                    Audition Teal // Sonoplastia
                  </span>
                </div>
              </div>

              <div className="pt-8 mt-10 border-t border-[#E4E4EC] flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#trifold-3d-stage"
                    className="bg-[#0055FF] hover:bg-[#0044CC] text-white font-mono text-xs font-bold uppercase tracking-wider px-6 py-3.5 rounded-2xl transition-all flex items-center gap-2.5 shadow-lg shadow-[#0055FF]/20"
                  >
                    <Box className="w-4 h-4" />
                    <span>EXPLORAR TRIFOLD 3D</span>
                  </a>
                  <a
                    href="#vfx-compositor"
                    className="border border-[#E4E4EC] bg-[#FAFAFC] hover:border-[#0055FF] hover:text-[#0055FF] text-[#111115] font-mono text-xs font-semibold uppercase tracking-wider px-6 py-3.5 rounded-2xl transition-colors flex items-center gap-2"
                  >
                    <SlidersVertical className="w-4 h-4 text-[#9999FF]" />
                    <span>COMPARADOR VFX A/B</span>
                  </a>
                </div>
                <div className="font-mono text-[11px] text-[#52525B]">
                  WEBGL 2.0 // GPU ACCELERATED
                </div>
              </div>
            </motion.div>

            {/* Coluna Direita — Telemetria e Escopo Colorimétrico */}
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-4 bg-white border border-[#E4E4EC] rounded-[2rem] shadow-studio flex flex-col justify-between overflow-hidden"
            >
              <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between font-mono text-xs">
                <span className="text-[#111115] font-semibold flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#0055FF]" />
                  CREATIVE SUITE TELEMETRY
                </span>
                <span className="text-[#0055FF] font-bold">REC.709</span>
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                {/* Escopo RGB com cores Adobe */}
                <div className="bg-[#FAFAFC] border border-[#E4E4EC] rounded-2xl p-4 h-40 flex items-end justify-between gap-2 relative overflow-hidden">
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-40 font-mono text-[9px] text-[#52525B] p-2">
                    <div className="border-b border-dashed border-[#D4D4E0]">100 IRE</div>
                    <div className="border-b border-dashed border-[#D4D4E0]">50 IRE</div>
                    <div>0 IRE</div>
                  </div>
                  <div className="flex-1 h-full flex items-end gap-1">
                    {[48, 65, 82, 58, 88, 70, 54, 76].map((val, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${val}%` }}
                        className="flex-1 rounded-t-sm bg-[#EA77FF]/60 border-t-2 border-[#EA77FF]"
                      />
                    ))}
                  </div>
                  <div className="flex-1 h-full flex items-end gap-1">
                    {[55, 74, 68, 90, 75, 62, 84, 70].map((val, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${val}%` }}
                        className="flex-1 rounded-t-sm bg-[#9999FF]/60 border-t-2 border-[#9999FF]"
                      />
                    ))}
                  </div>
                  <div className="flex-1 h-full flex items-end gap-1">
                    {[70, 86, 94, 78, 96, 82, 73, 90].map((val, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${val}%` }}
                        className="flex-1 rounded-t-sm bg-[#31A8FF]/60 border-t-2 border-[#31A8FF]"
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                  <div className="border border-[#EA77FF]/30 bg-[#EA77FF]/5 rounded-2xl p-3.5">
                    <div className="text-[10px] text-[#a81ec4] font-semibold">PR // VÍDEOS</div>
                    <div className="text-2xl font-black text-[#111115] mt-0.5">
                      {String(data.videos.length).padStart(2, '0')}
                    </div>
                  </div>
                  <div className="border border-[#9999FF]/35 bg-[#9999FF]/10 rounded-2xl p-3.5">
                    <div className="text-[10px] text-[#4e4ed4] font-semibold">AE // VFX &amp; 3D</div>
                    <div className="text-2xl font-black text-[#111115] mt-0.5">
                      {String(data.vfx_projects.length + (data.interactive_3d?.length || 1)).padStart(2, '0')}
                    </div>
                  </div>
                  <div className="border border-[#00E4B5]/35 bg-[#00E4B5]/10 rounded-2xl p-3.5">
                    <div className="text-[10px] text-[#008a6e] font-semibold">AU // ÁUDIO</div>
                    <div className="text-2xl font-black text-[#111115] mt-0.5">
                      {String(data.audio_tracks.length).padStart(2, '0')}
                    </div>
                  </div>
                  <div className="border border-[#31A8FF]/35 bg-[#31A8FF]/10 rounded-2xl p-3.5">
                    <div className="text-[10px] text-[#0974c2] font-semibold">PS // DESIGN</div>
                    <div className="text-2xl font-black text-[#111115] mt-0.5">
                      {String(data.designs.length).padStart(2, '0')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#E4E4EC] bg-[#FAFAFC] px-6 py-3 flex items-center justify-between font-mono text-[11px] text-[#52525B]">
                <span>ENGINE: REACT + THREE.JS</span>
                <span className="text-[#0055FF] font-bold">● CALIBRATED</span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* FAIXA CINÉTICA DE TRANSIÇÃO FLUIDA (Estilo Beevrac) */}
      <KineticMarqueeBanner word="INTERACTIVE 3D" accentColor="#9999FF" direction={1} />

      {/* PALCO CENTRAL — PROJETO TRIFOLD 3D ORBE TELECOM (After Effects Purple + Azul Elétrico) */}
      <section
        id="trifold-3d-stage"
        className="relative z-10 py-16 lg:py-24 px-4 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E4E4EC] pb-8">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#9999FF]/15 border border-[#9999FF]/35 font-mono text-xs font-bold text-[#4e4ed4]">
                <Box className="w-3.5 h-3.5" />
                <span>FEATURED 3D STAGE // AFTER EFFECTS &amp; WEBGL PIPELINE</span>
              </div>

              <RevealHeading
                text={currentTrifold?.title || 'Projeto Trifold 3D para o site da Orbe Telecom'}
                accentWord="Trifold"
                accentColor="#0055FF"
                className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#111115]"
              />

              <p className="text-[#52525B] text-base sm:text-lg leading-relaxed">
                {currentTrifold?.description ||
                  'Experiência 3D interativa em WebGL / Three.js simulando um folheto Trifold físico de boas-vindas com física de curvatura de papel em tempo real. Ao rolar a página, o modelo alinha-se de 45° isométrico até a visão frontal de leitura.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono text-xs shrink-0">
              <div className="px-4 py-2.5 rounded-2xl bg-white border border-[#E4E4EC] shadow-sm text-[#52525B]">
                INTERAÇÃO: <strong className="text-[#111115]">ARRASTE HORIZONTAL + GIRAR</strong>
              </div>
            </div>
          </div>

          {/* Componente Three.js Trifold 3D com fundo transparente e Tilt 45° no scroll */}
          <Trifold3DShowcase projectData={currentTrifold} />
        </div>
      </section>

      {/* FAIXA CINÉTICA DE TRANSIÇÃO FLUIDA */}
      <KineticMarqueeBanner word="PREMIERE CUT" accentColor="#EA77FF" direction={-1} />

      {/* MÓDULO 01 — EDIÇÃO DE VÍDEO & MOTION (Premiere Magenta #EA77FF) */}
      <motion.section
        id="edit-timeline"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 py-16 lg:py-24 px-4 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4EC] pb-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#EA77FF]/15 border border-[#EA77FF]/35 font-mono text-xs font-bold text-[#a81ec4]">
                <Scissors className="w-3.5 h-3.5" />
                <span>PR // NON-LINEAR EDITING &amp; MOTION GRAPHICS</span>
              </div>
              <RevealHeading
                text="TIMELINE DE EDIÇÃO & PROGRAM MONITOR"
                accentWord="TIMELINE"
                accentColor="#EA77FF"
                className="text-2xl sm:text-4xl font-black text-[#111115] tracking-tight"
              />
            </div>

            <div className="font-mono text-xs text-[#52525B] flex items-center gap-3">
              <span className="border border-[#E4E4EC] bg-white px-3.5 py-1.5 rounded-full shadow-sm">
                COLLECTION: <strong className="text-[#a81ec4]">videos</strong>
              </span>
              <span className="border border-[#EA77FF]/40 bg-[#EA77FF]/10 px-3.5 py-1.5 rounded-full text-[#a81ec4] font-bold">
                ● {currentVideo?.timecode || 'TC 00:00:57:13'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Monitor de Programa */}
            <div className="lg:col-span-8 bg-white border border-[#E4E4EC] rounded-[2rem] shadow-studio overflow-hidden">
              <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-3.5 flex items-center justify-between font-mono text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EA77FF]" />
                  <span className="text-[#111115] font-bold truncate">
                    PROGRAM MONITOR // {currentVideo?.title}
                  </span>
                </div>
                <span className="text-[#a81ec4] bg-[#EA77FF]/12 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0">
                  {currentVideo?.category || 'MASTER CUT'}
                </span>
              </div>

              <div
                className={`${
                  videoEmbed.platform === 'instagram' || videoEmbed.platform === 'tiktok'
                    ? 'min-h-[560px] sm:min-h-[620px] flex items-center justify-center py-3'
                    : 'aspect-video'
                } bg-[#111115] relative overflow-hidden border-b border-[#E4E4EC]`}
              >
                {videoEmbed.type === 'iframe' ? (
                  <iframe
                    key={videoEmbed.src}
                    src={videoEmbed.src}
                    title={currentVideo?.title}
                    className={
                      videoEmbed.platform === 'instagram'
                        ? 'w-full max-w-[440px] h-[540px] sm:h-[600px] border-0 bg-black mx-auto'
                        : 'w-full h-full border-0'
                    }
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                ) : (
                  <video
                    key={videoEmbed.src}
                    src={videoEmbed.src}
                    controls
                    preload="metadata"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="font-mono text-xs font-semibold text-[#a81ec4]">
                    {currentVideo?.category} // {currentVideo?.codec || 'ProRes 422 HQ'}
                  </div>
                  <h3 className="text-xl font-bold text-[#111115]">{currentVideo?.title}</h3>
                  <p className="text-sm text-[#52525B] leading-relaxed">
                    {currentVideo?.description}
                  </p>
                </div>
                <div className="font-mono text-xs border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl px-4 py-3 shrink-0 text-right">
                  <div className="text-[10px] text-[#52525B]">IN / OUT TIMECODE</div>
                  <div className="text-[#0055FF] font-bold mt-0.5">
                    {currentVideo?.timecode || 'TC 00:00:57:13'}
                  </div>
                </div>
              </div>
            </div>

            {/* Bin de Sequências & Tracks */}
            <div className="lg:col-span-4 bg-white border border-[#E4E4EC] rounded-[2rem] shadow-studio flex flex-col justify-between overflow-hidden">
              <div>
                <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-3.5 flex items-center justify-between font-mono text-xs">
                  <span className="text-[#111115] font-bold">SEQUENCE BIN // CLIPS</span>
                  <span className="text-[#a81ec4] font-bold">{data.videos.length} ITEMS</span>
                </div>

                <div className="divide-y divide-[#E4E4EC] max-h-[380px] overflow-y-auto">
                  {data.videos.map((vid, idx) => {
                    const isActive = idx === activeVideoIndex;
                    return (
                      <button
                        key={vid.id || idx}
                        type="button"
                        onClick={() => setActiveVideoIndex(idx)}
                        className={`w-full text-left p-5 transition-all flex items-start justify-between gap-3 border-l-4 ${
                          isActive
                            ? 'bg-[#EA77FF]/8 border-l-[#EA77FF]'
                            : 'bg-white hover:bg-[#FAFAFC] border-l-transparent'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 font-mono text-[10px]">
                            <span
                              className={
                                isActive ? 'text-[#a81ec4] font-bold' : 'text-[#52525B]'
                              }
                            >
                              SEQ_0{idx + 1}
                            </span>
                            <span className="text-[#D4D4E0]">•</span>
                            <span className="text-[#52525B] truncate">{vid.category}</span>
                          </div>
                          <div className="text-sm font-bold text-[#111115] truncate">
                            {vid.title}
                          </div>
                          <div className="font-mono text-[11px] text-[#52525B]">
                            {vid.timecode || 'TC 00:00:57:13'}
                          </div>
                        </div>
                        <ChevronRight
                          className={`w-4 h-4 shrink-0 mt-1 ${
                            isActive ? 'text-[#a81ec4]' : 'text-[#D4D4E0]'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mini Timeline Multi-Track */}
              <div className="border-t border-[#E4E4EC] bg-[#FAFAFC] p-5 space-y-2.5">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#52525B]">
                  <span>TIMELINE TRACKS (V1/V2/A1)</span>
                  <span className="text-[#0055FF] font-bold">PLAYHEAD SYNCED</span>
                </div>
                <div className="h-3 studio-ruler-bg border-b border-[#E4E4EC]" />
                <div className="space-y-1.5 font-mono text-[10px]">
                  <div className="flex items-center gap-2">
                    <span className="w-7 text-[#52525B] font-bold">V2</span>
                    <div className="flex-1 h-5 bg-white border border-[#E4E4EC] rounded-md flex overflow-hidden">
                      <div className="w-1/3 bg-[#9999FF]/25 border-r border-[#9999FF] px-2 text-[9px] text-[#4e4ed4] font-semibold flex items-center truncate">
                        VFX_COMP.exr
                      </div>
                      <div className="w-1/3 ml-4 bg-[#9999FF]/20 border-x border-[#9999FF] px-2 text-[9px] text-[#4e4ed4] font-semibold flex items-center truncate">
                        3D_TRIFOLD.glb
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-7 text-[#52525B] font-bold">V1</span>
                    <div className="flex-1 h-5 bg-white border border-[#E4E4EC] rounded-md flex overflow-hidden">
                      {data.videos.map((vid, idx) => (
                        <button
                          key={vid.id || idx}
                          type="button"
                          onClick={() => setActiveVideoIndex(idx)}
                          className={`flex-1 h-full px-1.5 text-[9px] truncate border-r border-[#E4E4EC] transition-colors ${
                            idx === activeVideoIndex
                              ? 'bg-[#EA77FF] text-white font-bold'
                              : 'bg-[#F3F4F8] text-[#52525B] hover:bg-[#E4E4EC]'
                          }`}
                        >
                          {vid.title}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-7 text-[#52525B] font-bold">A1</span>
                    <div className="flex-1 h-5 bg-[#00E4B5]/15 border border-[#00E4B5]/40 rounded-md px-2 text-[9px] text-[#008a6e] font-semibold flex items-center truncate">
                      MASTER_STEM_MIX_48KHZ.wav
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* FAIXA CINÉTICA DE TRANSIÇÃO FLUIDA */}
      <KineticMarqueeBanner word="VFX NODE COMP" accentColor="#9999FF" direction={1} />

      {/* MÓDULO 02 — COMPARADOR INTERATIVO VFX (After Effects Purple #9999FF) */}
      <motion.section
        id="vfx-compositor"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 py-16 lg:py-24 px-4 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4EC] pb-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#9999FF]/15 border border-[#9999FF]/35 font-mono text-xs font-bold text-[#4e4ed4]">
                <Layers className="w-3.5 h-3.5" />
                <span>AE // VFX COMPOSITING &amp; LOOKDEV BREAKDOWN</span>
              </div>
              <RevealHeading
                text="COMPARADOR INTERATIVO VFX (RAW vs. FINAL COMP)"
                accentWord="VFX"
                accentColor="#9999FF"
                className="text-2xl sm:text-4xl font-black text-[#111115] tracking-tight"
              />
            </div>

            <div className="font-mono text-xs text-[#52525B] flex items-center gap-3">
              <span className="border border-[#E4E4EC] bg-white px-3.5 py-1.5 rounded-full shadow-sm">
                COLLECTION: <strong className="text-[#4e4ed4]">vfx_projects</strong>
              </span>
              <span className="border border-[#9999FF]/40 bg-[#9999FF]/10 px-3.5 py-1.5 rounded-full text-[#4e4ed4] font-semibold">
                ARRASTE O SLIDER CENTRAL
              </span>
            </div>
          </div>

          {data.vfx_projects.length > 1 && (
            <div className="flex flex-wrap gap-2.5">
              {data.vfx_projects.map((proj, idx) => (
                <button
                  key={proj.id || idx}
                  type="button"
                  onClick={() => setActiveVfxIndex(idx)}
                  className={`px-4 py-2.5 font-mono text-xs border rounded-xl transition-all ${
                    idx === activeVfxIndex
                      ? 'border-[#9999FF] bg-[#9999FF] text-[#111115] font-bold shadow-sm'
                      : 'border-[#E4E4EC] bg-white text-[#52525B] hover:border-[#9999FF]'
                  }`}
                >
                  SHOT_0{idx + 1} // {proj.title}
                </button>
              ))}
            </div>
          )}

          {currentVfx && (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.55 }}
              className="bg-white border border-[#E4E4EC] rounded-[2rem] shadow-studio overflow-hidden"
            >
              <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex flex-wrap items-center justify-between gap-4 font-mono text-xs">
                <div className="flex items-center gap-3">
                  <span className="bg-[#9999FF]/20 text-[#4e4ed4] border border-[#9999FF]/40 px-3 py-1 rounded-full text-[11px] font-bold">
                    A/B WIPE BUFFER
                  </span>
                  <span className="text-[#111115] font-bold">{currentVfx.title}</span>
                </div>
                <div className="flex items-center gap-4 text-[11px]">
                  <span className="text-[#52525B]">[A] RAW PLATE (LOG-C)</span>
                  <span className="text-[#4e4ed4] font-bold">[B] VFX COMPOSITE (FINAL)</span>
                </div>
              </div>

              <div className="relative aspect-video max-h-[620px] w-full overflow-hidden bg-[#111115]">
                <ReactCompareSlider
                  className="w-full h-full"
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
                <div className="pointer-events-none absolute bottom-4 left-4 bg-white/90 backdrop-blur-md border border-[#E4E4EC] rounded-xl px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#111115] shadow-sm">
                  ANTES // RAW PLATE
                </div>
                <div className="pointer-events-none absolute bottom-4 right-4 bg-[#9999FF] border border-[#9999FF] rounded-xl px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#111115] shadow-sm">
                  DEPOIS // VFX COMPOSITE
                </div>
              </div>

              <div className="border-t border-[#E4E4EC] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="font-mono text-xs text-[#4e4ed4] font-semibold flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    <span>{currentVfx.nodes || 'NukeX / After Effects // ACEScct'}</span>
                  </div>
                  <p className="text-sm text-[#52525B]">
                    {currentVfx.description ||
                      'Composição multi-pass com substituição atmosférica, tracking 3D e color grading.'}
                  </p>
                </div>
                <div className="font-mono text-xs text-[#52525B] border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl px-4 py-2.5 shrink-0">
                  SHOT TIMECODE:{' '}
                  <strong className="text-[#111115]">
                    {currentVfx.timecode || 'TC 00:02:14:19'}
                  </strong>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </motion.section>

      {/* FAIXA CINÉTICA DE TRANSIÇÃO FLUIDA */}
      <KineticMarqueeBanner word="AUDITION SOUND" accentColor="#00E4B5" direction={-1} />

      {/* MÓDULO 03 — SONOPLASTIA & ENGENHARIA DE ÁUDIO (Audition Teal #00E4B5) */}
      <section
        id="audio-fairlight"
        className="relative z-10 py-16 lg:py-24 px-4 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4EC] pb-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#00E4B5]/15 border border-[#00E4B5]/35 font-mono text-xs font-bold text-[#008a6e]">
                <Volume2 className="w-3.5 h-3.5" />
                <span>AU // SOUND DESIGN, FOLEY &amp; MASTERING</span>
              </div>
              <RevealHeading
                text="SONOPLASTIA & ENGENHARIA DE ÁUDIO"
                accentWord="SONOPLASTIA"
                accentColor="#00E4B5"
                className="text-2xl sm:text-4xl font-black text-[#111115] tracking-tight"
              />
            </div>

            <div className="font-mono text-xs text-[#52525B]">
              <span className="border border-[#E4E4EC] bg-white px-3.5 py-1.5 rounded-full shadow-sm">
                STORAGE: <strong className="text-[#008a6e]">audio/</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {data.audio_tracks.map((track, idx) => (
              <AudioDeckCard key={track.id || idx} track={track} index={idx} />
            ))}
          </div>
        </div>
      </section>

      {/* FAIXA CINÉTICA DE TRANSIÇÃO FLUIDA */}
      <KineticMarqueeBanner word="PHOTOSHOP KEY ART" accentColor="#31A8FF" direction={1} />

      {/* MÓDULO 04 — GALERIA DE DESIGN GRÁFICO & KEY ART (Photoshop Cyan #31A8FF) */}
      <section
        id="design-gallery"
        className="relative z-10 py-16 lg:py-24 px-4 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4EC] pb-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#31A8FF]/15 border border-[#31A8FF]/35 font-mono text-xs font-bold text-[#0974c2]">
                <Image className="w-3.5 h-3.5" />
                <span>PS // GRAPHIC DESIGN, FLYERS &amp; KEY ART</span>
              </div>
              <RevealHeading
                text="GALERIA DE DESIGN GRÁFICO & CRIATIVOS"
                accentWord="DESIGN"
                accentColor="#31A8FF"
                className="text-2xl sm:text-4xl font-black text-[#111115] tracking-tight"
              />
            </div>

            <div className="font-mono text-xs text-[#52525B]">
              <span className="border border-[#E4E4EC] bg-white px-3.5 py-1.5 rounded-full shadow-sm">
                STORAGE: <strong className="text-[#0974c2]">designs/</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {data.designs.map((design, idx) => (
              <motion.div
                key={design.id || idx}
                initial={{ opacity: 0, y: 28, scale: 0.94 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.55,
                  delay: idx * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                whileHover={{ y: -6 }}
                className="bg-white border border-[#E4E4EC] hover:border-[#31A8FF] shadow-studio rounded-3xl overflow-hidden flex flex-col justify-between group transition-all"
              >
                <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-5 py-3 flex items-center justify-between font-mono text-[11px] text-[#52525B]">
                  <span>ASSET_0{idx + 1}</span>
                  <span className="text-[#0974c2] bg-[#31A8FF]/12 px-2.5 py-0.5 rounded-full font-semibold">
                    {design.category || 'PS // KEY ART'}
                  </span>
                </div>

                <div
                  onClick={() => setSelectedDesign(design)}
                  className="relative aspect-[4/5] bg-[#F3F4F8] overflow-hidden cursor-pointer"
                >
                  <img
                    src={design.imageUrl}
                    alt={design.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-[#111115]/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
                    <span className="rounded-2xl bg-white text-[#111115] font-mono text-xs font-bold px-5 py-2.5 flex items-center gap-2 shadow-xl">
                      <Maximize2 className="w-3.5 h-3.5 text-[#0055FF]" />
                      <span>INSPECIONAR 1:1</span>
                    </span>
                  </div>
                </div>

                <div className="p-5 border-t border-[#E4E4EC] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[#111115] tracking-tight truncate">
                      {design.title}
                    </h3>
                    <div className="font-mono text-[11px] text-[#52525B] mt-0.5">
                      {design.dimensions || 'RAW GRAPHIC MASTER'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDesign(design)}
                    className="rounded-xl border border-[#E4E4EC] hover:border-[#0055FF] hover:bg-[#0055FF] hover:text-white p-2.5 text-[#52525B] transition-colors shrink-0"
                    aria-label="Inspecionar Design"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* MODAL LIGHTBOX DE DESIGN 1:1 */}
      <AnimatePresence>
        {selectedDesign && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedDesign(null)}
            className="fixed inset-0 z-50 bg-[#111115]/60 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-3xl w-full bg-white border border-[#E4E4EC] rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between font-mono text-xs">
                <span className="text-[#0055FF] font-bold">
                  ASSET VIEWER // {selectedDesign.title}
                </span>
                <button
                  onClick={() => setSelectedDesign(null)}
                  className="text-[#52525B] hover:text-rose-600 flex items-center gap-1 font-semibold"
                >
                  <X className="w-4 h-4" />
                  <span>FECHAR</span>
                </button>
              </div>
              <div className="p-6 bg-[#FAFAFC] flex justify-center max-h-[75vh] overflow-auto">
                <img
                  src={selectedDesign.imageUrl}
                  alt={selectedDesign.title}
                  className="max-h-[68vh] object-contain rounded-2xl border border-[#E4E4EC] shadow-md"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FOOTER — TECH STUDIO FLUIDO */}
      <footer className="relative z-10 bg-white border-t border-[#E4E4EC] px-4 lg:px-8 py-12 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <div className="text-2xl sm:text-3xl font-black tracking-tight">
              <ScrollTextCut text="TECH STUDIO FLUIDO // IVAN GOMES" accentColor="#0055FF" />
            </div>
            <p className="font-mono text-xs text-[#52525B]">
              VFX COMPOSITING • THREE.JS WEBGL • MOTION GRAPHICS • SOUND DESIGN
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 font-mono text-xs text-[#52525B]">
            <span>REACT + THREE.JS + FRAMER MOTION + FIREBASE</span>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-[#0055FF] font-bold hover:underline"
            >
              <Disc className="w-3.5 h-3.5" />
              <span>OPERATOR LOGIN</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
