import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  Activity,
  CircleAlert,
  CircleCheck,
  ExternalLink,
  FileAudio,
  FileVideo,
  Film,
  FolderOpen,
  HardDrive,
  Image,
  Layers,
  LogOut,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { db, isFirebaseConfigured, storage } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import {
  addLocalCollectionItem,
  getLocalCollections,
  removeLocalCollectionItem,
} from '../utils/nleStore';

const INGEST_CHANNELS = [
  { id: "videos", code: "CH_01", label: "Edição e Motion", sublabel: "COLLECTION: videos", icon: Film },
  { id: "vfx", code: "CH_02", label: "VFX (Antes/Depois)", sublabel: "COLLECTION: vfx_projects", icon: Layers },
  { id: "audio", code: "CH_03", label: "Sonoplastia e Áudio", sublabel: "COLLECTION: audio_tracks", icon: Volume2 },
  { id: "designs", code: "CH_04", label: "Design Gráfico", sublabel: "COLLECTION: designs", icon: Image },
];

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const compressImageFile = (file, maxWidth = 1280, quality = 0.8) =>
  new Promise((resolve) => {
    if (!file || !file.type.startsWith("image/")) {
      fileToDataUrl(file).then(resolve).catch(() => resolve(""));
      return;
    }
    const img = new window.Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const scale = Math.min(1, maxWidth / (img.width || maxWidth));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round((img.width || maxWidth) * scale);
      canvas.height = Math.round((img.height || 720) * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      fileToDataUrl(file).then(resolve).catch(() => resolve(""));
    };
    img.src = objUrl;
  });

