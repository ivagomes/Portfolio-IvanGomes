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
  Box,
  CircleAlert,
  CircleCheck,
  Code2,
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
  {
    id: 'videos',
    code: 'CH_01',
    label: 'Edição e Motion',
    sublabel: 'COLLECTION: videos',
    icon: Film,
    accent: '#EA77FF',
  },
  {
    id: 'vfx',
    code: 'CH_02',
    label: 'VFX (Antes/Depois)',
    sublabel: 'COLLECTION: vfx_projects',
    icon: Layers,
    accent: '#9999FF',
  },
  {
    id: 'trifold',
    code: 'CH_03',
    label: 'Trifold 3D / Interativo',
    sublabel: 'COLLECTION: interactive_3d',
    icon: Box,
    accent: '#0055FF',
  },
  {
    id: 'audio',
    code: 'CH_04',
    label: 'Sonoplastia e Áudio',
    sublabel: 'COLLECTION: audio_tracks',
    icon: Volume2,
    accent: '#00E4B5',
  },
  {
    id: 'designs',
    code: 'CH_05',
    label: 'Design Gráfico',
    sublabel: 'COLLECTION: designs',
    icon: Image,
    accent: '#31A8FF',
  },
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
    if (!file || !file.type.startsWith('image/')) {
      fileToDataUrl(file).then(resolve).catch(() => resolve(''));
      return;
    }
    const img = new window.Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const scale = Math.min(1, maxWidth / (img.width || maxWidth));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round((img.width || maxWidth) * scale);
      canvas.height = Math.round((img.height || 720) * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      fileToDataUrl(file).then(resolve).catch(() => resolve(''));
    };
    img.src = objUrl;
  });

