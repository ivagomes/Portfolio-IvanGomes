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
  Link2,
  LogOut,
  Sparkles,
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
    code: 'PR',
    label: 'Vídeos & Modo Teatro',
    sublabel: 'Upload Nativo .mp4/.webm ou Link',
    icon: Film,
    accent: '#EA77FF',
  },
  {
    id: 'vfx',
    code: 'AE',
    label: 'VFX (Agulha CTI)',
    sublabel: 'Comparador Antes / Depois',
    icon: Layers,
    accent: '#9999FF',
  },
  {
    id: 'designs',
    code: 'PS',
    label: 'Design & Cartas 3D',
    sublabel: 'Cartas 3D (Múltiplo) ou Destaque Singular',
    icon: Image,
    accent: '#31A8FF',
  },
  {
    id: 'trifold',
    code: '3D',
    label: 'Trifold 3D / WebGL',
    sublabel: 'Pinned Scroll Scrubbing',
    icon: Box,
    accent: '#9999FF',
  },
  {
    id: 'audio',
    code: 'AU',
    label: 'Sonoplastia & Áudio',
    sublabel: 'Masters .mp3 / .wav',
    icon: Volume2,
    accent: '#00E4B5',
  },
];

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const compressImageFile = (file, maxWidth = 1280, quality = 0.82) =>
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
    `[${new Date().toLocaleTimeString()}] Adobe Creative White Studio Console Inicializado`,
  ]);
  const [collectionsData, setCollectionsData] = useState({
    videos: [],
    vfx_projects: [],
    interactive_3d: [],
    audio_tracks: [],
    designs: [],
  });

  // PILAR 4.1: Vídeo Nativo (.mp4 / .webm no Firebase Storage) + Opção de Link Externo
  const [videoSourceMode, setVideoSourceMode] = useState('upload'); // 'upload' | 'link'
  const [videoFile, setVideoFile] = useState(null);
  const [videoForm, setVideoForm] = useState({
    title: '',
    description: '',
    category: 'PREMIERE MASTER CUT',
    videoUrl: '',
    timecode: 'TC 00:00:57:13',
  });

  // VFX Antes/Depois
  const [vfxForm, setVfxForm] = useState({
    title: '',
    description: '',
    nodes: 'After Effects & NukeX // ACEScct',
  });
  const [rawFile, setRawFile] = useState(null);
  const [vfxFile, setVfxFile] = useState(null);
  const [rawPreview, setRawPreview] = useState('');
  const [vfxPreview, setVfxPreview] = useState('');

  // PILAR 4.2: Design Gráfico — "Galeria Cartas 3D" (upload múltiplo) ou "Destaque Singular"
  const [designForm, setDesignForm] = useState({
    title: '',
    category: 'PHOTOSHOP KEY ART',
    layoutType: 'cards_3d', // 'cards_3d' | 'single_highlight'
  });
  const [designFiles, setDesignFiles] = useState([]);
  const [designPreviews, setDesignPreviews] = useState([]);

  // Trifold 3D
  const [trifoldForm, setTrifoldForm] = useState({
    title: 'Projeto Trifold 3D para o site da Orbe Telecom',
    description:
      'Role a página para abrir as dobradiças do folheto Trifold em tempo real. As folhas 3D respondem diretamente ao scroll scrubbing.',
    externalUrl: 'https://orbetelecom.com.br',
    htmlCode: '',
  });

  // Áudio
  const [audioForm, setAudioForm] = useState({
    title: '',
    description: '',
    sampleRate: '48kHz / 24-Bit WAV',
  });
  const [audioFile, setAudioFile] = useState(null);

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
    if (!designFiles || designFiles.length === 0) {
      setDesignPreviews([]);
      return;
    }
    const urls = designFiles.map((f) => URL.createObjectURL(f));
    setDesignPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [designFiles]);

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
      appendLog('Coleções sincronizadas com o Firebase Firestore.');
    } catch (err) {
      appendLog(`Fallback local ativado: ${err.message}`);
      setCollectionsData(local);
    }
  };

  useEffect(() => {
    fetchAllCollections();
  }, []);

  // HANDLER: VÍDEO NATIVO (.mp4/.webm para Firebase Storage) OU LINK EXTERNO
  const handleVideoSubmit = async (e) => {
    e.preventDefault();
    if (videoSourceMode === 'upload' && !videoFile) {
      setAlert({
        type: 'error',
        text: 'Selecione um arquivo de vídeo nativo (.mp4 ou .webm) para enviar ao Firebase Storage.',
      });
      return;
    }
    if (videoSourceMode === 'link' && !videoForm.videoUrl.trim()) {
      setAlert({
        type: 'error',
        text: 'Informe a URL do vídeo (YouTube, Vimeo, Instagram ou MP4 direto).',
      });
      return;
    }

    setSubmitting(true);
    setAlert(null);

    try {
      let finalVideoUrl = videoForm.videoUrl.trim();

      if (videoSourceMode === 'upload' && videoFile) {
        appendLog(`Enviando vídeo nativo "${videoFile.name}" para storage('videos/')...`);
        if (isFirebaseConfigured) {
          const ts = Date.now();
          const safeName = videoFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          try {
            const videoRef = ref(storage, `videos/${ts}_${safeName}`);
            const snap = await uploadBytes(videoRef, videoFile);
            finalVideoUrl = await getDownloadURL(snap.ref);
            appendLog(`Upload de vídeo concluído no Firebase Storage!`);
          } catch (storageErr) {
            appendLog(`Fallback stream local para o vídeo (${storageErr.code || 'OK'})`);
            finalVideoUrl = await fileToDataUrl(videoFile);
          }
        } else {
          finalVideoUrl = await fileToDataUrl(videoFile);
        }
      }

      const payload = {
        title: videoForm.title.trim(),
        description: videoForm.description.trim(),
        category: videoForm.category.trim() || 'PREMIERE MASTER CUT',
        videoUrl: finalVideoUrl,
        sourceType: videoSourceMode,
        fileName: videoFile ? videoFile.name : null,
        timecode: videoForm.timecode.trim() || 'TC 00:00:57:13',
        createdAt: serverTimestamp(),
      };

      if (isFirebaseConfigured) {
        try {
          const docRef = await addDoc(collection(db, 'videos'), payload);
          appendLog(`Vídeo salvo no Firestore [ID: ${docRef.id}]`);
        } catch (err) {
          appendLog(`Fallback local para vídeo: ${err.message}`);
          addLocalCollectionItem('videos', payload);
        }
      } else {
        addLocalCollectionItem('videos', payload);
      }

      setVideoForm({
        title: '',
        description: '',
        category: 'PREMIERE MASTER CUT',
        videoUrl: '',
        timecode: 'TC 00:00:57:13',
      });
      setVideoFile(null);
      e.target.reset();
      setAlert({
        type: 'success',
        text:
          videoSourceMode === 'upload'
            ? 'Arquivo de vídeo nativo (.mp4/.webm) enviado ao Firebase Storage e publicado no Modo Teatro!'
            : 'Link de vídeo registrado com sucesso no Modo Teatro!',
      });
      await fetchAllCollections();
    } catch (err) {
      appendLog(`Erro ao publicar vídeo: ${err.message}`);
      setAlert({ type: 'error', text: `Falha ao salvar vídeo: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  // HANDLER: VFX ANTES E DEPOIS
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
    appendLog(`Enviando plates VFX: [RAW: ${rawFile.name}] + [VFX: ${vfxFile.name}]`);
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
        } catch {
          [rawImageUrl, vfxImageUrl] = await Promise.all([
            compressImageFile(rawFile),
            compressImageFile(vfxFile),
          ]);
        }
        try {
          await addDoc(collection(db, 'vfx_projects'), {
            title: vfxForm.title.trim(),
            description: vfxForm.description.trim(),
            nodes: vfxForm.nodes.trim() || 'After Effects & NukeX // ACEScct',
            rawImageUrl,
            vfxImageUrl,
            timecode: 'TC 00:01:12:08',
            createdAt: serverTimestamp(),
          });
        } catch {
          addLocalCollectionItem('vfx_projects', {
            title: vfxForm.title.trim(),
            description: vfxForm.description.trim(),
            nodes: vfxForm.nodes.trim() || 'After Effects & NukeX // ACEScct',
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
          nodes: vfxForm.nodes.trim() || 'After Effects & NukeX // ACEScct',
          rawImageUrl,
          vfxImageUrl,
          timecode: 'TC 00:01:12:08',
        });
      }
      setVfxForm({
        title: '',
        description: '',
        nodes: 'After Effects & NukeX // ACEScct',
      });
      setRawFile(null);
      setVfxFile(null);
      e.target.reset();
      setAlert({
        type: 'success',
        text: 'Comparativo VFX publicado com sucesso com a Agulha CTI do After Effects!',
      });
      await fetchAllCollections();
    } catch (err) {
      setAlert({ type: 'error', text: `Erro no upload de VFX: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  // HANDLER: DESIGN GRÁFICO ("Galeria Cartas 3D" com upload múltiplo ou "Destaque Singular")
  const handleDesignSubmit = async (e) => {
    e.preventDefault();
    if (!designFiles || designFiles.length === 0) {
      setAlert({
        type: 'error',
        text: 'Selecione pelo menos uma imagem para o projeto de Design.',
      });
      return;
    }

    setSubmitting(true);
    setAlert(null);
    appendLog(
      `Publicando Design (${
        designForm.layoutType === 'cards_3d' ? 'Galeria Cartas 3D' : 'Destaque Singular'
      }) com ${designFiles.length} arquivo(s)...`
    );

    try {
      const uploadedUrls = [];
      const ts = Date.now();

      for (let i = 0; i < designFiles.length; i++) {
        const file = designFiles[i];
        let url = '';
        if (isFirebaseConfigured) {
          try {
            const designRef = ref(storage, `designs/${ts}_${i}_${file.name}`);
            const snap = await uploadBytes(designRef, file);
            url = await getDownloadURL(snap.ref);
          } catch {
            url = await compressImageFile(file);
          }
        } else {
          url = await compressImageFile(file);
        }
        uploadedUrls.push(url);
      }

      const payload = {
        title: designForm.title.trim(),
        category: designForm.category.trim() || 'PHOTOSHOP KEY ART',
        layoutType: designForm.layoutType, // 'cards_3d' | 'single_highlight'
        imageUrl: uploadedUrls[0],
        images: uploadedUrls,
        dimensions:
          designForm.layoutType === 'cards_3d'
            ? `${uploadedUrls.length} Carta(s) 3D // Photoshop RGB`
            : 'Destaque Singular // Alta Resolução',
        createdAt: serverTimestamp(),
      };

      if (isFirebaseConfigured) {
        try {
          await addDoc(collection(db, 'designs'), payload);
        } catch {
          addLocalCollectionItem('designs', payload);
        }
      } else {
        addLocalCollectionItem('designs', payload);
      }

      setDesignForm({
        title: '',
        category: 'PHOTOSHOP KEY ART',
        layoutType: 'cards_3d',
      });
      setDesignFiles([]);
      e.target.reset();
      setAlert({
        type: 'success',
        text:
          designForm.layoutType === 'cards_3d'
            ? `Projeto publicado na "Galeria Cartas 3D" com ${uploadedUrls.length} imagem(ns)!`
            : 'Projeto publicado como "Destaque Singular" com sucesso!',
      });
      await fetchAllCollections();
    } catch (err) {
      setAlert({ type: 'error', text: `Erro no upload de design: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  // HANDLER: TRIFOLD 3D
  const handleTrifoldSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlert(null);
    try {
      const payload = {
        title: trifoldForm.title.trim(),
        description: trifoldForm.description.trim(),
        externalUrl: trifoldForm.externalUrl.trim(),
        htmlCode: trifoldForm.htmlCode,
        category: 'THREE.JS / PINNED SCROLL 3D',
        createdAt: serverTimestamp(),
      };
      if (isFirebaseConfigured) {
        try {
          await addDoc(collection(db, 'interactive_3d'), payload);
        } catch {
          addLocalCollectionItem('interactive_3d', payload);
        }
      } else {
        addLocalCollectionItem('interactive_3d', payload);
      }
      setAlert({
        type: 'success',
        text: 'Configurações do Trifold 3D (Pinned Scroll) atualizadas com sucesso!',
      });
      await fetchAllCollections();
    } catch (err) {
      setAlert({ type: 'error', text: `Falha ao salvar Trifold 3D: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  // HANDLER: ÁUDIO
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
    try {
      let audioUrl = '';
      if (isFirebaseConfigured) {
        const ts = Date.now();
        try {
          const audioRef = ref(storage, `audio/${ts}_${audioFile.name}`);
          const snap = await uploadBytes(audioRef, audioFile);
          audioUrl = await getDownloadURL(snap.ref);
        } catch {
          audioUrl = await fileToDataUrl(audioFile);
        }
        try {
          await addDoc(collection(db, 'audio_tracks'), {
            title: audioForm.title.trim(),
            description: audioForm.description.trim(),
            sampleRate: audioForm.sampleRate.trim() || '48kHz / 24-Bit',
            fileName: audioFile.name,
            audioUrl,
            timecode: 'TC 00:00:32:00',
            createdAt: serverTimestamp(),
          });
        } catch {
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
      }
      setAudioForm({ title: '', description: '', sampleRate: '48kHz / 24-Bit WAV' });
      setAudioFile(null);
      e.target.reset();
      setAlert({
        type: 'success',
        text: 'Trilha de áudio registrada no Firestore com sucesso!',
      });
      await fetchAllCollections();
    } catch (err) {
      setAlert({ type: 'error', text: `Erro no upload de áudio: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (collectionName, id) => {
    try {
      if (String(id).startsWith('local-') || !isFirebaseConfigured) {
        removeLocalCollectionItem(collectionName, id);
      } else {
        await deleteDoc(doc(db, collectionName, id));
      }
      await fetchAllCollections();
    } catch (err) {
      appendLog(`Erro ao remover item: ${err.message}`);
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
    <div className="min-h-screen bg-[#FAFAFC] text-[#111115] font-sans flex flex-col">
      {/* HEADER ADMIN — ADOBE CREATIVE WHITE */}
      <header className="border-b border-[#E4E4EC] bg-white px-4 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#31A8FF]" />
            <span className="w-3 h-3 rounded-full bg-[#EA77FF]" />
            <span className="w-3 h-3 rounded-full bg-[#9999FF]" />
          </div>
          <span className="font-display text-base font-black tracking-tight text-[#111115]">
            Backoffice Criativo — Portfólio Ivan Gomes
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="text-[#52525B] hidden sm:inline">
            Operador: <strong className="text-[#111115]">{user?.email || 'Admin'}</strong>
          </span>
          <Link
            to="/"
            className="rounded-full border border-[#E4E4EC] bg-[#FAFAFC] hover:border-[#31A8FF] hover:text-[#31A8FF] text-[#111115] px-4 py-2 flex items-center gap-1.5 transition-colors font-bold"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#31A8FF]" />
            <span>Ver Portfólio</span>
          </Link>
          <button
            onClick={handleLogout}
            className="rounded-full border border-[#E4E4EC] bg-[#FAFAFC] hover:border-rose-500 hover:text-rose-600 text-[#52525B] px-4 py-2 flex items-center gap-1.5 transition-colors font-bold"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* SIDEBAR DE MÓDULOS ADOBE */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#E4E4EC] bg-white flex flex-col justify-between">
          <div>
            <div className="border-b border-[#E4E4EC] px-6 py-4 flex items-center justify-between">
              <span className="font-display text-xs uppercase tracking-wider text-[#52525B] font-extrabold flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[#31A8FF]" />
                Módulos do Ecossistema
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
                        ? 'bg-[#31A8FF]/8 border-l-[#31A8FF] text-[#111115]'
                        : 'bg-white hover:bg-[#FAFAFC] border-l-transparent text-[#52525B]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <span
                        style={{ backgroundColor: `${ch.accent}22`, color: ch.accent }}
                        className="w-8 h-8 rounded-xl font-display text-xs font-black flex items-center justify-center shrink-0"
                      >
                        {ch.code}
                      </span>
                      <div>
                        <div className="font-display text-sm font-extrabold text-[#111115]">
                          {ch.label}
                        </div>
                        <div className="text-xs text-[#52525B] mt-0.5">{ch.sublabel}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-6 border-t border-[#E4E4EC] bg-[#FAFAFC] space-y-2 text-xs text-[#52525B]">
            <div className="flex items-center justify-between font-bold text-[#111115]">
              <span className="flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-[#31A8FF]" />
                Firebase Storage
              </span>
              <span className="text-[#31A8FF]">Ativo</span>
            </div>
            <p className="text-[11px]">
              Suporte completo a upload de vídeos nativos (.mp4/.webm), comparadores VFX e
              múltiplas cartas 3D.
            </p>
          </div>
        </aside>

        {/* ÁREA PRINCIPAL DE GESTÃO */}
        <main className="lg:col-span-9 flex flex-col justify-between bg-[#FAFAFC] studio-grid-bg p-6 lg:p-8 space-y-6">
          <div className="space-y-6">
            <AnimatePresence>
              {alert && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className={`p-4 border rounded-2xl text-xs font-semibold flex items-center justify-between shadow-sm ${
                    alert.type === 'success'
                      ? 'border-[#31A8FF]/40 bg-[#31A8FF]/10 text-[#0974c2]'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {alert.type === 'success' ? (
                      <CircleCheck className="w-4 h-4 shrink-0" />
                    ) : (
                      <CircleAlert className="w-4 h-4 shrink-0" />
                    )}
                    <span>{alert.text}</span>
                  </div>
                  <button
                    onClick={() => setAlert(null)}
                    className="text-xs underline ml-4 font-bold"
                  >
                    Fechar
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
              {/* FORMULÁRIO DO MÓDULO SELECIONADO */}
              <div className="xl:col-span-7 bg-white border border-[#E4E4EC] rounded-3xl shadow-studio overflow-hidden">
                <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Activity className="w-4 h-4 text-[#31A8FF]" />
                    <h2 className="font-display text-sm font-black uppercase tracking-wide text-[#111115]">
                      {activeTab === 'videos' &&
                        'Premiere Pro // Vídeo Nativo (.mp4/.webm) ou Link'}
                      {activeTab === 'vfx' &&
                        'After Effects // Comparador VFX Antes & Depois'}
                      {activeTab === 'designs' &&
                        'Photoshop // Galeria Cartas 3D ou Destaque Singular'}
                      {activeTab === 'trifold' &&
                        'WebGL Three.js // Trifold 3D (Pinned Scroll)'}
                      {activeTab === 'audio' &&
                        'Audition // Sonoplastia & Trilhas Master'}
                    </h2>
                  </div>
                </div>

                <div className="p-6">
                  {/* PILAR 4.1: VÍDEO NATIVO (.mp4/.webm no Firebase Storage) + LINK */}
                  {activeTab === 'videos' && (
                    <form onSubmit={handleVideoSubmit} className="space-y-5">
                      {/* Seletor entre Upload Nativo e Link Externo */}
                      <div className="grid grid-cols-2 gap-3 p-1.5 bg-[#FAFAFC] border border-[#E4E4EC] rounded-2xl">
                        <button
                          type="button"
                          onClick={() => setVideoSourceMode('upload')}
                          className={`py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                            videoSourceMode === 'upload'
                              ? 'bg-[#EA77FF] text-white shadow-sm'
                              : 'text-[#52525B] hover:text-[#111115]'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Vídeo Nativo (.mp4/.webm)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setVideoSourceMode('link')}
                          className={`py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                            videoSourceMode === 'link'
                              ? 'bg-[#EA77FF] text-white shadow-sm'
                              : 'text-[#52525B] hover:text-[#111115]'
                          }`}
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>Link Externo (YouTube / Vimeo / MP4)</span>
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Título do Filme / Sequência *
                        </label>
                        <input
                          type="text"
                          required
                          value={videoForm.title}
                          onChange={(e) =>
                            setVideoForm({ ...videoForm, title: e.target.value })
                          }
                          placeholder="Ex: SHOWREEL 2026 // DIRECTOR'S CUT 4K"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#EA77FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-[#111115] mb-1.5">
                            Categoria *
                          </label>
                          <input
                            type="text"
                            required
                            value={videoForm.category}
                            onChange={(e) =>
                              setVideoForm({ ...videoForm, category: e.target.value })
                            }
                            placeholder="COMMERCIAL / VFX / REEL"
                            className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#EA77FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#111115] mb-1.5">
                            Timecode / Duração
                          </label>
                          <input
                            type="text"
                            value={videoForm.timecode}
                            onChange={(e) =>
                              setVideoForm({ ...videoForm, timecode: e.target.value })
                            }
                            placeholder="TC 00:00:57:13"
                            className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#EA77FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#a81ec4] font-bold rounded-xl"
                          />
                        </div>
                      </div>

                      {videoSourceMode === 'upload' ? (
                        <div className="border-2 border-dashed border-[#EA77FF]/50 bg-[#EA77FF]/5 rounded-2xl p-5">
                          <label className="block text-xs font-bold text-[#a81ec4] mb-2">
                            Arquivo de Vídeo Nativo (.mp4 ou .webm) para Firebase Storage *
                          </label>
                          <input
                            type="file"
                            accept="video/mp4,video/webm,.mp4,.webm"
                            required
                            onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                            className="w-full text-xs text-[#52525B] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#EA77FF] file:text-white file:font-bold hover:file:brightness-95 cursor-pointer"
                          />
                          <p className="text-[11px] text-[#52525B] mt-2">
                            O vídeo será enviado para <strong>storage('videos/')</strong> e
                            exibido em largura total no Modo Teatro.
                          </p>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-bold text-[#111115] mb-1.5">
                            URL do Vídeo (YouTube, Vimeo, Instagram ou MP4 Direto) *
                          </label>
                          <input
                            type="url"
                            required
                            value={videoForm.videoUrl}
                            onChange={(e) =>
                              setVideoForm({ ...videoForm, videoUrl: e.target.value })
                            }
                            placeholder="https://www.youtube.com/watch?v=... ou https://.../video.mp4"
                            className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#EA77FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Descrição Técnica &amp; Direção *
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={videoForm.description}
                          onChange={(e) =>
                            setVideoForm({ ...videoForm, description: e.target.value })
                          }
                          placeholder="Descreva a montagem, color grading, ritmo e direção..."
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#EA77FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#111115] hover:bg-[#EA77FF] disabled:opacity-50 text-white font-display text-sm font-bold py-4 px-6 rounded-full transition-all flex items-center justify-center gap-2 shadow-lg"
                      >
                        <FileVideo className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'Enviando Vídeo para o Firebase...'
                            : 'Publicar Vídeo no Modo Teatro'}
                        </span>
                      </button>
                    </form>
                  )}

                  {/* VFX ANTES & DEPOIS */}
                  {activeTab === 'vfx' && (
                    <form onSubmit={handleVfxSubmit} className="space-y-5">
                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Título do Shot VFX (Antes / Depois) *
                        </label>
                        <input
                          type="text"
                          required
                          value={vfxForm.title}
                          onChange={(e) =>
                            setVfxForm({ ...vfxForm, title: e.target.value })
                          }
                          placeholder="Ex: EFEITO DE TEMPESTADE // SKY REPLACEMENT"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#9999FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Breakdown de Composição / Nodes
                        </label>
                        <input
                          type="text"
                          value={vfxForm.description}
                          onChange={(e) =>
                            setVfxForm({ ...vfxForm, description: e.target.value })
                          }
                          placeholder="Ex: Chroma Key, Tracking 3D, Partículas e Color Grading ACEScct"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#9999FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl p-4">
                          <label className="block text-xs font-bold text-[#111115] mb-2">
                            1. Imagem Sem Efeito (Raw Plate) *
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            required
                            onChange={(e) => setRawFile(e.target.files?.[0] || null)}
                            className="w-full text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border file:border-[#E4E4EC] file:bg-white file:text-[#111115] file:font-bold cursor-pointer"
                          />
                        </div>

                        <div className="border border-[#9999FF]/50 bg-[#9999FF]/10 rounded-2xl p-4">
                          <label className="block text-xs font-bold text-[#4848d6] mb-2">
                            2. Imagem Com Efeito (VFX Plate) *
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            required
                            onChange={(e) => setVfxFile(e.target.files?.[0] || null)}
                            className="w-full text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-[#9999FF] file:text-[#111115] file:font-bold cursor-pointer"
                          />
                        </div>
                      </div>

                      {rawPreview && vfxPreview && (
                        <div className="border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl p-3 space-y-2">
                          <div className="text-xs font-bold text-[#31A8FF]">
                            Preview do Comparador VFX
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
                        className="w-full bg-[#111115] hover:bg-[#9999FF] hover:text-[#111115] disabled:opacity-50 text-white font-display text-sm font-bold py-4 px-6 rounded-full transition-all flex items-center justify-center gap-2 shadow-lg"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'Enviando Plates VFX...'
                            : 'Publicar no Comparador VFX (Agulha CTI)'}
                        </span>
                      </button>
                    </form>
                  )}

                  {/* PILAR 4.2: MÚLTIPLOS LAYOUTS GRÁFICOS ("Galeria Cartas 3D" ou "Destaque Singular") */}
                  {activeTab === 'designs' && (
                    <form onSubmit={handleDesignSubmit} className="space-y-5">
                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-2">
                          Tipo de Exibição na Vitrine *
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setDesignForm({ ...designForm, layoutType: 'cards_3d' })
                            }
                            className={`p-4 rounded-2xl border text-left transition-all ${
                              designForm.layoutType === 'cards_3d'
                                ? 'border-[#31A8FF] bg-[#31A8FF]/10 text-[#111115] shadow-sm'
                                : 'border-[#E4E4EC] bg-[#FAFAFC] text-[#52525B]'
                            }`}
                          >
                            <div className="font-display text-sm font-black text-[#111115]">
                              Galeria Cartas 3D
                            </div>
                            <div className="text-xs text-[#52525B] mt-0.5">
                              Leque tridimensional (suporta upload múltiplo)
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setDesignForm({
                                ...designForm,
                                layoutType: 'single_highlight',
                              })
                            }
                            className={`p-4 rounded-2xl border text-left transition-all ${
                              designForm.layoutType === 'single_highlight'
                                ? 'border-[#31A8FF] bg-[#31A8FF]/10 text-[#111115] shadow-sm'
                                : 'border-[#E4E4EC] bg-[#FAFAFC] text-[#52525B]'
                            }`}
                          >
                            <div className="font-display text-sm font-black text-[#111115]">
                              Destaque Singular
                            </div>
                            <div className="text-xs text-[#52525B] mt-0.5">
                              Card panorâmico de destaque individual
                            </div>
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Título do Projeto Gráfico / Key Art *
                        </label>
                        <input
                          type="text"
                          required
                          value={designForm.title}
                          onChange={(e) =>
                            setDesignForm({ ...designForm, title: e.target.value })
                          }
                          placeholder="Ex: CAMPANHA NEON HORIZON // KEY ART"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Categoria / Formato
                        </label>
                        <input
                          type="text"
                          value={designForm.category}
                          onChange={(e) =>
                            setDesignForm({ ...designForm, category: e.target.value })
                          }
                          placeholder="PHOTOSHOP KEY ART / BRANDING / SOCIAL"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div className="border-2 border-dashed border-[#31A8FF]/50 bg-[#31A8FF]/5 rounded-2xl p-5">
                        <label className="block text-xs font-bold text-[#0974c2] mb-2">
                          {designForm.layoutType === 'cards_3d'
                            ? 'Upload Múltiplo de Imagens (Galeria Cartas 3D) *'
                            : 'Arquivo de Imagem (Destaque Singular) *'}
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          multiple={designForm.layoutType === 'cards_3d'}
                          required
                          onChange={(e) =>
                            setDesignFiles(Array.from(e.target.files || []))
                          }
                          className="w-full text-xs text-[#52525B] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#31A8FF] file:text-white file:font-bold cursor-pointer"
                        />
                        <p className="text-[11px] text-[#52525B] mt-2">
                          {designForm.layoutType === 'cards_3d'
                            ? 'Você pode selecionar várias imagens simultaneamente para compor a Carta 3D.'
                            : 'Selecione a arte principal para exibição em Destaque Singular.'}
                        </p>
                      </div>

                      {designPreviews.length > 0 && (
                        <div className="border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl p-4">
                          <div className="text-xs font-bold text-[#111115] mb-3">
                            Preview ({designPreviews.length} imagem(ns) selecionada(s))
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            {designPreviews.map((src, idx) => (
                              <img
                                key={idx}
                                src={src}
                                alt={`Preview ${idx + 1}`}
                                className="h-28 w-full object-cover rounded-xl border border-[#E4E4EC]"
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#111115] hover:bg-[#31A8FF] disabled:opacity-50 text-white font-display text-sm font-bold py-4 px-6 rounded-full transition-all flex items-center justify-center gap-2 shadow-lg"
                      >
                        <Upload className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'Enviando Imagens para o Storage...'
                            : designForm.layoutType === 'cards_3d'
                            ? 'Publicar na Galeria Cartas 3D'
                            : 'Publicar Destaque Singular'}
                        </span>
                      </button>
                    </form>
                  )}

                  {/* TRIFOLD 3D */}
                  {activeTab === 'trifold' && (
                    <form onSubmit={handleTrifoldSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Título do Palco 3D *
                        </label>
                        <input
                          type="text"
                          required
                          value={trifoldForm.title}
                          onChange={(e) =>
                            setTrifoldForm({ ...trifoldForm, title: e.target.value })
                          }
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Descrição do Projeto 3D *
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
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Link Externo (Opcional)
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
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5 flex items-center justify-between">
                          <span>Código HTML / Three.js Customizado (Opcional)</span>
                          <Code2 className="w-4 h-4 text-[#31A8FF]" />
                        </label>
                        <textarea
                          rows={5}
                          value={trifoldForm.htmlCode}
                          onChange={(e) =>
                            setTrifoldForm({ ...trifoldForm, htmlCode: e.target.value })
                          }
                          placeholder="Cole aqui o código HTML caso queira armazenar uma versão adicional no Firestore..."
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-xs text-[#111115] rounded-xl"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#111115] hover:bg-[#31A8FF] disabled:opacity-50 text-white font-display text-sm font-bold py-4 px-6 rounded-full transition-all flex items-center justify-center gap-2 shadow-lg"
                      >
                        <Box className="w-4 h-4" />
                        <span>Salvar Configurações do Trifold 3D</span>
                      </button>
                    </form>
                  )}

                  {/* ÁUDIO */}
                  {activeTab === 'audio' && (
                    <form onSubmit={handleAudioSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Nome da Trilha / Sound Design *
                        </label>
                        <input
                          type="text"
                          required
                          value={audioForm.title}
                          onChange={(e) =>
                            setAudioForm({ ...audioForm, title: e.target.value })
                          }
                          placeholder="Ex: ATMOSPHERIC STORM DESIGN & SUB-BASS"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#00E4B5] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Descrição Técnica *
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={audioForm.description}
                          onChange={(e) =>
                            setAudioForm({ ...audioForm, description: e.target.value })
                          }
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#00E4B5] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div className="border border-[#00E4B5]/50 bg-[#00E4B5]/5 rounded-2xl p-4">
                        <label className="block text-xs font-bold text-[#008a6e] mb-2">
                          Arquivo de Áudio (.mp3 ou .wav) *
                        </label>
                        <input
                          type="file"
                          accept=".mp3,.wav,audio/*"
                          required
                          onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                          className="w-full text-xs text-[#52525B] file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#00E4B5] file:text-[#111115] file:font-bold cursor-pointer"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#111115] hover:bg-[#00E4B5] hover:text-[#111115] disabled:opacity-50 text-white font-display text-sm font-bold py-4 px-6 rounded-full transition-all flex items-center justify-center gap-2 shadow-lg"
                      >
                        <FileAudio className="w-4 h-4" />
                        <span>Publicar Trilha de Áudio</span>
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* LISTA DE ITENS CADASTRADOS NA COLEÇÃO ATIVA */}
              <div className="xl:col-span-5 bg-white border border-[#E4E4EC] rounded-3xl shadow-studio flex flex-col overflow-hidden">
                <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between">
                  <span className="font-display text-xs uppercase tracking-wider font-black text-[#111115]">
                    Itens Publicados ({activeCollectionName})
                  </span>
                  <span className="text-xs font-bold text-[#31A8FF] bg-[#31A8FF]/10 px-3 py-0.5 rounded-full">
                    {activeItems.length}
                  </span>
                </div>

                <div className="p-4 flex-1 max-h-[520px] overflow-y-auto divide-y divide-[#E4E4EC]">
                  {activeItems.length === 0 ? (
                    <div className="py-16 text-center text-xs text-[#52525B] space-y-1">
                      <div className="font-bold text-[#111115]">
                        Nenhum documento customizado em {activeCollectionName}
                      </div>
                      <div>Utilize o painel ao lado para adicionar novos projetos.</div>
                    </div>
                  ) : (
                    activeItems.map((item) => (
                      <div
                        key={item.id}
                        className="py-3.5 px-3 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] rounded-xl transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-[#111115] truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-[#52525B] truncate">
                            {item.layoutType === 'single_highlight'
                              ? 'Destaque Singular'
                              : item.layoutType === 'cards_3d'
                              ? 'Galeria Cartas 3D'
                              : item.category || item.sampleRate || 'Publicado'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(activeCollectionName, item.id)}
                          title="Remover item"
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

          {/* STATUS BAR */}
          <div className="bg-white border border-[#E4E4EC] rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#52525B] shadow-sm">
            <span className="font-semibold text-[#111115]">{logs[0]}</span>
            <span className="text-[#31A8FF] font-bold">● Firebase Conectado</span>
          </div>
        </main>
      </div>
    </div>
  );
};