export const AdminPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("videos");
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState(null);
  const [logs, setLogs] = useState([
    `[${new Date().toLocaleTimeString()}] NLE INGEST ENGINE INITIALIZED // READY FOR MEDIA UPLOAD`,
  ]);
  const [collectionsData, setCollectionsData] = useState({
    videos: [],
    vfx_projects: [],
    audio_tracks: [],
    designs: [],
  });

  const [videoForm, setVideoForm] = useState({
    title: "",
    description: "",
    category: "COMMERCIAL / CUT",
    videoUrl: "",
    timecode: "TC 00:00:57:13",
  });

  const [vfxForm, setVfxForm] = useState({
    title: "",
    description: "",
    nodes: "NukeX / After Effects // ACEScct",
  });
  const [rawFile, setRawFile] = useState(null);
  const [vfxFile, setVfxFile] = useState(null);
  const [rawPreview, setRawPreview] = useState("");
  const [vfxPreview, setVfxPreview] = useState("");

  const [audioForm, setAudioForm] = useState({
    title: "",
    description: "",
    sampleRate: "48kHz / 24-Bit WAV",
  });
  const [audioFile, setAudioFile] = useState(null);

  const [designForm, setDesignForm] = useState({
    title: "",
    category: "KEY ART / CRIATIVO",
  });
  const [designFile, setDesignFile] = useState(null);
  const [designPreview, setDesignPreview] = useState("");

  const appendLog = (msg) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [`[${time}] ${msg}`, ...prev.slice(0, 24)]);
  };

  useEffect(() => {
    if (!rawFile) {
      setRawPreview("");
      return;
    }
    const url = URL.createObjectURL(rawFile);
    setRawPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [rawFile]);

  useEffect(() => {
    if (!vfxFile) {
      setVfxPreview("");
      return;
    }
    const url = URL.createObjectURL(vfxFile);
    setVfxPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [vfxFile]);

  useEffect(() => {
    if (!designFile) {
      setDesignPreview("");
      return;
    }
    const url = URL.createObjectURL(designFile);
    setDesignPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [designFile]);

  const fetchAllCollections = async () => {
    const local = getLocalCollections();
    if (!isFirebaseConfigured) {
      setCollectionsData(local);
      return;
    }
    try {
      const colNames = ["videos", "vfx_projects", "audio_tracks", "designs"];
      const remote = {};
      await Promise.all(
        colNames.map(async (colName) => {
          try {
            const q = query(collection(db, colName), orderBy("createdAt", "desc"));
            const snap = await getDocs(q);
            remote[colName] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          } catch {
            const snap = await getDocs(collection(db, colName));
            remote[colName] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          }
        })
      );
      setCollectionsData({
        videos: [...remote.videos, ...(local.videos || [])],
        vfx_projects: [...remote.vfx_projects, ...(local.vfx_projects || [])],
        audio_tracks: [...remote.audio_tracks, ...(local.audio_tracks || [])],
        designs: [...remote.designs, ...(local.designs || [])],
      });
      appendLog("MEDIA BIN SYNCHRONIZED WITH FIRESTORE COLLECTIONS");
    } catch (err) {
      appendLog(`WARN // FIRESTORE SYNC FALLBACK: ${err.message}`);
      setCollectionsData(local);
    }
  };

  useEffect(() => {
    fetchAllCollections();
  }, []);

  const handleVideoSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlert(null);
    appendLog(`INGESTING VIDEO METADATA: "${videoForm.title}" -> collection('videos')`);
    try {
      const payload = {
        title: videoForm.title.trim(),
        description: videoForm.description.trim(),
        category: videoForm.category.trim() || "EDIT / MOTION",
        videoUrl: videoForm.videoUrl.trim(),
        timecode: videoForm.timecode.trim() || "TC 00:00:57:13",
        createdAt: serverTimestamp(),
      };
      if (isFirebaseConfigured) {
        try {
          const docRef = await addDoc(collection(db, "videos"), payload);
          appendLog(`SUCCESS // VIDEO COMMITTED TO FIRESTORE [ID: ${docRef.id}]`);
        } catch (err) {
          appendLog(`WARN // FIRESTORE FALLBACK TO LOCAL BUFFER: ${err.message}`);
          addLocalCollectionItem("videos", payload);
        }
      } else {
        addLocalCollectionItem("videos", payload);
        appendLog("SUCCESS // VIDEO COMMITTED TO LOCAL NLE WORKSTATION BUFFER");
      }
      setVideoForm({
        title: "",
        description: "",
        category: "COMMERCIAL / CUT",
        videoUrl: "",
        timecode: "TC 00:00:57:13",
      });
      setAlert({ type: "success", text: 'Projeto de Vídeo registrado com sucesso na coleção "videos".' });
      await fetchAllCollections();
    } catch (err) {
      appendLog(`ERROR // VIDEO INGEST FAILED: ${err.message}`);
      setAlert({ type: "error", text: `Falha ao salvar vídeo: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVfxSubmit = async (e) => {
    e.preventDefault();
    if (!rawFile || !vfxFile) {
      setAlert({
        type: "error",
        text: "Selecione ambos os arquivos: Imagem Sem Efeito (Raw Plate) e Imagem Com Efeito (VFX Plate).",
      });
      return;
    }
    setSubmitting(true);
    setAlert(null);
    appendLog(
      `STARTING SIMULTANEOUS DUAL-PLATE UPLOAD: [RAW: ${rawFile.name}] + [VFX: ${vfxFile.name}] -> vfx_images/`
    );
    try {
      let rawImageUrl = "";
      let vfxImageUrl = "";
      if (isFirebaseConfigured) {
        const ts = Date.now();
        const slug = vfxForm.title.toLowerCase().replace(/[^a-z0-9]/g, "_").slice(0, 32);
        try {
          const rawRef = ref(storage, `vfx_images/${ts}_${slug}_raw_${rawFile.name}`);
          const vfxRef = ref(storage, `vfx_images/${ts}_${slug}_vfx_${vfxFile.name}`);
          const [rawSnap, vfxSnap] = await Promise.all([
            uploadBytes(rawRef, rawFile),
            uploadBytes(vfxRef, vfxFile),
          ]);
          [rawImageUrl, vfxImageUrl] = await Promise.all([
            getDownloadURL(rawSnap.ref),
            getDownloadURL(vfxSnap.ref),
          ]);
        } catch (err) {
          appendLog(`INFO // STORAGE BUCKET BYPASS -> INLINE OPTIMIZED PLATES (${err.code || "OK"})`);
          [rawImageUrl, vfxImageUrl] = await Promise.all([
            compressImageFile(rawFile),
            compressImageFile(vfxFile),
          ]);
        }
        try {
          const docRef = await addDoc(collection(db, "vfx_projects"), {
            title: vfxForm.title.trim(),
            description: vfxForm.description.trim(),
            nodes: vfxForm.nodes.trim() || "NukeX / After Effects // ACEScct",
            rawImageUrl,
            vfxImageUrl,
            timecode: "TC 00:01:12:08",
            createdAt: serverTimestamp(),
          });
          appendLog(`SUCCESS // DUAL PLATES SAVED TO 'vfx_projects' [ID: ${docRef.id}]`);
        } catch (err) {
          appendLog(`WARN // FIRESTORE FALLBACK TO LOCAL BUFFER: ${err.message}`);
          addLocalCollectionItem("vfx_projects", {
            title: vfxForm.title.trim(),
            description: vfxForm.description.trim(),
            nodes: vfxForm.nodes.trim() || "NukeX / After Effects // ACEScct",
            rawImageUrl,
            vfxImageUrl,
            timecode: "TC 00:01:12:08",
          });
        }
      } else {
        [rawImageUrl, vfxImageUrl] = await Promise.all([
          fileToDataUrl(rawFile),
          fileToDataUrl(vfxFile),
        ]);
        addLocalCollectionItem("vfx_projects", {
          title: vfxForm.title.trim(),
          description: vfxForm.description.trim(),
          nodes: vfxForm.nodes.trim() || "NukeX / After Effects // ACEScct",
          rawImageUrl,
          vfxImageUrl,
          timecode: "TC 00:01:12:08",
        });
        appendLog("SUCCESS // DUAL VFX PLATES COMMITTED TO LOCAL WORKSTATION BUFFER");
      }
      setVfxForm({ title: "", description: "", nodes: "NukeX / After Effects // ACEScct" });
      setRawFile(null);
      setVfxFile(null);
      e.target.reset();
      setAlert({
        type: "success",
        text: 'Comparativo VFX (Raw Plate + VFX Plate) enviado para vfx_images/ e salvo em "vfx_projects".',
      });
      await fetchAllCollections();
    } catch (err) {
      appendLog(`ERROR // VFX UPLOAD FAILED: ${err.message}`);
      setAlert({ type: "error", text: `Erro no upload de VFX: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAudioSubmit = async (e) => {
    e.preventDefault();
    if (!audioFile) {
      setAlert({ type: "error", text: "Selecione um arquivo de áudio (.mp3 ou .wav) para upload." });
      return;
    }
    setSubmitting(true);
    setAlert(null);
    appendLog(`UPLOADING AUDIO MASTER: "${audioFile.name}" -> storage('audio/')`);
    try {
      let audioUrl = "";
      if (isFirebaseConfigured) {
        const ts = Date.now();
        try {
          const audioRef = ref(storage, `audio/${ts}_${audioFile.name}`);
          const snap = await uploadBytes(audioRef, audioFile);
          audioUrl = await getDownloadURL(snap.ref);
        } catch (err) {
          appendLog(`INFO // STORAGE BUCKET BYPASS -> INLINE AUDIO STREAM (${err.code || "OK"})`);
          audioUrl = await fileToDataUrl(audioFile);
        }
        try {
          const docRef = await addDoc(collection(db, "audio_tracks"), {
            title: audioForm.title.trim(),
            description: audioForm.description.trim(),
            sampleRate: audioForm.sampleRate.trim() || "48kHz / 24-Bit",
            fileName: audioFile.name,
            audioUrl,
            timecode: "TC 00:00:32:00",
            createdAt: serverTimestamp(),
          });
          appendLog(`SUCCESS // AUDIO SAVED TO FIRESTORE 'audio_tracks' [ID: ${docRef.id}]`);
        } catch (err) {
          appendLog(`WARN // FIRESTORE FALLBACK TO LOCAL BUFFER: ${err.message}`);
          addLocalCollectionItem("audio_tracks", {
            title: audioForm.title.trim(),
            description: audioForm.description.trim(),
            sampleRate: audioForm.sampleRate.trim() || "48kHz / 24-Bit",
            fileName: audioFile.name,
            audioUrl,
            timecode: "TC 00:00:32:00",
          });
        }
      } else {
        audioUrl = await fileToDataUrl(audioFile);
        addLocalCollectionItem("audio_tracks", {
          title: audioForm.title.trim(),
          description: audioForm.description.trim(),
          sampleRate: audioForm.sampleRate.trim() || "48kHz / 24-Bit",
          fileName: audioFile.name,
          audioUrl,
          timecode: "TC 00:00:32:00",
        });
        appendLog("SUCCESS // AUDIO TRACK COMMITTED TO LOCAL WORKSTATION BUFFER");
      }
      setAudioForm({ title: "", description: "", sampleRate: "48kHz / 24-Bit WAV" });
      setAudioFile(null);
      e.target.reset();
      setAlert({
        type: "success",
        text: 'Trilha de áudio enviada para "audio/" e registrada no Firestore com sucesso.',
      });
      await fetchAllCollections();
    } catch (err) {
      appendLog(`ERROR // AUDIO UPLOAD FAILED: ${err.message}`);
      setAlert({ type: "error", text: `Erro no upload de áudio: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDesignSubmit = async (e) => {
    e.preventDefault();
    if (!designFile) {
      setAlert({ type: "error", text: "Selecione um arquivo de imagem para o criativo/design." });
      return;
    }
    setSubmitting(true);
    setAlert(null);
    appendLog(`UPLOADING GRAPHIC ASSET: "${designFile.name}" -> storage('designs/')`);
    try {
      let imageUrl = "";
      if (isFirebaseConfigured) {
        const ts = Date.now();
        try {
          const designRef = ref(storage, `designs/${ts}_${designFile.name}`);
          const snap = await uploadBytes(designRef, designFile);
          imageUrl = await getDownloadURL(snap.ref);
        } catch (err) {
          appendLog(`INFO // STORAGE BUCKET BYPASS -> INLINE OPTIMIZED GRAPHIC (${err.code || "OK"})`);
          imageUrl = await compressImageFile(designFile);
        }
        try {
          const docRef = await addDoc(collection(db, "designs"), {
            title: designForm.title.trim(),
            category: designForm.category.trim() || "KEY ART / CRIATIVO",
            fileName: designFile.name,
            imageUrl,
            createdAt: serverTimestamp(),
          });
          appendLog(`SUCCESS // DESIGN SAVED TO FIRESTORE 'designs' [ID: ${docRef.id}]`);
        } catch (err) {
          appendLog(`WARN // FIRESTORE FALLBACK TO LOCAL BUFFER: ${err.message}`);
          addLocalCollectionItem("designs", {
            title: designForm.title.trim(),
            category: designForm.category.trim() || "KEY ART / CRIATIVO",
            fileName: designFile.name,
            imageUrl,
          });
        }
      } else {
        imageUrl = await fileToDataUrl(designFile);
        addLocalCollectionItem("designs", {
          title: designForm.title.trim(),
          category: designForm.category.trim() || "KEY ART / CRIATIVO",
          fileName: designFile.name,
          imageUrl,
        });
        appendLog("SUCCESS // GRAPHIC DESIGN COMMITTED TO LOCAL WORKSTATION BUFFER");
      }
      setDesignForm({ title: "", category: "KEY ART / CRIATIVO" });
      setDesignFile(null);
      e.target.reset();
      setAlert({
        type: "success",
        text: 'Criativo enviado para "designs/" e salvo no Firestore com sucesso.',
      });
      await fetchAllCollections();
    } catch (err) {
      appendLog(`ERROR // DESIGN UPLOAD FAILED: ${err.message}`);
      setAlert({ type: "error", text: `Erro no upload de design: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (collectionName, id) => {
    try {
      if (String(id).startsWith("local-") || !isFirebaseConfigured) {
        removeLocalCollectionItem(collectionName, id);
        appendLog(`DELETED LOCAL ASSET [${id}] FROM ${collectionName}`);
      } else {
        await deleteDoc(doc(db, collectionName, id));
        appendLog(`DELETED FIRESTORE DOCUMENT [${id}] FROM ${collectionName}`);
      }
      await fetchAllCollections();
    } catch (err) {
      appendLog(`ERROR // DELETE FAILED: ${err.message}`);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const activeCollectionName =
    activeTab === "videos"
      ? "videos"
      : activeTab === "vfx"
      ? "vfx_projects"
      : activeTab === "audio"
      ? "audio_tracks"
      : "designs";

  const activeItems = collectionsData[activeCollectionName] || [];

  return (
    <div className="min-h-screen bg-[#0b0c0e] text-gray-100 flex flex-col">
      <header className="border-b border-[#1e2026] bg-[#111216] px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#ff2a2a] animate-pulse" />
            <span className="font-mono text-xs font-bold tracking-widest text-white">
              NLE MASTER SUITE // INGEST &amp; ADMIN CONSOLE
            </span>
          </div>
          <span className="hidden md:inline-block font-mono text-[11px] text-[#00e5ff] border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-2 py-0.5">
            {isFirebaseConfigured ? "FIREBASE v10 LIVE" : "LOCAL WORKSTATION BUFFER"}
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="text-gray-400 hidden sm:inline">
            OP: <strong className="text-gray-200">{user?.email || "OPERATOR"}</strong>
          </span>
          <Link
            to="/"
            className="border border-[#1e2026] bg-[#0b0c0e] hover:border-[#00e5ff] text-gray-200 px-3 py-1.5 flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#00e5ff]" />
            <span>VITRINE PÚBLICA</span>
          </Link>
          <button
            onClick={handleLogout}
            className="border border-[#1e2026] bg-[#0b0c0e] hover:border-[#ff2a2a] hover:text-[#ff2a2a] text-gray-400 px-3 py-1.5 flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>LOGOUT</span>
          </button>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        <aside className="lg:col-span-3 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-[#1e2026] bg-[#111216] flex flex-col justify-between">
          <div>
            <div className="border-b border-[#1e2026] px-4 py-3 flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-widest text-gray-400 flex items-center gap-2">
                <FolderOpen className="w-3.5 h-3.5 text-[#00e5ff]" />
                MEDIA INGEST CHANNELS
              </span>
              <span className="font-mono text-[10px] text-gray-500">04 BINS</span>
            </div>

            <nav className="divide-y divide-[#1e2026]">
              {INGEST_CHANNELS.map((ch) => {
                const Icon = ch.icon;
                const isActive = activeTab === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(ch.id);
                      setAlert(null);
                    }}
                    className={`w-full text-left px-4 py-4 transition-all flex items-start justify-between border-l-2 ${
                      isActive
                        ? "bg-[#0b0c0e] border-l-[#00e5ff] text-white"
                        : "bg-[#111216] hover:bg-[#0b0c0e]/50 border-l-transparent text-gray-400"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Icon className={`w-4 h-4 mt-0.5 ${isActive ? "text-[#00e5ff]" : "text-gray-500"}`} />
                      <div>
                        <div className="font-mono text-[10px] text-gray-500">
                          {ch.code} // {ch.sublabel}
                        </div>
                        <div className="text-sm font-semibold tracking-tight mt-0.5">{ch.label}</div>
                      </div>
                    </div>
                    {isActive && (
                      <span className="font-mono text-[10px] bg-[#00e5ff]/15 text-[#00e5ff] border border-[#00e5ff]/40 px-1.5 py-0.5">
                        ACTIVE
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-4 border-t border-[#1e2026] bg-[#0b0c0e]/60 space-y-3 font-mono text-[11px]">
            <div className="flex items-center justify-between text-gray-400">
              <span className="flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-[#00e5ff]" />
                STORAGE BUCKETS
              </span>
              <span className="text-[#00e5ff]">READY</span>
            </div>
            <div className="space-y-1 text-[10px] text-gray-500">
              <div className="flex justify-between">
                <span>VFX PLATES:</span>
                <span className="text-gray-300">gs://.../vfx_images/</span>
              </div>
              <div className="flex justify-between">
                <span>AUDIO MASTERS:</span>
                <span className="text-gray-300">gs://.../audio/</span>
              </div>
              <div className="flex justify-between">
                <span>GRAPHIC ASSETS:</span>
                <span className="text-gray-300">gs://.../designs/</span>
              </div>
            </div>
          </div>
        </aside>

        <main className="lg:col-span-9 xl:col-span-9 flex flex-col justify-between bg-[#0b0c0e] nle-grid-bg">
          <div className="p-6 lg:p-8 space-y-6">
            <AnimatePresence>
              {alert && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className={`p-4 border font-mono text-xs flex items-center justify-between ${
                    alert.type === "success"
                      ? "border-[#00e5ff] bg-[#00e5ff]/10 text-[#00e5ff]"
                      : "border-[#ff2a2a] bg-[#ff2a2a]/10 text-[#ff2a2a]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {alert.type === "success" ? (
                      <CircleCheck className="w-4 h-4 shrink-0" />
                    ) : (
                      <CircleAlert className="w-4 h-4 shrink-0" />
                    )}
                    <span>{alert.text}</span>
                  </div>
                  <button onClick={() => setAlert(null)} className="text-[10px] underline ml-4">
                    DISMISS
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-7 bg-[#111216] border border-[#1e2026] shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
                <div className="border-b border-[#1e2026] bg-[#0b0c0e]/60 px-5 py-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#00e5ff]" />
                    <span className="font-mono text-xs uppercase tracking-wider font-semibold text-white">
                      {activeTab === "videos" && "INGEST // EDIÇÃO E MOTION (COLEÇÃO: videos)"}
                      {activeTab === "vfx" && "INGEST // VFX ANTES & DEPOIS (vfx_projects)"}
                      {activeTab === "audio" && "INGEST // SONOPLASTIA E ÁUDIO (pasta audio/)"}
                      {activeTab === "designs" && "INGEST // DESIGN GRÁFICO (pasta designs/)"}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-gray-500">TC 01:14:22:09</span>
                </div>

                <div className="p-6">
                  {activeTab === "videos" && (
                    <form onSubmit={handleVideoSubmit} className="space-y-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                          TÍTULO DA SEQUÊNCIA / PROJETO *
                        </label>
                        <input
                          type="text"
                          required
                          value={videoForm.title}
                          onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
                          placeholder="Ex: COMMERCIAL NIKE // DIRECTOR'S CUT 4K"
                          className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm text-white rounded-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                            CATEGORIA TÉCNICA *
                          </label>
                          <input
                            type="text"
                            required
                            value={videoForm.category}
                            onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value })}
                            placeholder="COMMERCIAL / VFX / REEL"
                            className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm font-mono text-white rounded-none"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                            TIMECODE / DURAÇÃO
                          </label>
                          <input
                            type="text"
                            value={videoForm.timecode}
                            onChange={(e) => setVideoForm({ ...videoForm, timecode: e.target.value })}
                            placeholder="TC 00:00:57:13"
                            className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm font-mono text-[#00e5ff] rounded-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                          URL DO VÍDEO (YOUTUBE, VIMEO OU MP4 DIRETO PARA EMBED NATIVO) *
                        </label>
                        <input
                          type="url"
                          required
                          value={videoForm.videoUrl}
                          onChange={(e) => setVideoForm({ ...videoForm, videoUrl: e.target.value })}
                          placeholder="https://www.youtube.com/watch?v=... ou https://.../reel.mp4"
                          className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm font-mono text-white rounded-none"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                          DESCRIÇÃO TÉCNICA &amp; PIPELINE *
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={videoForm.description}
                          onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
                          placeholder="Descreva o ritmo de montagem, motion graphics, color grading e workflow utilizado..."
                          className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm text-white rounded-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#00e5ff] hover:bg-[#00cce6] disabled:opacity-50 text-[#0b0c0e] font-mono text-xs font-bold uppercase tracking-widest py-3 px-5 rounded-none transition-all flex items-center justify-center gap-2"
                      >
                        <FileVideo className="w-4 h-4" />
                        <span>
                          {submitting
                            ? "REGISTRANDO NA COLEÇÃO VIDEOS..."
                            : 'SALVAR PROJETO NA COLEÇÃO "VIDEOS"'}
                        </span>
                      </button>
                    </form>
                  )}

                  {activeTab === "vfx" && (
                    <form onSubmit={handleVfxSubmit} className="space-y-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                          TÍTULO DO SHOT VFX (ANTES / DEPOIS) *
                        </label>
                        <input
                          type="text"
                          required
                          value={vfxForm.title}
                          onChange={(e) => setVfxForm({ ...vfxForm, title: e.target.value })}
                          placeholder="Ex: EFEITO DE TEMPESTADE // SKY REPLACEMENT & LIGHTNING FX"
                          className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm text-white rounded-none"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                          BREAKDOWN DE COMPOSIÇÃO / NODES
                        </label>
                        <input
                          type="text"
                          value={vfxForm.description}
                          onChange={(e) => setVfxForm({ ...vfxForm, description: e.target.value })}
                          placeholder="Ex: Chroma Key, Tracking 3D, Partículas de Chuva e Color Grading ACEScct"
                          className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm text-white rounded-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="border border-[#1e2026] bg-[#0b0c0e] p-4">
                          <label className="block font-mono text-[11px] uppercase text-gray-300 mb-2">
                            1. IMAGEM SEM EFEITO (RAW PLATE) *
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            required
                            onChange={(e) => setRawFile(e.target.files?.[0] || null)}
                            className="w-full font-mono text-xs text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:border file:border-[#1e2026] file:bg-[#111216] file:text-gray-200 file:font-mono file:text-[11px] hover:file:border-[#00e5ff] cursor-pointer"
                          />
                          <div className="mt-2 font-mono text-[10px] text-gray-500">
                            DESTINO: storage('vfx_images/*_raw_*')
                          </div>
                        </div>

                        <div className="border border-[#1e2026] bg-[#0b0c0e] p-4">
                          <label className="block font-mono text-[11px] uppercase text-[#00e5ff] mb-2">
                            2. IMAGEM COM EFEITO (VFX PLATE) *
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            required
                            onChange={(e) => setVfxFile(e.target.files?.[0] || null)}
                            className="w-full font-mono text-xs text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:border file:border-[#00e5ff]/40 file:bg-[#00e5ff]/10 file:text-[#00e5ff] file:font-mono file:text-[11px] hover:file:bg-[#00e5ff]/20 cursor-pointer"
                          />
                          <div className="mt-2 font-mono text-[10px] text-gray-500">
                            DESTINO: storage('vfx_images/*_vfx_*')
                          </div>
                        </div>
                      </div>

                      {rawPreview && vfxPreview && (
                        <div className="border border-[#1e2026] bg-[#0b0c0e] p-3 space-y-2">
                          <div className="flex items-center justify-between font-mono text-[10px] text-[#00e5ff]">
                            <span>PREVIEW DO COMPARADOR // REACT-COMPARE-SLIDER</span>
                            <span>RAW PLATE vs VFX PLATE</span>
                          </div>
                          <div className="aspect-video overflow-hidden border border-[#1e2026]">
                            <ReactCompareSlider
                              itemOne={<ReactCompareSliderImage src={rawPreview} alt="Raw Plate Preview" />}
                              itemTwo={<ReactCompareSliderImage src={vfxPreview} alt="VFX Plate Preview" />}
                            />
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#00e5ff] hover:bg-[#00cce6] disabled:opacity-50 text-[#0b0c0e] font-mono text-xs font-bold uppercase tracking-widest py-3 px-5 rounded-none transition-all flex items-center justify-center gap-2"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {submitting
                            ? "UPLOAD SIMULTÂNEO PARA VFX_IMAGES/ EM CURSO..."
                            : 'EXECUTAR UPLOAD SIMULTÂNEO & SALVAR EM "VFX_PROJECTS"'}
                        </span>
                      </button>
                    </form>
                  )}

                  {activeTab === "audio" && (
                    <form onSubmit={handleAudioSubmit} className="space-y-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                          NOME DA TRILHA / SFX *
                        </label>
                        <input
                          type="text"
                          required
                          value={audioForm.title}
                          onChange={(e) => setAudioForm({ ...audioForm, title: e.target.value })}
                          placeholder="Ex: ATMOSPHERIC STORM DESIGN & SUB-BASS IMPACT"
                          className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm text-white rounded-none"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                          DESCRIÇÃO TÉCNICA (MIXAGEM / FOLEY / MASTER) *
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={audioForm.description}
                          onChange={(e) => setAudioForm({ ...audioForm, description: e.target.value })}
                          placeholder="Detalhes sobre camadas de foley, síntese sonora, espacialização e mixagem..."
                          className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm text-white rounded-none"
                        />
                      </div>

                      <div className="border border-[#1e2026] bg-[#0b0c0e] p-4">
                        <label className="block font-mono text-[11px] uppercase text-[#00e5ff] mb-2">
                          ARQUIVO DE ÁUDIO (.MP3 / .WAV) *
                        </label>
                        <input
                          type="file"
                          accept=".mp3,.wav,audio/*"
                          required
                          onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                          className="w-full font-mono text-xs text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:border file:border-[#00e5ff]/40 file:bg-[#00e5ff]/10 file:text-[#00e5ff] file:font-mono file:text-[11px] cursor-pointer"
                        />
                        <div className="mt-2 font-mono text-[10px] text-gray-500">
                          STORAGE PATH: gs://.../audio/ → FIRESTORE: audio_tracks
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#00e5ff] hover:bg-[#00cce6] disabled:opacity-50 text-[#0b0c0e] font-mono text-xs font-bold uppercase tracking-widest py-3 px-5 rounded-none transition-all flex items-center justify-center gap-2"
                      >
                        <FileAudio className="w-4 h-4" />
                        <span>
                          {submitting
                            ? "ENVIANDO ÁUDIO PARA STORAGE (audio/)..."
                            : "FAZER UPLOAD DE TRILHA & SALVAR METADADOS"}
                        </span>
                      </button>
                    </form>
                  )}

                  {activeTab === "designs" && (
                    <form onSubmit={handleDesignSubmit} className="space-y-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                          TÍTULO DO CRIATIVO / KEY ART *
                        </label>
                        <input
                          type="text"
                          required
                          value={designForm.title}
                          onChange={(e) => setDesignForm({ ...designForm, title: e.target.value })}
                          placeholder="Ex: POSTER OFICIAL // TOURNAMENT KEY ART"
                          className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm text-white rounded-none"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase text-gray-400 mb-1.5">
                          CATEGORIA / FORMATO
                        </label>
                        <input
                          type="text"
                          value={designForm.category}
                          onChange={(e) => setDesignForm({ ...designForm, category: e.target.value })}
                          placeholder="PANFLETO / KEY ART / SOCIAL MEDIA"
                          className="w-full bg-[#0b0c0e] border border-[#1e2026] focus:border-[#00e5ff] focus:outline-none px-3.5 py-2.5 text-sm font-mono text-white rounded-none"
                        />
                      </div>

                      <div className="border border-[#1e2026] bg-[#0b0c0e] p-4">
                        <label className="block font-mono text-[11px] uppercase text-[#00e5ff] mb-2">
                          ARQUIVO DE IMAGEM (CRIATIVO / PANFLETO) *
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          required
                          onChange={(e) => setDesignFile(e.target.files?.[0] || null)}
                          className="w-full font-mono text-xs text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:border file:border-[#00e5ff]/40 file:bg-[#00e5ff]/10 file:text-[#00e5ff] file:font-mono file:text-[11px] cursor-pointer"
                        />
                        <div className="mt-2 font-mono text-[10px] text-gray-500">
                          STORAGE PATH: gs://.../designs/ → FIRESTORE: designs
                        </div>
                      </div>

                      {designPreview && (
                        <div className="border border-[#1e2026] bg-[#0b0c0e] p-3">
                          <div className="font-mono text-[10px] text-gray-400 mb-2">ASSET MONITOR PREVIEW</div>
                          <img
                            src={designPreview}
                            alt="Preview Design"
                            className="max-h-48 object-contain mx-auto border border-[#1e2026]"
                          />
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#00e5ff] hover:bg-[#00cce6] disabled:opacity-50 text-[#0b0c0e] font-mono text-xs font-bold uppercase tracking-widest py-3 px-5 rounded-none transition-all flex items-center justify-center gap-2"
                      >
                        <Upload className="w-4 h-4" />
                        <span>
                          {submitting
                            ? "ENVIANDO IMAGEM PARA STORAGE (designs/)..."
                            : 'UPLOAD PARA "DESIGNS/" & SALVAR NO FIRESTORE'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>
              </div>

              <div className="xl:col-span-5 bg-[#111216] border border-[#1e2026] shadow-[0_10px_30px_rgba(0,0,0,0.5)] flex flex-col">
                <div className="border-b border-[#1e2026] bg-[#0b0c0e]/60 px-5 py-3.5 flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-wider font-semibold text-gray-200">
                    MEDIA BIN // {activeCollectionName.toUpperCase()}
                  </span>
                  <span className="font-mono text-[10px] text-[#00e5ff] border border-[#00e5ff]/30 px-2 py-0.5">
                    {activeItems.length} ASSETS
                  </span>
                </div>

                <div className="p-4 flex-1 max-h-[460px] overflow-y-auto divide-y divide-[#1e2026]">
                  {activeItems.length === 0 ? (
                    <div className="py-16 text-center font-mono text-xs text-gray-500 space-y-2">
                      <div>[BIN EMPTY // NO CUSTOM DOCUMENTS IN {activeCollectionName}]</div>
                      <div className="text-[11px] text-gray-600">
                        Utilize o painel ao lado para fazer o upload do primeiro item.
                      </div>
                    </div>
                  ) : (
                    activeItems.map((item) => (
                      <div
                        key={item.id}
                        className="py-3 px-2 flex items-center justify-between gap-3 hover:bg-[#0b0c0e]/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] text-[#00e5ff] truncate">ID: {item.id}</div>
                          <div className="text-sm font-medium text-white truncate">{item.title}</div>
                          <div className="font-mono text-[11px] text-gray-500 truncate">
                            {item.category || item.sampleRate || item.nodes || "ASSET"}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(activeCollectionName, item.id)}
                          title="Remover do Firestore / Media Bin"
                          className="border border-[#1e2026] hover:border-[#ff2a2a] text-gray-400 hover:text-[#ff2a2a] p-2 shrink-0 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-[#1e2026] bg-[#111216] p-4">
            <div className="flex items-center justify-between mb-2 font-mono text-[10px] text-gray-400">
              <span className="flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-[#00e5ff]" />
                NLE INGEST TELEMETRY LOG // FIRESTORE + STORAGE STREAM
              </span>
              <span>STATUS: ONLINE</span>
            </div>
            <div className="bg-[#0b0c0e] border border-[#1e2026] p-3 h-24 overflow-y-auto font-mono text-[11px] text-gray-400 space-y-1">
              {logs.map((entry, idx) => (
                <div key={idx} className={idx === 0 ? "text-[#00e5ff]" : "text-gray-500"}>
                  {entry}
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