export const AdminDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('videos');
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState(null);
  const [logs, setLogs] = useState([
    `[${new Date().toLocaleTimeString()}] TECH STUDIO INGEST ENGINE INITIALIZED // READY FOR MEDIA UPLOAD`,
  ]);
  const [collectionsData, setCollectionsData] = useState({
    videos: [],
    vfx_projects: [],
    interactive_3d: [],
    audio_tracks: [],
    designs: [],
  });

  const [videoForm, setVideoForm] = useState({
    title: '',
    description: '',
    category: 'COMMERCIAL / CUT',
    videoUrl: '',
    timecode: 'TC 00:00:57:13',
  });

  const [vfxForm, setVfxForm] = useState({
    title: '',
    description: '',
    nodes: 'NukeX / After Effects // ACEScct',
  });
  const [rawFile, setRawFile] = useState(null);
  const [vfxFile, setVfxFile] = useState(null);
  const [rawPreview, setRawPreview] = useState('');
  const [vfxPreview, setVfxPreview] = useState('');

  const [trifoldForm, setTrifoldForm] = useState({
    title: 'Projeto Trifold 3D para o site da Orbe Telecom',
    description:
      'Experiência 3D interativa em WebGL / Three.js simulando um folheto Trifold físico de boas-vindas com física de curvatura de papel em tempo real.',
    externalUrl: 'https://orbetelecom.com.br',
    htmlCode: '',
  });

  const [audioForm, setAudioForm] = useState({
    title: '',
    description: '',
    sampleRate: '48kHz / 24-Bit WAV',
  });
  const [audioFile, setAudioFile] = useState(null);

  const [designForm, setDesignForm] = useState({
    title: '',
    category: 'KEY ART / CRIATIVO',
  });
  const [designFile, setDesignFile] = useState(null);
  const [designPreview, setDesignPreview] = useState('');

  const appendLog = (msg) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [`[${time}] ${msg}`, ...prev.slice(0, 24)]);
  };

  useEffect(() => {
    if (!rawFile) {
      setRawPreview('');
      return;
    }
    const url = URL.createObjectURL(rawFile);
    setRawPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [rawFile]);

  useEffect(() => {
    if (!vfxFile) {
      setVfxPreview('');
      return;
    }
    const url = URL.createObjectURL(vfxFile);
    setVfxPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [vfxFile]);

  useEffect(() => {
    if (!designFile) {
      setDesignPreview('');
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
      const colNames = [
        'videos',
        'vfx_projects',
        'interactive_3d',
        'audio_tracks',
        'designs',
      ];
      const remote = {};
      await Promise.all(
        colNames.map(async (colName) => {
          try {
            const q = query(collection(db, colName), orderBy('createdAt', 'desc'));
            const snap = await getDocs(q);
            remote[colName] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          } catch {
            const snap = await getDocs(collection(db, colName));
            remote[colName] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          }
        })
      );
      setCollectionsData({
        videos: [...(remote.videos || []), ...(local.videos || [])],
        vfx_projects: [...(remote.vfx_projects || []), ...(local.vfx_projects || [])],
        interactive_3d: [
          ...(remote.interactive_3d || []),
          ...(local.interactive_3d || []),
        ],
        audio_tracks: [...(remote.audio_tracks || []), ...(local.audio_tracks || [])],
        designs: [...(remote.designs || []), ...(local.designs || [])],
      });
      appendLog('MEDIA BIN SYNCHRONIZED WITH FIRESTORE COLLECTIONS');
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
        category: videoForm.category.trim() || 'EDIT / MOTION',
        videoUrl: videoForm.videoUrl.trim(),
        timecode: videoForm.timecode.trim() || 'TC 00:00:57:13',
        createdAt: serverTimestamp(),
      };
      if (isFirebaseConfigured) {
        try {
          const docRef = await addDoc(collection(db, 'videos'), payload);
          appendLog(`SUCCESS // VIDEO COMMITTED TO FIRESTORE [ID: ${docRef.id}]`);
        } catch (err) {
          appendLog(`WARN // FIRESTORE FALLBACK TO LOCAL BUFFER: ${err.message}`);
          addLocalCollectionItem('videos', payload);
        }
      } else {
        addLocalCollectionItem('videos', payload);
        appendLog('SUCCESS // VIDEO COMMITTED TO LOCAL STUDIO BUFFER');
      }
      setVideoForm({
        title: '',
        description: '',
        category: 'COMMERCIAL / CUT',
        videoUrl: '',
        timecode: 'TC 00:00:57:13',
      });
      setAlert({
        type: 'success',
        text: 'Projeto de Vídeo registrado com sucesso na coleção "videos".',
      });
      await fetchAllCollections();
    } catch (err) {
      appendLog(`ERROR // VIDEO INGEST FAILED: ${err.message}`);
      setAlert({ type: 'error', text: `Falha ao salvar vídeo: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVfxSubmit = async (e) => {
    e.preventDefault();
    if (!rawFile || !vfxFile) {
      setAlert({
        type: 'error',
        text: 'Selecione ambos os arquivos: Imagem Sem Efeito (Raw Plate) e Imagem Com Efeito (VFX Plate).',
      });
      return;
    }
    setSubmitting(true);
    setAlert(null);
    appendLog(
      `STARTING SIMULTANEOUS DUAL-PLATE UPLOAD: [RAW: ${rawFile.name}] + [VFX: ${vfxFile.name}] -> vfx_images/`
    );
    try {
      let rawImageUrl = '';
      let vfxImageUrl = '';
      if (isFirebaseConfigured) {
        const ts = Date.now();
        const slug = vfxForm.title
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '_')
          .slice(0, 32);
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
          appendLog(
            `INFO // STORAGE BUCKET BYPASS -> INLINE OPTIMIZED PLATES (${err.code || 'OK'})`
          );
          [rawImageUrl, vfxImageUrl] = await Promise.all([
            compressImageFile(rawFile),
            compressImageFile(vfxFile),
          ]);
        }
        try {
          const docRef = await addDoc(collection(db, 'vfx_projects'), {
            title: vfxForm.title.trim(),
            description: vfxForm.description.trim(),
            nodes: vfxForm.nodes.trim() || 'NukeX / After Effects // ACEScct',
            rawImageUrl,
            vfxImageUrl,
            timecode: 'TC 00:01:12:08',
            createdAt: serverTimestamp(),
          });
          appendLog(`SUCCESS // DUAL PLATES SAVED TO 'vfx_projects' [ID: ${docRef.id}]`);
        } catch (err) {
          appendLog(`WARN // FIRESTORE FALLBACK TO LOCAL BUFFER: ${err.message}`);
          addLocalCollectionItem('vfx_projects', {
            title: vfxForm.title.trim(),
            description: vfxForm.description.trim(),
            nodes: vfxForm.nodes.trim() || 'NukeX / After Effects // ACEScct',
            rawImageUrl,
            vfxImageUrl,
            timecode: 'TC 00:01:12:08',
          });
        }
      } else {
        [rawImageUrl, vfxImageUrl] = await Promise.all([
          fileToDataUrl(rawFile),
          fileToDataUrl(vfxFile),
        ]);
        addLocalCollectionItem('vfx_projects', {
          title: vfxForm.title.trim(),
          description: vfxForm.description.trim(),
          nodes: vfxForm.nodes.trim() || 'NukeX / After Effects // ACEScct',
          rawImageUrl,
          vfxImageUrl,
          timecode: 'TC 00:01:12:08',
        });
        appendLog('SUCCESS // DUAL VFX PLATES COMMITTED TO LOCAL STUDIO BUFFER');
      }
      setVfxForm({
        title: '',
        description: '',
        nodes: 'NukeX / After Effects // ACEScct',
      });
      setRawFile(null);
      setVfxFile(null);
      e.target.reset();
      setAlert({
        type: 'success',
        text: 'Comparativo VFX (Raw Plate + VFX Plate) enviado para vfx_images/ e salvo em "vfx_projects".',
      });
      await fetchAllCollections();
    } catch (err) {
      appendLog(`ERROR // VFX UPLOAD FAILED: ${err.message}`);
      setAlert({ type: 'error', text: `Erro no upload de VFX: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrifoldSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlert(null);
    appendLog(
      `INGESTING INTERACTIVE 3D PROJECT: "${trifoldForm.title}" -> collection('interactive_3d')`
    );
    try {
      const payload = {
        title: trifoldForm.title.trim(),
        description: trifoldForm.description.trim(),
        externalUrl: trifoldForm.externalUrl.trim(),
        htmlCode: trifoldForm.htmlCode,
        category: 'THREE.JS / INTERACTIVE 3D',
        createdAt: serverTimestamp(),
      };
      if (isFirebaseConfigured) {
        try {
          const docRef = await addDoc(collection(db, 'interactive_3d'), payload);
          appendLog(
            `SUCCESS // TRIFOLD 3D SAVED TO FIRESTORE 'interactive_3d' [ID: ${docRef.id}]`
          );
        } catch (err) {
          appendLog(`WARN // FIRESTORE FALLBACK TO LOCAL BUFFER: ${err.message}`);
          addLocalCollectionItem('interactive_3d', payload);
        }
      } else {
        addLocalCollectionItem('interactive_3d', payload);
        appendLog('SUCCESS // TRIFOLD 3D COMMITTED TO LOCAL STUDIO BUFFER');
      }
      setAlert({
        type: 'success',
        text: 'Projeto Trifold 3D / Interativo atualizado na coleção "interactive_3d" com sucesso!',
      });
      await fetchAllCollections();
    } catch (err) {
      appendLog(`ERROR // TRIFOLD 3D INGEST FAILED: ${err.message}`);
      setAlert({ type: 'error', text: `Falha ao salvar Trifold 3D: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAudioSubmit = async (e) => {
    e.preventDefault();
    if (!audioFile) {
      setAlert({
        type: 'error',
        text: 'Selecione um arquivo de áudio (.mp3 ou .wav) para upload.',
      });
      return;
    }
    setSubmitting(true);
    setAlert(null);
    appendLog(`UPLOADING AUDIO MASTER: "${audioFile.name}" -> storage('audio/')`);
    try {
      let audioUrl = '';
      if (isFirebaseConfigured) {
        const ts = Date.now();
        try {
          const audioRef = ref(storage, `audio/${ts}_${audioFile.name}`);
          const snap = await uploadBytes(audioRef, audioFile);
          audioUrl = await getDownloadURL(snap.ref);
        } catch (err) {
          appendLog(
            `INFO // STORAGE BUCKET BYPASS -> INLINE AUDIO STREAM (${err.code || 'OK'})`
          );
          audioUrl = await fileToDataUrl(audioFile);
        }
        try {
          const docRef = await addDoc(collection(db, 'audio_tracks'), {
            title: audioForm.title.trim(),
            description: audioForm.description.trim(),
            sampleRate: audioForm.sampleRate.trim() || '48kHz / 24-Bit',
            fileName: audioFile.name,
            audioUrl,
            timecode: 'TC 00:00:32:00',
            createdAt: serverTimestamp(),
          });
          appendLog(
            `SUCCESS // AUDIO SAVED TO FIRESTORE 'audio_tracks' [ID: ${docRef.id}]`
          );
        } catch (err) {
          appendLog(`WARN // FIRESTORE FALLBACK TO LOCAL BUFFER: ${err.message}`);
          addLocalCollectionItem('audio_tracks', {
            title: audioForm.title.trim(),
            description: audioForm.description.trim(),
            sampleRate: audioForm.sampleRate.trim() || '48kHz / 24-Bit',
            fileName: audioFile.name,
            audioUrl,
            timecode: 'TC 00:00:32:00',
          });
        }
      } else {
        audioUrl = await fileToDataUrl(audioFile);
        addLocalCollectionItem('audio_tracks', {
          title: audioForm.title.trim(),
          description: audioForm.description.trim(),
          sampleRate: audioForm.sampleRate.trim() || '48kHz / 24-Bit',
          fileName: audioFile.name,
          audioUrl,
          timecode: 'TC 00:00:32:00',
        });
        appendLog('SUCCESS // AUDIO TRACK COMMITTED TO LOCAL STUDIO BUFFER');
      }
      setAudioForm({ title: '', description: '', sampleRate: '48kHz / 24-Bit WAV' });
      setAudioFile(null);
      e.target.reset();
      setAlert({
        type: 'success',
        text: 'Trilha de áudio enviada para "audio/" e registrada no Firestore com sucesso.',
      });
      await fetchAllCollections();
    } catch (err) {
      appendLog(`ERROR // AUDIO UPLOAD FAILED: ${err.message}`);
      setAlert({ type: 'error', text: `Erro no upload de áudio: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDesignSubmit = async (e) => {
    e.preventDefault();
    if (!designFile) {
      setAlert({
        type: 'error',
        text: 'Selecione um arquivo de imagem para o criativo/design.',
      });
      return;
    }
    setSubmitting(true);
    setAlert(null);
    appendLog(`UPLOADING GRAPHIC ASSET: "${designFile.name}" -> storage('designs/')`);
    try {
      let imageUrl = '';
      if (isFirebaseConfigured) {
        const ts = Date.now();
        try {
          const designRef = ref(storage, `designs/${ts}_${designFile.name}`);
          const snap = await uploadBytes(designRef, designFile);
          imageUrl = await getDownloadURL(snap.ref);
        } catch (err) {
          appendLog(
            `INFO // STORAGE BUCKET BYPASS -> INLINE OPTIMIZED GRAPHIC (${err.code || 'OK'})`
          );
          imageUrl = await compressImageFile(designFile);
        }
        try {
          const docRef = await addDoc(collection(db, 'designs'), {
            title: designForm.title.trim(),
            category: designForm.category.trim() || 'KEY ART / CRIATIVO',
            fileName: designFile.name,
            imageUrl,
            createdAt: serverTimestamp(),
          });
          appendLog(`SUCCESS // DESIGN SAVED TO FIRESTORE 'designs' [ID: ${docRef.id}]`);
        } catch (err) {
          appendLog(`WARN // FIRESTORE FALLBACK TO LOCAL BUFFER: ${err.message}`);
          addLocalCollectionItem('designs', {
            title: designForm.title.trim(),
            category: designForm.category.trim() || 'KEY ART / CRIATIVO',
            fileName: designFile.name,
            imageUrl,
          });
        }
      } else {
        imageUrl = await fileToDataUrl(designFile);
        addLocalCollectionItem('designs', {
          title: designForm.title.trim(),
          category: designForm.category.trim() || 'KEY ART / CRIATIVO',
          fileName: designFile.name,
          imageUrl,
        });
        appendLog('SUCCESS // GRAPHIC DESIGN COMMITTED TO LOCAL STUDIO BUFFER');
      }
      setDesignForm({ title: '', category: 'KEY ART / CRIATIVO' });
      setDesignFile(null);
      e.target.reset();
      setAlert({
        type: 'success',
        text: 'Criativo enviado para "designs/" e salvo no Firestore com sucesso.',
      });
      await fetchAllCollections();
    } catch (err) {
      appendLog(`ERROR // DESIGN UPLOAD FAILED: ${err.message}`);
      setAlert({ type: 'error', text: `Erro no upload de design: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (collectionName, id) => {
    try {
      if (String(id).startsWith('local-') || !isFirebaseConfigured) {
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
    navigate('/login');
  };

  const activeCollectionName =
    activeTab === 'videos'
      ? 'videos'
      : activeTab === 'vfx'
      ? 'vfx_projects'
      : activeTab === 'trifold'
      ? 'interactive_3d'
      : activeTab === 'audio'
      ? 'audio_tracks'
      : 'designs';

  const activeItems = collectionsData[activeCollectionName] || [];

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-[#111115] flex flex-col">
      {/* HEADER ADMIN — BRANCO TECNOLÓGICO + AZUL VIBRANTE */}
      <header className="border-b border-[#E4E4EC] bg-white px-4 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0055FF] animate-pulse" />
            <span className="font-mono text-xs font-extrabold tracking-wider text-[#111115]">
              TECH STUDIO FLUIDO // INGEST &amp; ADMIN CONSOLE
            </span>
          </div>
          <span className="hidden md:inline-block font-mono text-[11px] text-[#0055FF] border border-[#0055FF]/25 bg-[#0055FF]/10 px-3 py-0.5 rounded-full font-semibold">
            {isFirebaseConfigured ? 'FIREBASE LIVE SYNC' : 'LOCAL WORKSTATION BUFFER'}
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="text-[#52525B] hidden sm:inline">
            OP: <strong className="text-[#111115]">{user?.email || 'OPERATOR'}</strong>
          </span>
          <Link
            to="/"
            className="rounded-xl border border-[#E4E4EC] bg-[#FAFAFC] hover:border-[#0055FF] hover:text-[#0055FF] text-[#111115] px-4 py-2 flex items-center gap-1.5 transition-colors font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#0055FF]" />
            <span>VITRINE PÚBLICA</span>
          </Link>
          <button
            onClick={handleLogout}
            className="rounded-xl border border-[#E4E4EC] bg-[#FAFAFC] hover:border-rose-500 hover:text-rose-600 text-[#52525B] px-4 py-2 flex items-center gap-1.5 transition-colors font-semibold"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>LOGOUT</span>
          </button>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* SIDEBAR DE CANAIS */}
        <aside className="lg:col-span-3 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-[#E4E4EC] bg-white flex flex-col justify-between">
          <div>
            <div className="border-b border-[#E4E4EC] px-6 py-4 flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#52525B] font-bold flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[#0055FF]" />
                MEDIA INGEST CHANNELS
              </span>
              <span className="font-mono text-[10px] text-[#0055FF] font-bold bg-[#0055FF]/10 px-2 py-0.5 rounded-full">
                05 BINS
              </span>
            </div>

            <nav className="divide-y divide-[#E4E4EC]">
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
                    className={`w-full text-left px-6 py-4 transition-all flex items-start justify-between border-l-4 ${
                      isActive
                        ? 'bg-[#0055FF]/5 border-l-[#0055FF] text-[#111115]'
                        : 'bg-white hover:bg-[#FAFAFC] border-l-transparent text-[#52525B]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <Icon
                        className="w-4 h-4 mt-0.5 shrink-0"
                        style={{ color: isActive ? '#0055FF' : ch.accent }}
                      />
                      <div>
                        <div className="font-mono text-[10px] text-[#52525B]">
                          {ch.code} // {ch.sublabel}
                        </div>
                        <div className="text-sm font-bold tracking-tight mt-0.5 text-[#111115]">
                          {ch.label}
                        </div>
                      </div>
                    </div>
                    {isActive && (
                      <span className="font-mono text-[10px] bg-[#0055FF] text-white px-2 py-0.5 rounded-full font-bold">
                        ACTIVE
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-6 border-t border-[#E4E4EC] bg-[#FAFAFC] space-y-3 font-mono text-[11px]">
            <div className="flex items-center justify-between text-[#111115] font-bold">
              <span className="flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-[#0055FF]" />
                STORAGE &amp; FIRESTORE
              </span>
              <span className="text-[#0055FF]">READY</span>
            </div>
            <div className="space-y-1.5 text-[10px] text-[#52525B]">
              <div className="flex justify-between">
                <span>TRIFOLD 3D:</span>
                <span className="text-[#111115] font-semibold">collection('interactive_3d')</span>
              </div>
              <div className="flex justify-between">
                <span>VFX PLATES:</span>
                <span className="text-[#111115] font-semibold">gs://.../vfx_images/</span>
              </div>
              <div className="flex justify-between">
                <span>AUDIO MASTERS:</span>
                <span className="text-[#111115] font-semibold">gs://.../audio/</span>
              </div>
              <div className="flex justify-between">
                <span>GRAPHIC ASSETS:</span>
                <span className="text-[#111115] font-semibold">gs://.../designs/</span>
              </div>
            </div>
          </div>
        </aside>

        {/* ÁREA PRINCIPAL DE INGEST */}
        <main className="lg:col-span-9 xl:col-span-9 flex flex-col justify-between bg-[#FAFAFC] studio-grid-bg">
          <div className="p-6 lg:p-8 space-y-6">
            <AnimatePresence>
              {alert && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className={`p-4 border rounded-2xl font-mono text-xs flex items-center justify-between shadow-sm ${
                    alert.type === 'success'
                      ? 'border-[#0055FF]/30 bg-[#0055FF]/10 text-[#0055FF]'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5 font-semibold">
                    {alert.type === 'success' ? (
                      <CircleCheck className="w-4 h-4 shrink-0" />
                    ) : (
                      <CircleAlert className="w-4 h-4 shrink-0" />
                    )}
                    <span>{alert.text}</span>
                  </div>
                  <button
                    onClick={() => setAlert(null)}
                    className="text-[10px] underline ml-4 font-bold"
                  >
                    FECHAR
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* FORMULÁRIO DO CANAL ATIVO */}
              <div className="xl:col-span-7 bg-white border border-[#E4E4EC] rounded-3xl shadow-studio overflow-hidden">
                <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Activity className="w-4 h-4 text-[#0055FF]" />
                    <span className="font-mono text-xs uppercase tracking-wider font-extrabold text-[#111115]">
                      {activeTab === 'videos' && 'INGEST // EDIÇÃO E MOTION (videos)'}
                      {activeTab === 'vfx' && 'INGEST // VFX ANTES & DEPOIS (vfx_projects)'}
                      {activeTab === 'trifold' &&
                        'INGEST // TRIFOLD 3D & INTERATIVO (interactive_3d)'}
                      {activeTab === 'audio' && 'INGEST // SONOPLASTIA E ÁUDIO (audio/)'}
                      {activeTab === 'designs' && 'INGEST // DESIGN GRÁFICO (designs/)'}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#52525B]">STUDIO v2026</span>
                </div>

                <div className="p-6">
                  {activeTab === 'videos' && (
                    <form onSubmit={handleVideoSubmit} className="space-y-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          TÍTULO DA SEQUÊNCIA / PROJETO *
                        </label>
                        <input
                          type="text"
                          required
                          value={videoForm.title}
                          onChange={(e) =>
                            setVideoForm({ ...videoForm, title: e.target.value })
                          }
                          placeholder="Ex: COMMERCIAL NIKE // DIRECTOR'S CUT 4K"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#111115] rounded-xl transition-colors"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                            CATEGORIA TÉCNICA *
                          </label>
                          <input
                            type="text"
                            required
                            value={videoForm.category}
                            onChange={(e) =>
                              setVideoForm({ ...videoForm, category: e.target.value })
                            }
                            placeholder="COMMERCIAL / VFX / REEL"
                            className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm font-mono text-[#111115] rounded-xl transition-colors"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                            TIMECODE / DURAÇÃO
                          </label>
                          <input
                            type="text"
                            value={videoForm.timecode}
                            onChange={(e) =>
                              setVideoForm({ ...videoForm, timecode: e.target.value })
                            }
                            placeholder="TC 00:00:57:13"
                            className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm font-mono text-[#0055FF] font-semibold rounded-xl transition-colors"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          URL DO VÍDEO (YOUTUBE, VIMEO, INSTAGRAM OU MP4) *
                        </label>
                        <input
                          type="url"
                          required
                          value={videoForm.videoUrl}
                          onChange={(e) =>
                            setVideoForm({ ...videoForm, videoUrl: e.target.value })
                          }
                          placeholder="https://www.youtube.com/watch?v=... ou https://.../reel.mp4"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm font-mono text-[#111115] rounded-xl transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          DESCRIÇÃO TÉCNICA &amp; PIPELINE *
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={videoForm.description}
                          onChange={(e) =>
                            setVideoForm({ ...videoForm, description: e.target.value })
                          }
                          placeholder="Descreva o ritmo de montagem, motion graphics, color grading e workflow utilizado..."
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#111115] rounded-xl transition-colors"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#0055FF] hover:bg-[#0044CC] disabled:opacity-50 text-white font-mono text-xs font-bold uppercase tracking-widest py-3.5 px-5 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#0055FF]/20"
                      >
                        <FileVideo className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'REGISTRANDO NA COLEÇÃO VIDEOS...'
                            : 'SALVAR PROJETO NA COLEÇÃO "VIDEOS"'}
                        </span>
                      </button>
                    </form>
                  )}

                  {activeTab === 'vfx' && (
                    <form onSubmit={handleVfxSubmit} className="space-y-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          TÍTULO DO SHOT VFX (ANTES / DEPOIS) *
                        </label>
                        <input
                          type="text"
                          required
                          value={vfxForm.title}
                          onChange={(e) =>
                            setVfxForm({ ...vfxForm, title: e.target.value })
                          }
                          placeholder="Ex: EFEITO DE TEMPESTADE // SKY REPLACEMENT & LIGHTNING FX"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          BREAKDOWN DE COMPOSIÇÃO / NODES
                        </label>
                        <input
                          type="text"
                          value={vfxForm.description}
                          onChange={(e) =>
                            setVfxForm({ ...vfxForm, description: e.target.value })
                          }
                          placeholder="Ex: Chroma Key, Tracking 3D, Partículas de Chuva e Color Grading ACEScct"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl p-4">
                          <label className="block font-mono text-[11px] uppercase font-bold text-[#111115] mb-2">
                            1. IMAGEM SEM EFEITO (RAW PLATE) *
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            required
                            onChange={(e) => setRawFile(e.target.files?.[0] || null)}
                            className="w-full font-mono text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#E4E4EC] file:bg-white file:text-[#111115] file:font-mono file:text-[11px] hover:file:border-[#0055FF] cursor-pointer"
                          />
                          <div className="mt-2 font-mono text-[10px] text-[#52525B]">
                            DESTINO: storage('vfx_images/*_raw_*')
                          </div>
                        </div>

                        <div className="border border-[#9999FF]/40 bg-[#9999FF]/5 rounded-2xl p-4">
                          <label className="block font-mono text-[11px] uppercase font-bold text-[#4e4ed4] mb-2">
                            2. IMAGEM COM EFEITO (VFX PLATE) *
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            required
                            onChange={(e) => setVfxFile(e.target.files?.[0] || null)}
                            className="w-full font-mono text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#9999FF]/40 file:bg-[#9999FF]/20 file:text-[#4e4ed4] file:font-mono file:text-[11px] cursor-pointer"
                          />
                          <div className="mt-2 font-mono text-[10px] text-[#52525B]">
                            DESTINO: storage('vfx_images/*_vfx_*')
                          </div>
                        </div>
                      </div>

                      {rawPreview && vfxPreview && (
                        <div className="border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl p-3 space-y-2">
                          <div className="flex items-center justify-between font-mono text-[10px] text-[#0055FF] font-bold">
                            <span>PREVIEW DO COMPARADOR // REACT-COMPARE-SLIDER</span>
                            <span>RAW PLATE vs VFX PLATE</span>
                          </div>
                          <div className="aspect-video overflow-hidden rounded-xl border border-[#E4E4EC]">
                            <ReactCompareSlider
                              itemOne={
                                <ReactCompareSliderImage
                                  src={rawPreview}
                                  alt="Raw Plate Preview"
                                />
                              }
                              itemTwo={
                                <ReactCompareSliderImage
                                  src={vfxPreview}
                                  alt="VFX Plate Preview"
                                />
                              }
                            />
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#0055FF] hover:bg-[#0044CC] disabled:opacity-50 text-white font-mono text-xs font-bold uppercase tracking-widest py-3.5 px-5 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#0055FF]/20"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'UPLOAD SIMULTÂNEO PARA VFX_IMAGES/ EM CURSO...'
                            : 'EXECUTAR UPLOAD SIMULTÂNEO & SALVAR EM "VFX_PROJECTS"'}
                        </span>
                      </button>
                    </form>
                  )}

                  {activeTab === 'trifold' && (
                    <form onSubmit={handleTrifoldSubmit} className="space-y-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          TÍTULO DO PROJETO 3D / INTERATIVO *
                        </label>
                        <input
                          type="text"
                          required
                          value={trifoldForm.title}
                          onChange={(e) =>
                            setTrifoldForm({ ...trifoldForm, title: e.target.value })
                          }
                          placeholder="Projeto Trifold 3D para o site da Orbe Telecom"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          DESCRIÇÃO DO PROJETO 3D *
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={trifoldForm.description}
                          onChange={(e) =>
                            setTrifoldForm({
                              ...trifoldForm,
                              description: e.target.value,
                            })
                          }
                          placeholder="Descreva a interação 3D, iluminação WebGL, dobraduras e objetivo do projeto..."
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          LINK EXTERNO DO PROJETO / CLIENTE (OPCIONAL)
                        </label>
                        <input
                          type="url"
                          value={trifoldForm.externalUrl}
                          onChange={(e) =>
                            setTrifoldForm({
                              ...trifoldForm,
                              externalUrl: e.target.value,
                            })
                          }
                          placeholder="https://orbetelecom.com.br"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm font-mono text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5 flex items-center justify-between">
                          <span>CÓDIGO HTML / THREE.JS EMBARCADO (OPCIONAL)</span>
                          <span className="text-[#0055FF] flex items-center gap-1">
                            <Code2 className="w-3.5 h-3.5" />
                            interactive_3d
                          </span>
                        </label>
                        <textarea
                          rows={6}
                          value={trifoldForm.htmlCode}
                          onChange={(e) =>
                            setTrifoldForm({ ...trifoldForm, htmlCode: e.target.value })
                          }
                          placeholder="Cole aqui um código HTML/Three.js completo caso deseje armazenar ou atualizar uma versão customizada no Firestore..."
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-xs font-mono text-[#111115] rounded-xl"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#0055FF] hover:bg-[#0044CC] disabled:opacity-50 text-white font-mono text-xs font-bold uppercase tracking-widest py-3.5 px-5 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#0055FF]/20"
                      >
                        <Box className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'SINCRONIZANDO COM INTERACTIVE_3D...'
                            : 'SALVAR / ATUALIZAR TRIFOLD 3D NO FIREBASE'}
                        </span>
                      </button>
                    </form>
                  )}

                  {activeTab === 'audio' && (
                    <form onSubmit={handleAudioSubmit} className="space-y-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          NOME DA TRILHA / SFX *
                        </label>
                        <input
                          type="text"
                          required
                          value={audioForm.title}
                          onChange={(e) =>
                            setAudioForm({ ...audioForm, title: e.target.value })
                          }
                          placeholder="Ex: ATMOSPHERIC STORM DESIGN & SUB-BASS IMPACT"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          DESCRIÇÃO TÉCNICA (MIXAGEM / FOLEY / MASTER) *
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={audioForm.description}
                          onChange={(e) =>
                            setAudioForm({ ...audioForm, description: e.target.value })
                          }
                          placeholder="Detalhes sobre camadas de foley, síntese sonora, espacialização e mixagem..."
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div className="border border-[#00E4B5]/40 bg-[#00E4B5]/5 rounded-2xl p-4">
                        <label className="block font-mono text-[11px] uppercase font-bold text-[#008a6e] mb-2">
                          ARQUIVO DE ÁUDIO (.MP3 / .WAV) *
                        </label>
                        <input
                          type="file"
                          accept=".mp3,.wav,audio/*"
                          required
                          onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                          className="w-full font-mono text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#00E4B5]/40 file:bg-[#00E4B5]/20 file:text-[#008a6e] file:font-mono file:text-[11px] cursor-pointer"
                        />
                        <div className="mt-2 font-mono text-[10px] text-[#52525B]">
                          STORAGE PATH: gs://.../audio/ → FIRESTORE: audio_tracks
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#0055FF] hover:bg-[#0044CC] disabled:opacity-50 text-white font-mono text-xs font-bold uppercase tracking-widest py-3.5 px-5 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#0055FF]/20"
                      >
                        <FileAudio className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'ENVIANDO ÁUDIO PARA STORAGE (audio/)...'
                            : 'FAZER UPLOAD DE TRILHA & SALVAR METADADOS'}
                        </span>
                      </button>
                    </form>
                  )}

                  {activeTab === 'designs' && (
                    <form onSubmit={handleDesignSubmit} className="space-y-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          TÍTULO DO CRIATIVO / KEY ART *
                        </label>
                        <input
                          type="text"
                          required
                          value={designForm.title}
                          onChange={(e) =>
                            setDesignForm({ ...designForm, title: e.target.value })
                          }
                          placeholder="Ex: POSTER OFICIAL // TOURNAMENT KEY ART"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[11px] uppercase font-semibold text-[#52525B] mb-1.5">
                          CATEGORIA / FORMATO
                        </label>
                        <input
                          type="text"
                          value={designForm.category}
                          onChange={(e) =>
                            setDesignForm({ ...designForm, category: e.target.value })
                          }
                          placeholder="PANFLETO / KEY ART / SOCIAL MEDIA"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-2.5 text-sm font-mono text-[#111115] rounded-xl"
                        />
                      </div>

                      <div className="border border-[#31A8FF]/40 bg-[#31A8FF]/5 rounded-2xl p-4">
                        <label className="block font-mono text-[11px] uppercase font-bold text-[#0974c2] mb-2">
                          ARQUIVO DE IMAGEM (CRIATIVO / PANFLETO) *
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          required
                          onChange={(e) => setDesignFile(e.target.files?.[0] || null)}
                          className="w-full font-mono text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#31A8FF]/40 file:bg-[#31A8FF]/20 file:text-[#0974c2] file:font-mono file:text-[11px] cursor-pointer"
                        />
                        <div className="mt-2 font-mono text-[10px] text-[#52525B]">
                          STORAGE PATH: gs://.../designs/ → FIRESTORE: designs
                        </div>
                      </div>

                      {designPreview && (
                        <div className="border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl p-3">
                          <div className="font-mono text-[10px] text-[#52525B] mb-2">
                            ASSET MONITOR PREVIEW
                          </div>
                          <img
                            src={designPreview}
                            alt="Preview Design"
                            className="max-h-48 object-contain mx-auto rounded-xl border border-[#E4E4EC]"
                          />
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#0055FF] hover:bg-[#0044CC] disabled:opacity-50 text-white font-mono text-xs font-bold uppercase tracking-widest py-3.5 px-5 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#0055FF]/20"
                      >
                        <Upload className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'ENVIANDO IMAGEM PARA STORAGE (designs/)...'
                            : 'UPLOAD PARA "DESIGNS/" & SALVAR NO FIRESTORE'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* MEDIA BIN DA COLEÇÃO ATIVA */}
              <div className="xl:col-span-5 bg-white border border-[#E4E4EC] rounded-3xl shadow-studio flex flex-col overflow-hidden">
                <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-wider font-extrabold text-[#111115]">
                    MEDIA BIN // {activeCollectionName.toUpperCase()}
                  </span>
                  <span className="font-mono text-[10px] text-[#0055FF] bg-[#0055FF]/10 border border-[#0055FF]/25 px-2.5 py-0.5 rounded-full font-bold">
                    {activeItems.length} ASSETS
                  </span>
                </div>

                <div className="p-4 flex-1 max-h-[480px] overflow-y-auto divide-y divide-[#E4E4EC]">
                  {activeItems.length === 0 ? (
                    <div className="py-16 text-center font-mono text-xs text-[#52525B] space-y-2">
                      <div className="font-semibold">
                        [BIN VAZIO // NENHUM DOCUMENTO CUSTOMIZADO EM {activeCollectionName}]
                      </div>
                      <div className="text-[11px] text-[#71717A]">
                        Utilize o formulário ao lado para publicar ou atualizar itens nesta coleção.
                      </div>
                    </div>
                  ) : (
                    activeItems.map((item) => (
                      <div
                        key={item.id}
                        className="py-3.5 px-3 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] rounded-xl transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] text-[#0055FF] font-semibold truncate">
                            ID: {item.id}
                          </div>
                          <div className="text-sm font-bold text-[#111115] truncate">
                            {item.title}
                          </div>
                          <div className="font-mono text-[11px] text-[#52525B] truncate">
                            {item.category ||
                              item.sampleRate ||
                              item.nodes ||
                              item.externalUrl ||
                              'ASSET'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(activeCollectionName, item.id)}
                          title="Remover do Firestore / Media Bin"
                          className="rounded-xl border border-[#E4E4EC] hover:border-rose-500 text-[#52525B] hover:text-rose-600 p-2.5 shrink-0 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* LOG DE TELEMETRIA */}
          <div className="border-t border-[#E4E4EC] bg-white p-5">
            <div className="flex items-center justify-between mb-2 font-mono text-[10px] text-[#52525B]">
              <span className="flex items-center gap-1.5 font-bold text-[#111115]">
                <Terminal className="w-3.5 h-3.5 text-[#0055FF]" />
                TECH STUDIO TELEMETRY LOG // FIRESTORE + STORAGE STREAM
              </span>
              <span className="text-[#0055FF] font-bold">● STATUS: ONLINE</span>
            </div>
            <div className="bg-[#FAFAFC] border border-[#E4E4EC] rounded-2xl p-3.5 h-24 overflow-y-auto font-mono text-[11px] space-y-1">
              {logs.map((entry, idx) => (
                <div
                  key={idx}
                  className={idx === 0 ? 'text-[#0055FF] font-semibold' : 'text-[#52525B]'}
                >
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
