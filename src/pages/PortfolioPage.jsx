import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider';
import { collection, getDocs, onSnapshot } from 'firebase/firestore';
import {
  Activity,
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

export const PortfolioPage = () => {
  const [data, setData] = useState(INITIAL_PORTFOLIO_DATA);
  const [sourceMode, setSourceMode] = useState("DEMO_SEED");
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [activeVfxIndex, setActiveVfxIndex] = useState(0);
  const [selectedDesign, setSelectedDesign] = useState(null);
  const [liveTimecode, setLiveTimecode] = useState("TC 00:00:57:13");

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
        `TC 00:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}:${String(frames).padStart(2, "0")}`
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
      const hasCustom =
        videos.length > 0 ||
        vfx_projects.length > 0 ||
        audio_tracks.length > 0 ||
        designs.length > 0;

      setSourceMode(
        isFirebaseConfigured
          ? "FIRESTORE_REALTIME"
          : hasCustom
          ? "LOCAL_WORKSTATION"
          : "NLE_MASTER_SHOWCASE"
      );

      setData({
        videos: videos.length > 0 ? videos : INITIAL_PORTFOLIO_DATA.videos,
        vfx_projects: vfx_projects.length > 0 ? vfx_projects : INITIAL_PORTFOLIO_DATA.vfx_projects,
        audio_tracks: audio_tracks.length > 0 ? audio_tracks : INITIAL_PORTFOLIO_DATA.audio_tracks,
        designs: designs.length > 0 ? designs : INITIAL_PORTFOLIO_DATA.designs,
      });
    };

    syncData();
    const handleLocalUpdate = () => syncData();
    window.addEventListener("nle-local-store-updated", handleLocalUpdate);

    if (!isFirebaseConfigured) {
      return () => window.removeEventListener("nle-local-store-updated", handleLocalUpdate);
    }

    const remoteBuffer = {
      videos: [],
      vfx_projects: [],
      audio_tracks: [],
      designs: [],
    };

    const unsubscribers = ["videos", "vfx_projects", "audio_tracks", "designs"].map((colName) =>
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
      window.removeEventListener("nle-local-store-updated", handleLocalUpdate);
      unsubscribers.forEach((unsub) => unsub && unsub());
    };
  }, []);

  const currentVideo = data.videos[activeVideoIndex] || data.videos[0];
  const currentVfx = data.vfx_projects[activeVfxIndex] || data.vfx_projects[0];
  const videoEmbed = parseVideoEmbed(currentVideo?.videoUrl);

  return (
    <div className="min-h-screen bg-[#0b0c0e] text-gray-100 flex flex-col selection:bg-[#00e5ff] selection:text-[#0b0c0e]">
      <header className="sticky top-0 z-40 border-b border-[#1e2026] bg-[#111216]/95 backdrop-blur-md px-4 lg:px-8 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 border border-[#1e2026] bg-[#0b0c0e] px-2.5 py-1">
              <span className="w-2 h-2 bg-[#ff2a2a] animate-pulse" />
              <span className="font-mono text-[11px] font-bold tracking-widest text-[#ff2a2a]">REC</span>
            </div>
            <div>
              <div className="font-mono text-xs font-bold tracking-widest text-white flex items-center gap-2">
                <span>ORBE // NLE MASTER SUITE</span>
                <span className="hidden sm:inline-block text-[10px] text-[#00e5ff] border border-[#00e5ff]/40 bg-[#00e5ff]/10 px-1.5 py-0.2">
                  v2026.4
                </span>
              </div>
              <div className="font-mono text-[10px] text-gray-500 hidden sm:block">
                SENIOR VIDEO EDITOR // VFX COMPOSITOR // COLOR &amp; SOUND DESIGN
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center border border-[#1e2026] bg-[#0b0c0e] divide-x divide-[#1e2026] font-mono text-[11px]">
            <a
              href="#edit-timeline"
              className="px-3.5 py-1.5 text-gray-300 hover:text-[#00e5ff] hover:bg-[#111216] transition-colors"
            >
              01 // EDIT &amp; MOTION
            </a>
            <a
              href="#vfx-compositor"
              className="px-3.5 py-1.5 text-gray-300 hover:text-[#00e5ff] hover:bg-[#111216] transition-colors"
            >
              02 // VFX NODE COMP
            </a>
            <a
              href="#audio-fairlight"
              className="px-3.5 py-1.5 text-gray-300 hover:text-[#00e5ff] hover:bg-[#111216] transition-colors"
            >
              03 // AUDIO &amp; SFX
            </a>
            <a
              href="#design-gallery"
              className="px-3.5 py-1.5 text-gray-300 hover:text-[#00e5ff] hover:bg-[#111216] transition-colors"
            >
              04 // KEY ART
            </a>
          </nav>

          <div className="flex items-center gap-3 font-mono text-xs">
            <div className="hidden lg:flex items-center gap-2 border border-[#1e2026] bg-[#0b0c0e] px-3 py-1.5 text-[#00e5ff]">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>{liveTimecode}</span>
            </div>
            <Link
              to="/admin"
              className="border border-[#1e2026] bg-[#0b0c0e] hover:border-[#00e5ff] text-gray-200 hover:text-[#00e5ff] px-3 py-1.5 flex items-center gap-1.5 transition-colors rounded-none"
            >
              <Lock className="w-3.5 h-3.5 text-[#00e5ff]" />
              <span>INGEST / ADMIN</span>
            </Link>
          </div>
        </div>
      </header>

      <section className="relative border-b border-[#1e2026] nle-grid-bg py-12 lg:py-16 px-4 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
          >
            <div className="lg:col-span-8 bg-[#111216] border border-[#1e2026] shadow-[0_10px_30px_rgba(0,0,0,0.5)] p-6 lg:p-8 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="bg-[#ff2a2a] text-white font-bold px-2 py-0.5">● MASTER TIMELINE ACTIVE</span>
                  <span className="border border-[#1e2026] bg-[#0b0c0e] text-[#00e5ff] px-2.5 py-0.5">
                    ACEScct // 4K DCI 24.000 FPS
                  </span>
                  <span className="border border-[#1e2026] bg-[#0b0c0e] text-gray-400 px-2.5 py-0.5">
                    SOURCE: {sourceMode}
                  </span>
                </div>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.1]">
                  PÓS-PRODUÇÃO CINEMATOGRÁFICA,{" "}
                  <span className="text-[#00e5ff]">COMPOSIÇÃO VFX</span> &amp; ENGENHARIA VISUAL.
                </h1>
                <p className="text-gray-400 text-sm sm:text-base max-w-2xl leading-relaxed">
                  Ambiente técnico de demonstração audiovisual. Navegue pelas timelines de montagem não-linear,
                  inspecione os passes de composição VFX antes/depois em tempo real e ouça masters de sonoplastia.
                </p>
              </div>

              <div className="pt-8 mt-8 border-t border-[#1e2026] flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#vfx-compositor"
                    className="bg-[#00e5ff] hover:bg-[#00cce6] text-[#0b0c0e] font-mono text-xs font-bold uppercase tracking-widest px-5 py-3 rounded-none transition-all flex items-center gap-2 shadow-[0_0_15px_rgba(0,229,255,0.25)]"
                  >
                    <SlidersVertical className="w-4 h-4" />
                    <span>INSPECIONAR VFX (ANTES/DEPOIS)</span>
                  </a>
                  <a
                    href="#edit-timeline"
                    className="border border-[#1e2026] bg-[#0b0c0e] hover:border-[#00e5ff] text-gray-200 font-mono text-xs uppercase tracking-wider px-5 py-3 rounded-none transition-colors flex items-center gap-2"
                  >
                    <Film className="w-4 h-4 text-[#00e5ff]" />
                    <span>ABRIR TIMELINE DE VÍDEO</span>
                  </a>
                </div>
                <div className="font-mono text-[11px] text-gray-500">
                  RENDER ENGINE: GPU CUDA / METAL ACCELERATED
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 bg-[#111216] border border-[#1e2026] shadow-[0_10px_30px_rgba(0,0,0,0.5)] flex flex-col justify-between">
              <div className="border-b border-[#1e2026] bg-[#0b0c0e]/60 px-4 py-2.5 flex items-center justify-between font-mono text-[11px]">
                <span className="text-gray-300 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#00e5ff]" />
                  LUMETRI / PARADE SCOPE
                </span>
                <span className="text-[#00e5ff]">IRE 0-100</span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="bg-[#0b0c0e] border border-[#1e2026] p-3 h-36 flex items-end justify-between gap-1.5 relative overflow-hidden">
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20 font-mono text-[9px] text-gray-500 p-1">
                    <div className="border-b border-dashed border-gray-600">100</div>
                    <div className="border-b border-dashed border-gray-600">50</div>
                    <div>0 IRE</div>
                  </div>
                  <div className="flex-1 h-full flex items-end gap-[2px]">
                    {[45, 62, 78, 54, 85, 68, 49, 73].map((val, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${val}%` }}
                        className="flex-1 bg-[#ff2a2a]/60 border-t border-[#ff2a2a]"
                      />
                    ))}
                  </div>
                  <div className="flex-1 h-full flex items-end gap-[2px]">
                    {[52, 70, 64, 88, 72, 60, 81, 66].map((val, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${val}%` }}
                        className="flex-1 bg-emerald-500/60 border-t border-emerald-400"
                      />
                    ))}
                  </div>
                  <div className="flex-1 h-full flex items-end gap-[2px]">
                    {[68, 84, 92, 76, 95, 80, 71, 88].map((val, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${val}%` }}
                        className="flex-1 bg-[#00e5ff]/60 border-t border-[#00e5ff]"
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <div className="border border-[#1e2026] bg-[#0b0c0e] p-2.5">
                    <div className="text-[10px] text-gray-500">VIDEO SEQUENCES</div>
                    <div className="text-lg font-bold text-white mt-0.5">
                      {String(data.videos.length).padStart(2, "0")}
                    </div>
                  </div>
                  <div className="border border-[#1e2026] bg-[#0b0c0e] p-2.5">
                    <div className="text-[10px] text-gray-500">VFX SHOTS (A/B)</div>
                    <div className="text-lg font-bold text-[#00e5ff] mt-0.5">
                      {String(data.vfx_projects.length).padStart(2, "0")}
                    </div>
                  </div>
                  <div className="border border-[#1e2026] bg-[#0b0c0e] p-2.5">
                    <div className="text-[10px] text-gray-500">AUDIO STEMS</div>
                    <div className="text-lg font-bold text-white mt-0.5">
                      {String(data.audio_tracks.length).padStart(2, "0")}
                    </div>
                  </div>
                  <div className="border border-[#1e2026] bg-[#0b0c0e] p-2.5">
                    <div className="text-[10px] text-gray-500">GRAPHIC ASSETS</div>
                    <div className="text-lg font-bold text-white mt-0.5">
                      {String(data.designs.length).padStart(2, "0")}
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#1e2026] bg-[#0b0c0e]/80 px-4 py-2 flex items-center justify-between font-mono text-[10px] text-gray-500">
                <span>COLOR SPACE: REC.709 / ACES</span>
                <span className="text-[#00e5ff]">● CALIBRATED</span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <motion.section
        id="edit-timeline"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.5 }}
        className="py-16 px-4 lg:px-8 border-b border-[#1e2026]"
      >
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1e2026] pb-4">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs text-[#00e5ff]">
                <Scissors className="w-3.5 h-3.5" />
                <span>MODULE 01 // NON-LINEAR EDITING &amp; MOTION GRAPHICS</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1 tracking-tight">
                TIMELINE DE EDIÇÃO &amp; PROGRAM MONITOR
              </h2>
            </div>
            <div className="font-mono text-xs text-gray-400 flex items-center gap-3">
              <span className="border border-[#1e2026] bg-[#111216] px-2.5 py-1">
                COLLECTION: <strong className="text-[#00e5ff]">videos</strong>
              </span>
              <span className="border border-[#1e2026] bg-[#111216] px-2.5 py-1 text-[#ff2a2a]">
                ● {currentVideo?.timecode || "TC 00:00:57:13"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-[#111216] border border-[#1e2026] shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
              <div className="border-b border-[#1e2026] bg-[#0b0c0e] px-4 py-2.5 flex items-center justify-between font-mono text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-[#00e5ff]" />
                  <span className="text-gray-200 font-semibold truncate">
                    PROGRAM MONITOR // {currentVideo?.title}
                  </span>
                </div>
                <span className="text-gray-400 text-[11px] shrink-0">
                  {currentVideo?.category || "MASTER CUT"}
                </span>
              </div>

              <div
                className={`${
                  videoEmbed.platform === "instagram" || videoEmbed.platform === "tiktok"
                    ? "min-h-[560px] sm:min-h-[620px] flex items-center justify-center py-3"
                    : "aspect-video"
                } bg-[#0b0c0e] relative overflow-hidden border-b border-[#1e2026]`}
              >
                {videoEmbed.type === "iframe" ? (
                  <iframe
                    key={videoEmbed.src}
                    src={videoEmbed.src}
                    title={currentVideo?.title}
                    className={
                      videoEmbed.platform === "instagram"
                        ? "w-full max-w-[440px] h-[540px] sm:h-[600px] border-0 bg-black mx-auto"
                        : "w-full h-full border-0"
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

              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-mono text-[11px] text-[#00e5ff]">
                    {currentVideo?.category} // {currentVideo?.codec || "ProRes 422 HQ"}
                  </div>
                  <h3 className="text-lg font-bold text-white">{currentVideo?.title}</h3>
                  <p className="text-xs sm:text-sm text-gray-400 leading-relaxed">
                    {currentVideo?.description}
                  </p>
                </div>
                <div className="font-mono text-xs border border-[#1e2026] bg-[#0b0c0e] px-3.5 py-2 shrink-0 text-right">
                  <div className="text-[10px] text-gray-500">IN / OUT TIMECODE</div>
                  <div className="text-[#00e5ff] font-bold">
                    {currentVideo?.timecode || "TC 00:00:57:13"}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 bg-[#111216] border border-[#1e2026] shadow-[0_10px_30px_rgba(0,0,0,0.5)] flex flex-col justify-between">
              <div>
                <div className="border-b border-[#1e2026] bg-[#0b0c0e] px-4 py-2.5 flex items-center justify-between font-mono text-xs">
                  <span className="text-gray-300 font-semibold">SEQUENCE BIN // CLIPS</span>
                  <span className="text-[#00e5ff]">{data.videos.length} ITEMS</span>
                </div>
                <div className="divide-y divide-[#1e2026] max-h-[380px] overflow-y-auto">
                  {data.videos.map((vid, idx) => {
                    const isActive = idx === activeVideoIndex;
                    return (
                      <button
                        key={vid.id || idx}
                        type="button"
                        onClick={() => setActiveVideoIndex(idx)}
                        className={`w-full text-left p-4 transition-all flex items-start justify-between gap-3 border-l-2 ${
                          isActive
                            ? "bg-[#0b0c0e] border-l-[#00e5ff]"
                            : "bg-[#111216] hover:bg-[#0b0c0e]/50 border-l-transparent"
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 font-mono text-[10px]">
                            <span className={isActive ? "text-[#00e5ff]" : "text-gray-500"}>
                              SEQ_0{idx + 1}
                            </span>
                            <span className="text-gray-500">•</span>
                            <span className="text-gray-400 truncate">{vid.category}</span>
                          </div>
                          <div className="text-sm font-semibold text-white truncate">{vid.title}</div>
                          <div className="font-mono text-[11px] text-gray-500">
                            {vid.timecode || "TC 00:00:57:13"}
                          </div>
                        </div>
                        <ChevronRight
                          className={`w-4 h-4 shrink-0 mt-1 ${
                            isActive ? "text-[#00e5ff]" : "text-gray-600"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[#1e2026] bg-[#0b0c0e] p-4 space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px] text-gray-500">
                  <span>TIMELINE TRACKS (V1/V2/A1)</span>
                  <span className="text-[#ff2a2a]">PLAYHEAD LOCKED</span>
                </div>
                <div className="h-3 nle-ruler-bg border-b border-[#1e2026]" />
                <div className="space-y-1.5 font-mono text-[10px]">
                  <div className="flex items-center gap-2">
                    <span className="w-8 text-gray-500">V2</span>
                    <div className="flex-1 h-4 bg-[#111216] border border-[#1e2026] flex">
                      <div className="w-1/4 bg-[#00e5ff]/25 border-r border-[#00e5ff] px-1.5 text-[9px] text-[#00e5ff] truncate">
                        VFX_COMP.exr
                      </div>
                      <div className="w-1/3 ml-6 bg-[#00e5ff]/20 border-x border-[#00e5ff] px-1.5 text-[9px] text-[#00e5ff] truncate">
                        HUD_TRACK.ae
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-8 text-gray-500">V1</span>
                    <div className="flex-1 h-4 bg-[#111216] border border-[#1e2026] flex">
                      {data.videos.map((vid, idx) => (
                        <button
                          key={vid.id || idx}
                          type="button"
                          onClick={() => setActiveVideoIndex(idx)}
                          className={`flex-1 h-full px-1.5 text-[9px] truncate border-r border-[#0b0c0e] transition-colors ${
                            idx === activeVideoIndex
                              ? "bg-[#00e5ff] text-[#0b0c0e] font-bold"
                              : "bg-[#1e2026] text-gray-300 hover:bg-gray-700"
                          }`}
                        >
                          {vid.title}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-8 text-gray-500">A1</span>
                    <div className="flex-1 h-4 bg-emerald-950/40 border border-emerald-500/40 px-1.5 text-[9px] text-emerald-400 truncate">
                      MASTER_STEM_MIX_48KHZ.wav
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      <motion.section
        id="vfx-compositor"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.5 }}
        className="py-16 px-4 lg:px-8 border-b border-[#1e2026] bg-[#111216]/40"
      >
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1e2026] pb-4">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs text-[#00e5ff]">
                <Layers className="w-3.5 h-3.5" />
                <span>MODULE 02 // VFX COMPOSITING &amp; LOOKDEV BREAKDOWN</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1 tracking-tight">
                COMPARADOR INTERATIVO VFX (RAW PLATE vs. FINAL COMP)
              </h2>
            </div>
            <div className="font-mono text-xs text-gray-400 flex items-center gap-3">
              <span className="border border-[#1e2026] bg-[#111216] px-2.5 py-1">
                COLLECTION: <strong className="text-[#00e5ff]">vfx_projects</strong>
              </span>
              <span className="border border-[#1e2026] bg-[#111216] px-2.5 py-1">
                ARRASTE O SLIDER CENTRAL
              </span>
            </div>
          </div>

          {data.vfx_projects.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {data.vfx_projects.map((proj, idx) => (
                <button
                  key={proj.id || idx}
                  type="button"
                  onClick={() => setActiveVfxIndex(idx)}
                  className={`px-4 py-2 font-mono text-xs border transition-colors rounded-none ${
                    idx === activeVfxIndex
                      ? "border-[#00e5ff] bg-[#00e5ff] text-[#0b0c0e] font-bold"
                      : "border-[#1e2026] bg-[#111216] text-gray-300 hover:border-[#00e5ff]"
                  }`}
                >
                  SHOT_0{idx + 1} // {proj.title}
                </button>
              ))}
            </div>
          )}

          {currentVfx && (
            <div className="bg-[#111216] border border-[#1e2026] shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
              <div className="border-b border-[#1e2026] bg-[#0b0c0e] px-5 py-3 flex flex-wrap items-center justify-between gap-4 font-mono text-xs">
                <div className="flex items-center gap-3">
                  <span className="bg-[#00e5ff]/15 text-[#00e5ff] border border-[#00e5ff]/40 px-2 py-0.5 text-[11px]">
                    A/B WIPE BUFFER
                  </span>
                  <span className="text-white font-semibold">{currentVfx.title}</span>
                </div>
                <div className="flex items-center gap-4 text-[11px]">
                  <span className="text-gray-400">[A] RAW PLATE (SEM EFEITO)</span>
                  <span className="text-[#00e5ff]">[B] VFX PLATE (COM EFEITO)</span>
                </div>
              </div>

              <div className="relative aspect-video max-h-[620px] w-full overflow-hidden bg-[#0b0c0e]">
                <ReactCompareSlider
                  className="w-full h-full"
                  itemOne={
                    <ReactCompareSliderImage
                      src={currentVfx.rawImageUrl}
                      alt={`${currentVfx.title} - Raw Plate`}
                      style={{ objectFit: "cover" }}
                    />
                  }
                  itemTwo={
                    <ReactCompareSliderImage
                      src={currentVfx.vfxImageUrl}
                      alt={`${currentVfx.title} - VFX Plate`}
                      style={{ objectFit: "cover" }}
                    />
                  }
                />
                <div className="pointer-events-none absolute bottom-4 left-4 bg-[#0b0c0e]/85 border border-[#1e2026] px-3 py-1.5 font-mono text-[11px] text-gray-300">
                  ANTES // RAW PLATE
                </div>
                <div className="pointer-events-none absolute bottom-4 right-4 bg-[#0b0c0e]/85 border border-[#00e5ff] px-3 py-1.5 font-mono text-[11px] text-[#00e5ff]">
                  DEPOIS // VFX COMPOSITE
                </div>
              </div>

              <div className="border-t border-[#1e2026] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-mono text-[11px] text-[#00e5ff] flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{currentVfx.nodes || "NukeX / After Effects // ACEScct"}</span>
                  </div>
                  <p className="text-sm text-gray-300">
                    {currentVfx.description ||
                      "Composição multi-pass com substituição atmosférica, tracking 3D e color grading."}
                  </p>
                </div>
                <div className="font-mono text-xs text-gray-400 border border-[#1e2026] bg-[#0b0c0e] px-4 py-2 shrink-0">
                  SHOT TIMECODE:{" "}
                  <strong className="text-white">{currentVfx.timecode || "TC 00:02:14:19"}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.section>

      <motion.section
        id="audio-fairlight"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.5 }}
        className="py-16 px-4 lg:px-8 border-b border-[#1e2026]"
      >
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1e2026] pb-4">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs text-[#00e5ff]">
                <Volume2 className="w-3.5 h-3.5" />
                <span>MODULE 03 // SOUND DESIGN, FOLEY &amp; MASTERING</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1 tracking-tight">
                SONOPLASTIA &amp; ENGENHARIA DE ÁUDIO
              </h2>
            </div>
            <div className="font-mono text-xs text-gray-400">
              <span className="border border-[#1e2026] bg-[#111216] px-2.5 py-1">
                STORAGE: <strong className="text-[#00e5ff]">audio/</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {data.audio_tracks.map((track, idx) => (
              <AudioDeckCard key={track.id || idx} track={track} index={idx} />
            ))}
          </div>
        </div>
      </motion.section>

      <motion.section
        id="design-gallery"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.5 }}
        className="py-16 px-4 lg:px-8 border-b border-[#1e2026] bg-[#111216]/30"
      >
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1e2026] pb-4">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs text-[#00e5ff]">
                <Image className="w-3.5 h-3.5" />
                <span>MODULE 04 // GRAPHIC DESIGN, FLYERS &amp; KEY ART</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1 tracking-tight">
                GALERIA DE DESIGN GRÁFICO &amp; CRIATIVOS
              </h2>
            </div>
            <div className="font-mono text-xs text-gray-400">
              <span className="border border-[#1e2026] bg-[#111216] px-2.5 py-1">
                STORAGE: <strong className="text-[#00e5ff]">designs/</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.designs.map((design, idx) => (
              <motion.div
                key={design.id || idx}
                whileHover={{ y: -4 }}
                className="bg-[#111216] border border-[#1e2026] shadow-[0_10px_30px_rgba(0,0,0,0.5)] rounded-none flex flex-col justify-between group"
              >
                <div className="border-b border-[#1e2026] bg-[#0b0c0e] px-4 py-2 flex items-center justify-between font-mono text-[10px] text-gray-400">
                  <span>ASSET_0{idx + 1}</span>
                  <span className="text-[#00e5ff]">{design.category || "KEY ART / DESIGN"}</span>
                </div>

                <div
                  onClick={() => setSelectedDesign(design)}
                  className="relative aspect-[4/5] bg-[#0b0c0e] overflow-hidden cursor-pointer"
                >
                  <img
                    src={design.imageUrl}
                    alt={design.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-[#0b0c0e]/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="border border-[#00e5ff] bg-[#0b0c0e] text-[#00e5ff] font-mono text-xs px-4 py-2 flex items-center gap-2">
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>INSPECIONAR 1:1</span>
                    </span>
                  </div>
                </div>

                <div className="p-4 border-t border-[#1e2026] flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">{design.title}</h3>
                    <div className="font-mono text-[10px] text-gray-500 mt-0.5">
                      {design.dimensions || "RAW GRAPHIC MASTER"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDesign(design)}
                    className="border border-[#1e2026] hover:border-[#00e5ff] p-2 text-gray-400 hover:text-[#00e5ff] transition-colors"
                    aria-label="Inspecionar Design"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.section>

      <AnimatePresence>
        {selectedDesign && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedDesign(null)}
            className="fixed inset-0 z-50 bg-[#0b0c0e]/90 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-3xl w-full bg-[#111216] border border-[#1e2026] shadow-2xl"
            >
              <div className="border-b border-[#1e2026] bg-[#0b0c0e] px-5 py-3 flex items-center justify-between font-mono text-xs">
                <span className="text-[#00e5ff]">ASSET VIEWER // {selectedDesign.title}</span>
                <button
                  onClick={() => setSelectedDesign(null)}
                  className="text-gray-400 hover:text-[#ff2a2a] flex items-center gap-1"
                >
                  <X className="w-4 h-4" />
                  <span>CLOSE [ESC]</span>
                </button>
              </div>
              <div className="p-6 bg-[#0b0c0e] flex justify-center max-h-[75vh] overflow-auto">
                <img
                  src={selectedDesign.imageUrl}
                  alt={selectedDesign.title}
                  className="max-h-[68vh] object-contain border border-[#1e2026]"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="bg-[#111216] border-t border-[#1e2026] px-4 lg:px-8 py-8 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-xs text-gray-500">
          <div className="flex items-center gap-3">
            <Terminal className="w-4 h-4 text-[#00e5ff]" />
            <span>NLE MASTER SUITE // AUDIOVISUAL &amp; VFX PORTFOLIO SYSTEM</span>
          </div>
          <div className="flex items-center gap-6">
            <span>REACT + TAILWIND + FRAMER MOTION + FIREBASE v10</span>
            <Link to="/login" className="text-[#00e5ff] hover:underline flex items-center gap-1">
              <Disc className="w-3.5 h-3.5 text-[#ff2a2a]" />
              <span>OPERATOR LOGIN</span>
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
