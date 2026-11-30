import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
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
  GripVertical,
  HardDrive,
  Image,
  Layers,
  Link2,
  LogOut,
  Monitor,
  Pencil,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { db, isFirebaseConfigured, storage } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { VideoBlockBuilder } from '../components/admin/VideoBlockBuilder';
import { DesignArtManager } from '../components/admin/DesignArtManager';
import {
  addLocalCollectionItem,
  extractYouTubeId,
  getLocalCollections,
  isVerticalVideoItem,
  removeLocalCollectionItem,
  reorderLocalCollectionItems,
  sortByOrder,
  updateLocalCollectionItem,
} from '../utils/nleStore';
import { isPageBlocksDoc } from '../utils/videoBlocks';

const INGEST_CHANNELS = [
  {
    id: 'videos',
    code: 'PR',
    label: 'Vídeos — Page Builder',
    sublabel: 'Linhas Horizontais e Verticais (3 slots)',
    icon: Film,
    accent: '#EA77FF',
  },
  {
    id: 'designs',
    code: 'PS',
    label: 'Design & Artes',
    sublabel: 'Destaque Singular • Leque 3D • Slide Contínuo',
    icon: Image,
    accent: '#31A8FF',
  },
  {
    id: 'vfx',
    code: 'AE',
    label: 'VFX (Antes / Depois)',
    sublabel: 'Comparador Interativo',
    icon: Layers,
    accent: '#9999FF',
  },
  {
    id: 'trifold',
    code: '3D',
    label: 'Trifold 3D / WebGL',
    sublabel: 'Apresentação Interativa',
    icon: Box,
    accent: '#9999FF',
  },
  {
    id: 'audio',
    code: 'AU',
    label: 'Áudio & Sonoplastia',
    sublabel: 'Faixas .mp3 / .wav',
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

const SortablePublishedItem = ({
  item,
  activeTab,
  isEditing,
  onEdit,
  onDelete,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`py-3 px-3 flex items-center justify-between gap-2.5 rounded-2xl border transition-colors ${
        isDragging
          ? 'bg-white border-[#31A8FF] shadow-lg'
          : isEditing
          ? 'bg-[#31A8FF]/8 border-[#31A8FF]'
          : 'bg-white border-transparent hover:bg-[#FAFAFC] hover:border-[#E4E4EC]'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="Arrastar para reordenar"
          className="p-1.5 rounded-lg text-[#52525B] hover:text-[#111115] hover:bg-[#F3F4F8] cursor-grab active:cursor-grabbing shrink-0 touch-none"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="font-display text-sm font-bold text-[#111115] truncate">
            {item.title}
          </div>
          <div className="text-xs text-[#52525B] truncate">
            {activeTab === 'videos'
              ? isVerticalVideoItem(item)
                ? 'Vertical (9:16) • Linha 1'
                : 'Horizontal (16:9) • Linha 2'
              : item.layoutType === 'single_highlight'
              ? 'Destaque Singular'
              : item.layoutType === 'cards_3d'
              ? 'Galeria em Leque 3D'
              : item.category || 'Publicado'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onEdit(item)}
          title="Editar item"
          className={`rounded-xl border p-2 transition-colors ${
            isEditing
              ? 'border-[#31A8FF] bg-[#31A8FF] text-white'
              : 'border-[#E4E4EC] hover:border-[#31A8FF] text-[#52525B] hover:text-[#31A8FF]'
          }`}
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          title="Remover item"
          className="rounded-xl border border-[#E4E4EC] hover:border-rose-500 text-[#52525B] hover:text-rose-600 p-2 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const AdminDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('videos');
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState(null);
  const [editingItem, setEditingItem] = useState(null); // { collection, item } | null
  const [logs, setLogs] = useState([
    `[${new Date().toLocaleTimeString()}] Painel Administrativo Inicializado`,
  ]);
  const [collectionsData, setCollectionsData] = useState({
    videos: [],
    vfx_projects: [],
    interactive_3d: [],
    audio_tracks: [],
    designs: [],
  });

  // Vídeos
  const [videoSourceMode, setVideoSourceMode] = useState('upload');
  const [videoFile, setVideoFile] = useState(null);
  const [videoForm, setVideoForm] = useState({
    title: '',
    description: '',
    category: 'Produção Audiovisual',
    format: 'horizontal',
    videoUrl: '',
    timecode: '00:00:57',
  });

  // VFX
  const [vfxForm, setVfxForm] = useState({
    title: '',
    description: '',
    nodes: 'Composição Digital & Color Grading',
  });
  const [rawSourceMode, setRawSourceMode] = useState('upload');
  const [vfxSourceMode, setVfxSourceMode] = useState('upload');
  const [rawUrlInput, setRawUrlInput] = useState('');
  const [vfxUrlInput, setVfxUrlInput] = useState('');
  const [rawFile, setRawFile] = useState(null);
  const [vfxFile, setVfxFile] = useState(null);
  const [rawPreview, setRawPreview] = useState('');
  const [vfxPreview, setVfxPreview] = useState('');

  // Design
  const [designForm, setDesignForm] = useState({
    title: '',
    category: 'Direção de Arte',
    layoutType: 'cards_3d',
  });
  const [designSourceMode, setDesignSourceMode] = useState('upload');
  const [designUrlsInput, setDesignUrlsInput] = useState('');
  const [designFiles, setDesignFiles] = useState([]);
  const [designPreviews, setDesignPreviews] = useState([]);

  // Trifold 3D
  const [trifoldForm, setTrifoldForm] = useState({
    title: 'Guia de Boas-Vindas — Orbe Telecom',
    description:
      'Apresentação editorial interativa desenvolvida para a experiência de boas-vindas dos clientes Orbe Telecom.',
    externalUrl: 'https://orbetelecom.com.br',
    htmlCode: '',
  });

  // Áudio
  const [audioForm, setAudioForm] = useState({
    title: '',
    description: '',
    sampleRate: '48kHz / 24-Bit',
  });
  const [audioSourceMode, setAudioSourceMode] = useState('upload');
  const [audioUrlInput, setAudioUrlInput] = useState('');
  const [audioFile, setAudioFile] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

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
      setCollectionsData({
        videos: sortByOrder(local.videos),
        vfx_projects: sortByOrder(local.vfx_projects),
        interactive_3d: sortByOrder(local.interactive_3d),
        audio_tracks: sortByOrder(local.audio_tracks),
        designs: sortByOrder(local.designs),
      });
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
        videos: sortByOrder(
          [...(remote.videos || []), ...(local.videos || [])].filter(
            (v) => !isPageBlocksDoc(v)
          )
        ),
        vfx_projects: sortByOrder([
          ...(remote.vfx_projects || []),
          ...(local.vfx_projects || []),
        ]),
        interactive_3d: sortByOrder([
          ...(remote.interactive_3d || []),
          ...(local.interactive_3d || []),
        ]),
        audio_tracks: sortByOrder([
          ...(remote.audio_tracks || []),
          ...(local.audio_tracks || []),
        ]),
        designs: sortByOrder([...(remote.designs || []), ...(local.designs || [])]),
      });
      appendLog('Dados sincronizados com o Firebase Firestore.');
    } catch (err) {
      appendLog(`Modo local ativado: ${err.message}`);
      setCollectionsData({
        videos: sortByOrder(local.videos),
        vfx_projects: sortByOrder(local.vfx_projects),
        interactive_3d: sortByOrder(local.interactive_3d),
        audio_tracks: sortByOrder(local.audio_tracks),
        designs: sortByOrder(local.designs),
      });
    }
  };

  useEffect(() => {
    fetchAllCollections();
  }, []);

  const resetForms = () => {
    setEditingItem(null);
    setVideoFile(null);
    setVideoSourceMode('upload');
    setVideoForm({
      title: '',
      description: '',
      category: 'Produção Audiovisual',
      format: 'horizontal',
      videoUrl: '',
      timecode: '00:00:57',
    });
    setVfxForm({
      title: '',
      description: '',
      nodes: 'Composição Digital & Color Grading',
    });
    setRawFile(null);
    setVfxFile(null);
    setRawSourceMode('upload');
    setVfxSourceMode('upload');
    setRawUrlInput('');
    setVfxUrlInput('');
    setDesignForm({
      title: '',
      category: 'Direção de Arte',
      layoutType: 'cards_3d',
    });
    setDesignSourceMode('upload');
    setDesignUrlsInput('');
    setDesignFiles([]);
    setAudioForm({ title: '', description: '', sampleRate: '48kHz / 24-Bit' });
    setAudioSourceMode('upload');
    setAudioUrlInput('');
    setAudioFile(null);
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

  const handleStartEdit = (item) => {
    setAlert(null);
    setEditingItem({ collection: activeCollectionName, item });

    if (activeTab === 'videos') {
      const detectedFormat = isVerticalVideoItem(item) ? 'vertical' : 'horizontal';
      setVideoSourceMode(item.sourceType === 'upload' ? 'upload' : 'link');
      setVideoFile(null);
      setVideoForm({
        title: item.title || '',
        description: item.description || '',
        category: item.category || 'Produção Audiovisual',
        format: detectedFormat,
        videoUrl: item.videoUrl || '',
        timecode: item.timecode || '00:00:57',
      });
    } else if (activeTab === 'designs') {
      setDesignFiles([]);
      setDesignSourceMode('upload');
      setDesignUrlsInput(
        Array.isArray(item.images) && item.images.length > 0
          ? item.images.join('\n')
          : item.imageUrl || ''
      );
      setDesignForm({
        title: item.title || '',
        category: item.category || 'Direção de Arte',
        layoutType: item.layoutType || 'cards_3d',
      });
    } else if (activeTab === 'vfx') {
      setRawFile(null);
      setVfxFile(null);
      setRawSourceMode('upload');
      setVfxSourceMode('upload');
      setRawUrlInput(item.rawImageUrl || '');
      setVfxUrlInput(item.vfxImageUrl || '');
      setVfxForm({
        title: item.title || '',
        description: item.description || '',
        nodes: item.nodes || 'Composição Digital & Color Grading',
      });
    } else if (activeTab === 'trifold') {
      setTrifoldForm({
        title: item.title || '',
        description: item.description || '',
        externalUrl: item.externalUrl || '',
        htmlCode: item.htmlCode || '',
      });
    } else if (activeTab === 'audio') {
      setAudioFile(null);
      setAudioSourceMode('upload');
      setAudioUrlInput(item.audioUrl || '');
      setAudioForm({
        title: item.title || '',
        description: item.description || '',
        sampleRate: item.sampleRate || '48kHz / 24-Bit',
      });
    }

    appendLog(`Editando "${item.title}" em ${activeCollectionName}.`);
  };

  // DRAG & DROP: Reordena itens e salva o campo `order` no Firestore / LocalStore
  const handleDragEnd = async (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = activeItems.findIndex((i) => i.id === active.id);
    const newIndex = activeItems.findIndex((i) => i.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(activeItems, oldIndex, newIndex).map((item, idx) => ({
      ...item,
      order: idx,
    }));

    setCollectionsData((prev) => ({
      ...prev,
      [activeCollectionName]: reordered,
    }));

    try {
      const localIds = reordered
        .filter((i) => String(i.id).startsWith('local-'))
        .map((i) => i.id);
      if (localIds.length > 0) {
        reorderLocalCollectionItems(activeCollectionName, localIds);
      }

      if (isFirebaseConfigured) {
        const remoteItems = reordered.filter(
          (i) => !String(i.id).startsWith('local-')
        );
        if (remoteItems.length > 0) {
          const batch = writeBatch(db);
          remoteItems.forEach((item) => {
            batch.update(doc(db, activeCollectionName, item.id), {
              order: item.order,
            });
          });
          await batch.commit();
        }
      }
      appendLog(`Ordem de exibição atualizada em ${activeCollectionName}.`);
      setAlert({
        type: 'success',
        text: 'Nova ordem de exibição salva e aplicada na vitrine!',
      });
    } catch (err) {
      appendLog(`Erro ao salvar reordenação: ${err.message}`);
      setAlert({
        type: 'error',
        text: `Falha ao salvar a nova ordem: ${err.message}`,
      });
    }
  };

  // HANDLER: VÍDEOS (Criação ou Edição Completa)
  const handleVideoSubmit = async (e) => {
    e.preventDefault();
    const isEditingThis =
      editingItem && editingItem.collection === 'videos';

    if (!isEditingThis) {
      if (videoSourceMode === 'upload' && !videoFile) {
        setAlert({
          type: 'error',
          text: 'Selecione um arquivo de vídeo (.mp4 ou .webm) para enviar.',
        });
        return;
      }
      if (videoSourceMode === 'link' && !videoForm.videoUrl.trim()) {
        setAlert({
          type: 'error',
          text: 'Informe a URL do vídeo.',
        });
        return;
      }
    }

    setSubmitting(true);
    setAlert(null);

    try {
      const rawLink = videoForm.videoUrl.trim();
      const extractedYtId =
        videoSourceMode === 'link' ? extractYouTubeId(rawLink) : null;
      let finalVideoUrl =
        videoSourceMode === 'link' && rawLink
          ? extractedYtId || rawLink
          : isEditingThis
          ? editingItem.item.videoUrl
          : '';
      let finalFileName = isEditingThis ? editingItem.item.fileName || null : null;

      if (videoSourceMode === 'upload' && videoFile) {
        appendLog(`Enviando novo vídeo "${videoFile.name}" (${videoForm.format})...`);
        finalFileName = videoFile.name;
        if (isFirebaseConfigured) {
          const ts = Date.now();
          const safeName = videoFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          try {
            const videoRef = ref(storage, `videos/${ts}_${safeName}`);
            const snap = await uploadBytes(videoRef, videoFile);
            finalVideoUrl = await getDownloadURL(snap.ref);
            appendLog('Upload concluído no Firebase Storage!');
          } catch {
            finalVideoUrl = await fileToDataUrl(videoFile);
          }
        } else {
          finalVideoUrl = await fileToDataUrl(videoFile);
        }
      }

      if (isEditingThis) {
        const updatePayload = {
          title: videoForm.title.trim(),
          description: videoForm.description.trim(),
          category: videoForm.category.trim() || 'Produção Audiovisual',
          format: videoForm.format,
          videoUrl: finalVideoUrl,
          sourceType: videoFile ? 'upload' : videoSourceMode,
          fileName: finalFileName,
          timecode: videoForm.timecode.trim() || '00:00:57',
        };

        if (
          String(editingItem.item.id).startsWith('local-') ||
          !isFirebaseConfigured
        ) {
          updateLocalCollectionItem('videos', editingItem.item.id, updatePayload);
        } else {
          await updateDoc(doc(db, 'videos', editingItem.item.id), {
            ...updatePayload,
            updatedAt: serverTimestamp(),
          });
        }

        appendLog(`Vídeo "${updatePayload.title}" atualizado com sucesso.`);
        setAlert({
          type: 'success',
          text: 'Vídeo atualizado no Firestore com sucesso!',
        });
      } else {
        const payload = {
          title: videoForm.title.trim(),
          description: videoForm.description.trim(),
          category: videoForm.category.trim() || 'Produção Audiovisual',
          format: videoForm.format,
          videoUrl: finalVideoUrl,
          sourceType: videoSourceMode,
          fileName: finalFileName,
          timecode: videoForm.timecode.trim() || '00:00:57',
          order: 0,
          createdAt: serverTimestamp(),
        };

        if (isFirebaseConfigured) {
          try {
            await addDoc(collection(db, 'videos'), payload);
          } catch {
            addLocalCollectionItem('videos', payload);
          }
        } else {
          addLocalCollectionItem('videos', payload);
        }

        setAlert({
          type: 'success',
          text:
            videoForm.format === 'vertical'
              ? 'Vídeo Vertical (9:16) publicado na Linha 1!'
              : 'Vídeo Horizontal (16:9) publicado na Linha 2!',
        });
      }

      resetForms();
      e.target.reset();
      await fetchAllCollections();
    } catch (err) {
      setAlert({ type: 'error', text: `Falha ao salvar vídeo: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  // HANDLER: VFX (Criação ou Edição — Upload de Arquivo ou Link Externo)
  const handleVfxSubmit = async (e) => {
    e.preventDefault();
    const isEditingThis =
      editingItem && editingItem.collection === 'vfx_projects';

    const hasRawLink = rawSourceMode === 'link' && rawUrlInput.trim().length > 0;
    const hasVfxLink = vfxSourceMode === 'link' && vfxUrlInput.trim().length > 0;

    if (!isEditingThis && !hasRawLink && !rawFile) {
      setAlert({
        type: 'error',
        text: 'Informe a Imagem Antes (Upload de Arquivo ou Link Externo).',
      });
      return;
    }
    if (!isEditingThis && !hasVfxLink && !vfxFile) {
      setAlert({
        type: 'error',
        text: 'Informe a Imagem Depois (Upload de Arquivo ou Link Externo).',
      });
      return;
    }
    setSubmitting(true);
    setAlert(null);
    try {
      let rawImageUrl = isEditingThis ? editingItem.item.rawImageUrl : '';
      let vfxImageUrl = isEditingThis ? editingItem.item.vfxImageUrl : '';

      const ts = Date.now();
      const slug = vfxForm.title
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_')
        .slice(0, 32);

      if (hasRawLink) {
        rawImageUrl = rawUrlInput.trim();
      } else if (rawFile) {
        if (isFirebaseConfigured) {
          try {
            const rawRef = ref(storage, `vfx_images/${ts}_${slug}_raw_${rawFile.name}`);
            const rawSnap = await uploadBytes(rawRef, rawFile);
            rawImageUrl = await getDownloadURL(rawSnap.ref);
          } catch {
            rawImageUrl = await compressImageFile(rawFile);
          }
        } else {
          rawImageUrl = await fileToDataUrl(rawFile);
        }
      }

      if (hasVfxLink) {
        vfxImageUrl = vfxUrlInput.trim();
      } else if (vfxFile) {
        if (isFirebaseConfigured) {
          try {
            const vfxRef = ref(storage, `vfx_images/${ts}_${slug}_vfx_${vfxFile.name}`);
            const vfxSnap = await uploadBytes(vfxRef, vfxFile);
            vfxImageUrl = await getDownloadURL(vfxSnap.ref);
          } catch {
            vfxImageUrl = await compressImageFile(vfxFile);
          }
        } else {
          vfxImageUrl = await fileToDataUrl(vfxFile);
        }
      }

      const payload = {
        title: vfxForm.title.trim(),
        description: vfxForm.description.trim(),
        nodes: vfxForm.nodes.trim() || 'Composição Digital',
        rawImageUrl,
        vfxImageUrl,
        timecode: '00:01:12',
      };

      if (isEditingThis) {
        if (
          String(editingItem.item.id).startsWith('local-') ||
          !isFirebaseConfigured
        ) {
          updateLocalCollectionItem('vfx_projects', editingItem.item.id, payload);
        } else {
          await updateDoc(doc(db, 'vfx_projects', editingItem.item.id), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        }
        setAlert({ type: 'success', text: 'Projeto VFX atualizado com sucesso!' });
      } else {
        if (isFirebaseConfigured) {
          try {
            await addDoc(collection(db, 'vfx_projects'), {
              ...payload,
              order: 0,
              createdAt: serverTimestamp(),
            });
          } catch {
            addLocalCollectionItem('vfx_projects', payload);
          }
        } else {
          addLocalCollectionItem('vfx_projects', payload);
        }
        setAlert({ type: 'success', text: 'Comparativo VFX publicado com sucesso!' });
      }

      resetForms();
      e.target.reset();
      await fetchAllCollections();
    } catch (err) {
      setAlert({ type: 'error', text: `Erro no upload de VFX: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  // HANDLER: DESIGN (Criação ou Edição — Upload de Arquivo ou Link Externo)
  const handleDesignSubmit = async (e) => {
    e.preventDefault();
    const isEditingThis =
      editingItem && editingItem.collection === 'designs';

    const parsedExternalUrls =
      designSourceMode === 'link'
        ? designUrlsInput
            .split(/[\n,]+/)
            .map((u) => u.trim())
            .filter(Boolean)
        : [];
    const hasExternalLinks = parsedExternalUrls.length > 0;

    if (!isEditingThis && !hasExternalLinks && (!designFiles || designFiles.length === 0)) {
      setAlert({
        type: 'error',
        text: 'Envie pelo menos uma imagem ou cole um Link Externo (URL) para o projeto de Design.',
      });
      return;
    }

    setSubmitting(true);
    setAlert(null);

    try {
      let uploadedUrls = isEditingThis
        ? editingItem.item.images || [editingItem.item.imageUrl]
        : [];

      if (hasExternalLinks) {
        uploadedUrls = parsedExternalUrls;
      } else if (designFiles && designFiles.length > 0) {
        uploadedUrls = [];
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
      }

      const payload = {
        title: designForm.title.trim(),
        category: designForm.category.trim() || 'Direção de Arte',
        layoutType: designForm.layoutType,
        imageUrl: uploadedUrls[0],
        images: uploadedUrls,
        dimensions:
          designForm.layoutType === 'cards_3d'
            ? `${uploadedUrls.length} imagem(ns)`
            : 'Destaque Individual',
      };

      if (isEditingThis) {
        if (
          String(editingItem.item.id).startsWith('local-') ||
          !isFirebaseConfigured
        ) {
          updateLocalCollectionItem('designs', editingItem.item.id, payload);
        } else {
          await updateDoc(doc(db, 'designs', editingItem.item.id), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        }
        setAlert({ type: 'success', text: 'Projeto de Design atualizado com sucesso!' });
      } else {
        if (isFirebaseConfigured) {
          try {
            await addDoc(collection(db, 'designs'), {
              ...payload,
              order: 0,
              createdAt: serverTimestamp(),
            });
          } catch {
            addLocalCollectionItem('designs', payload);
          }
        } else {
          addLocalCollectionItem('designs', payload);
        }
        setAlert({ type: 'success', text: 'Projeto de Design publicado com sucesso!' });
      }

      resetForms();
      e.target.reset();
      await fetchAllCollections();
    } catch (err) {
      setAlert({ type: 'error', text: `Erro no upload de design: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  // HANDLER: TRIFOLD 3D (Criação ou Edição)
  const handleTrifoldSubmit = async (e) => {
    e.preventDefault();
    const isEditingThis =
      editingItem && editingItem.collection === 'interactive_3d';
    setSubmitting(true);
    setAlert(null);
    try {
      const payload = {
        title: trifoldForm.title.trim(),
        description: trifoldForm.description.trim(),
        externalUrl: trifoldForm.externalUrl.trim(),
        htmlCode: trifoldForm.htmlCode,
        category: 'Apresentação 3D',
      };

      if (isEditingThis) {
        if (
          String(editingItem.item.id).startsWith('local-') ||
          !isFirebaseConfigured
        ) {
          updateLocalCollectionItem('interactive_3d', editingItem.item.id, payload);
        } else {
          await updateDoc(doc(db, 'interactive_3d', editingItem.item.id), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        }
      } else if (isFirebaseConfigured) {
        try {
          await addDoc(collection(db, 'interactive_3d'), {
            ...payload,
            order: 0,
            createdAt: serverTimestamp(),
          });
        } catch {
          addLocalCollectionItem('interactive_3d', payload);
        }
      } else {
        addLocalCollectionItem('interactive_3d', payload);
      }

      setEditingItem(null);
      setAlert({
        type: 'success',
        text: 'Apresentação Trifold 3D salva com sucesso!',
      });
      await fetchAllCollections();
    } catch (err) {
      setAlert({ type: 'error', text: `Falha ao salvar Trifold 3D: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  // HANDLER: ÁUDIO (Criação ou Edição — Upload de Arquivo ou Link Externo)
  const handleAudioSubmit = async (e) => {
    e.preventDefault();
    const isEditingThis =
      editingItem && editingItem.collection === 'audio_tracks';

    const hasAudioLink = audioSourceMode === 'link' && audioUrlInput.trim().length > 0;

    if (!isEditingThis && !hasAudioLink && !audioFile) {
      setAlert({
        type: 'error',
        text: 'Selecione um arquivo de áudio (.mp3 / .wav) ou cole um Link Externo (URL).',
      });
      return;
    }
    setSubmitting(true);
    setAlert(null);
    try {
      let audioUrl = isEditingThis ? editingItem.item.audioUrl : '';
      let fileName = isEditingThis ? editingItem.item.fileName : '';

      if (hasAudioLink) {
        audioUrl = audioUrlInput.trim();
        fileName = 'link-externo';
      } else if (audioFile) {
        fileName = audioFile.name;
        if (isFirebaseConfigured) {
          const ts = Date.now();
          try {
            const audioRef = ref(storage, `audio/${ts}_${audioFile.name}`);
            const snap = await uploadBytes(audioRef, audioFile);
            audioUrl = await getDownloadURL(snap.ref);
          } catch {
            audioUrl = await fileToDataUrl(audioFile);
          }
        } else {
          audioUrl = await fileToDataUrl(audioFile);
        }
      }

      const payload = {
        title: audioForm.title.trim(),
        description: audioForm.description.trim(),
        sampleRate: audioForm.sampleRate.trim() || '48kHz / 24-Bit',
        fileName,
        audioUrl,
        timecode: '00:00:32',
      };

      if (isEditingThis) {
        if (
          String(editingItem.item.id).startsWith('local-') ||
          !isFirebaseConfigured
        ) {
          updateLocalCollectionItem('audio_tracks', editingItem.item.id, payload);
        } else {
          await updateDoc(doc(db, 'audio_tracks', editingItem.item.id), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        }
        setAlert({ type: 'success', text: 'Faixa de áudio atualizada com sucesso!' });
      } else {
        if (isFirebaseConfigured) {
          try {
            await addDoc(collection(db, 'audio_tracks'), {
              ...payload,
              order: 0,
              createdAt: serverTimestamp(),
            });
          } catch {
            addLocalCollectionItem('audio_tracks', payload);
          }
        } else {
          addLocalCollectionItem('audio_tracks', payload);
        }
        setAlert({ type: 'success', text: 'Faixa de áudio publicada com sucesso!' });
      }

      resetForms();
      e.target.reset();
      await fetchAllCollections();
    } catch (err) {
      setAlert({ type: 'error', text: `Erro no upload de áudio: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (collectionName, id) => {
    try {
      if (editingItem && editingItem.item.id === id) {
        resetForms();
      }
      if (String(id).startsWith('local-') || !isFirebaseConfigured) {
        removeLocalCollectionItem(collectionName, id);
      } else {
        await deleteDoc(doc(db, collectionName, id));
      }
      appendLog(`Item removido de ${collectionName}.`);
      await fetchAllCollections();
    } catch (err) {
      appendLog(`Erro ao remover item: ${err.message}`);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isEditingCurrentTab =
    editingItem && editingItem.collection === activeCollectionName;

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-[#111115] font-sans flex flex-col">
      <header className="border-b border-[#E4E4EC] bg-white px-4 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#31A8FF]" />
            <span className="w-3 h-3 rounded-full bg-[#EA77FF]" />
            <span className="w-3 h-3 rounded-full bg-[#9999FF]" />
          </div>
          <span className="font-display text-base font-black tracking-tight text-[#111115]">
            Painel Administrativo — Portfólio Ivan Gomes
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
            <span>Ver Vitrine</span>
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
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#E4E4EC] bg-white flex flex-col justify-between">
          <div>
            <div className="border-b border-[#E4E4EC] px-6 py-4 flex items-center justify-between">
              <span className="font-display text-xs uppercase tracking-wider text-[#52525B] font-extrabold flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[#31A8FF]" />
                Categorias do Portfólio
              </span>
            </div>

            <nav className="divide-y divide-[#E4E4EC]">
              {INGEST_CHANNELS.map((ch) => {
                const isActive = activeTab === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(ch.id);
                      setAlert(null);
                      resetForms();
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
                CRUD &amp; Reordenação
              </span>
              <span className="text-[#31A8FF]">Ativo</span>
            </div>
            <p className="text-[11px]">
              Arraste os itens na lista ao lado para reordenar ou clique no lápis para editar
              título, formato e mídia.
            </p>
          </div>
        </aside>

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

            {activeTab === 'videos' ? (
              <VideoBlockBuilder
                legacyVideos={collectionsData.videos}
                appendLog={appendLog}
              />
            ) : activeTab === 'designs' ? (
              <DesignArtManager appendLog={appendLog} />
            ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
              <div className="xl:col-span-7 bg-white border border-[#E4E4EC] rounded-3xl shadow-studio overflow-hidden">
                <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Activity className="w-4 h-4 text-[#31A8FF] shrink-0" />
                    <h2 className="font-display text-sm font-black uppercase tracking-wide text-[#111115] truncate">
                      {isEditingCurrentTab
                        ? `Editando: ${editingItem.item.title}`
                        : activeTab === 'videos'
                        ? 'Publicar Vídeo — Vertical (9:16) ou Horizontal (16:9)'
                        : activeTab === 'designs'
                        ? 'Publicar Design — Leque 3D ou Destaque Individual'
                        : activeTab === 'vfx'
                        ? 'Publicar Comparativo VFX — Antes & Depois'
                        : activeTab === 'trifold'
                        ? 'Configurar Apresentação Trifold 3D'
                        : 'Publicar Faixa de Áudio'}
                    </h2>
                  </div>

                  {isEditingCurrentTab && (
                    <button
                      type="button"
                      onClick={resetForms}
                      className="px-3 py-1 rounded-full bg-rose-500/10 text-rose-600 hover:bg-rose-500 hover:text-white text-xs font-bold flex items-center gap-1 transition-colors shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cancelar</span>
                    </button>
                  )}
                </div>

                <div className="p-6">
                  {/* ABA VÍDEOS */}
                  {activeTab === 'videos' && (
                    <form onSubmit={handleVideoSubmit} className="space-y-5">
                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-2">
                          1. Formato de Exibição na Vitrine *
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setVideoForm({ ...videoForm, format: 'vertical' })
                            }
                            className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                              videoForm.format === 'vertical'
                                ? 'border-[#EA77FF] bg-[#EA77FF]/10 text-[#111115] shadow-sm'
                                : 'border-[#E4E4EC] bg-[#FAFAFC] text-[#52525B]'
                            }`}
                          >
                            <Smartphone className="w-5 h-5 text-[#a81ec4] shrink-0 mt-0.5" />
                            <div>
                              <div className="font-display text-sm font-black text-[#111115]">
                                Vertical (9:16)
                              </div>
                              <div className="text-xs text-[#52525B] mt-0.5">
                                Linha 1: Reels / Shorts em Grid de 3 colunas
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setVideoForm({ ...videoForm, format: 'horizontal' })
                            }
                            className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                              videoForm.format === 'horizontal'
                                ? 'border-[#EA77FF] bg-[#EA77FF]/10 text-[#111115] shadow-sm'
                                : 'border-[#E4E4EC] bg-[#FAFAFC] text-[#52525B]'
                            }`}
                          >
                            <Monitor className="w-5 h-5 text-[#a81ec4] shrink-0 mt-0.5" />
                            <div>
                              <div className="font-display text-sm font-black text-[#111115]">
                                Horizontal (16:9)
                              </div>
                              <div className="text-xs text-[#52525B] mt-0.5">
                                Linha 2: Cinema largura total de ponta a ponta
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-2">
                          2. {isEditingCurrentTab ? 'Substituir Mídia (Opcional)' : 'Origem da Mídia *'}
                        </label>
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
                            <span>Upload Direto (.mp4 / .webm)</span>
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
                            <span>Link (YouTube / Reels / Vimeo)</span>
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Título do Vídeo *
                        </label>
                        <input
                          type="text"
                          required
                          value={videoForm.title}
                          onChange={(e) =>
                            setVideoForm({ ...videoForm, title: e.target.value })
                          }
                          placeholder="Ex: Campanha Comercial 2026"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#EA77FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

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
                          placeholder="Publicidade / Reels / Showreel"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#EA77FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      {videoSourceMode === 'upload' ? (
                        <div className="border-2 border-dashed border-[#EA77FF]/50 bg-[#EA77FF]/5 rounded-2xl p-5">
                          <label className="block text-xs font-bold text-[#a81ec4] mb-2">
                            {isEditingCurrentTab
                              ? 'Novo Arquivo de Vídeo (.mp4 ou .webm) — deixe vazio para manter o atual'
                              : 'Arquivo de Vídeo (.mp4 ou .webm) *'}
                          </label>
                          <input
                            type="file"
                            accept="video/mp4,video/webm,.mp4,.webm"
                            required={!isEditingCurrentTab}
                            onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                            className="w-full text-xs text-[#52525B] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#EA77FF] file:text-white file:font-bold hover:file:brightness-95 cursor-pointer"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-bold text-[#111115] mb-1.5">
                            URL do Vídeo (YouTube Padrão ou YouTube Shorts) *
                          </label>
                          <input
                            type="url"
                            required={!isEditingCurrentTab}
                            value={videoForm.videoUrl}
                            onChange={(e) =>
                              setVideoForm({ ...videoForm, videoUrl: e.target.value })
                            }
                            placeholder="https://www.youtube.com/watch?v=... ou https://www.youtube.com/shorts/..."
                            className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#EA77FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Descrição
                        </label>
                        <textarea
                          rows={3}
                          value={videoForm.description}
                          onChange={(e) =>
                            setVideoForm({ ...videoForm, description: e.target.value })
                          }
                          placeholder="Breve descrição do projeto audiovisual..."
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
                            ? 'Salvando Alterações...'
                            : isEditingCurrentTab
                            ? 'Salvar Alterações do Vídeo'
                            : `Publicar Vídeo ${
                                videoForm.format === 'vertical'
                                  ? 'Vertical (9:16)'
                                  : 'Horizontal (16:9)'
                              }`}
                        </span>
                      </button>
                    </form>
                  )}

                  {/* ABA DESIGN */}
                  {activeTab === 'designs' && (
                    <form onSubmit={handleDesignSubmit} className="space-y-5">
                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-2">
                          Formato de Exibição na Seção Design *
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
                              Galeria em Leque 3D
                            </div>
                            <div className="text-xs text-[#52525B] mt-0.5">
                              Conjunto com abertura isométrica (upload múltiplo)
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
                          Título da Arte / Projeto *
                        </label>
                        <input
                          type="text"
                          required
                          value={designForm.title}
                          onChange={(e) =>
                            setDesignForm({ ...designForm, title: e.target.value })
                          }
                          placeholder="Ex: Identidade Visual Neon Horizon"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Categoria
                        </label>
                        <input
                          type="text"
                          value={designForm.category}
                          onChange={(e) =>
                            setDesignForm({ ...designForm, category: e.target.value })
                          }
                          placeholder="Identidade Visual / Campanha / Editorial"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <label className="block text-xs font-bold text-[#111115]">
                            Mídia do Projeto de Design *
                          </label>
                          <div className="inline-flex p-0.5 rounded-full bg-[#F3F4F8] border border-[#E4E4EC]">
                            <button
                              type="button"
                              onClick={() => setDesignSourceMode('upload')}
                              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                                designSourceMode === 'upload'
                                  ? 'bg-white text-[#111115] shadow-sm'
                                  : 'text-[#52525B]'
                              }`}
                            >
                              Upload de Arquivo
                            </button>
                            <button
                              type="button"
                              onClick={() => setDesignSourceMode('link')}
                              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                                designSourceMode === 'link'
                                  ? 'bg-white text-[#111115] shadow-sm'
                                  : 'text-[#52525B]'
                              }`}
                            >
                              Link Externo (URL)
                            </button>
                          </div>
                        </div>

                        {designSourceMode === 'upload' ? (
                          <div className="border-2 border-dashed border-[#31A8FF]/50 bg-[#31A8FF]/5 rounded-2xl p-5">
                            <label className="block text-xs font-bold text-[#0974c2] mb-2">
                              {isEditingCurrentTab
                                ? 'Substituir Imagens (Opcional — deixe vazio para manter as atuais)'
                                : designForm.layoutType === 'cards_3d'
                                ? 'Selecionar Imagens (Suporta Múltiplos Arquivos) *'
                                : 'Selecionar Imagem Principal *'}
                            </label>
                            <input
                              type="file"
                              accept="image/*"
                              multiple={designForm.layoutType === 'cards_3d'}
                              onChange={(e) =>
                                setDesignFiles(Array.from(e.target.files || []))
                              }
                              className="w-full text-xs text-[#52525B] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#31A8FF] file:text-white file:font-bold cursor-pointer"
                            />
                          </div>
                        ) : (
                          <div className="border border-[#31A8FF]/50 bg-[#FAFAFC] rounded-2xl p-4 space-y-2">
                            <label className="block text-xs font-bold text-[#0974c2]">
                              Link(s) Externo(s) das Imagens (Postimages, Imgur, etc.)
                            </label>
                            <input
                              type="text"
                              value={designUrlsInput}
                              onChange={(e) => setDesignUrlsInput(e.target.value)}
                              placeholder="https://i.postimg.cc/.../arte1.jpg (separe várias URLs com vírgula)"
                              className="w-full bg-white border border-[#E4E4EC] focus:border-[#31A8FF] focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                            />
                            <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-300/60 rounded-lg px-3 py-1.5">
                              Atenção: Copie o 'Link Direto' da imagem (a URL deve terminar
                              obrigatoriamente em .jpg, .png ou .webp)
                            </p>
                          </div>
                        )}
                      </div>

                      {designPreviews.length > 0 && (
                        <div className="border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl p-4">
                          <div className="text-xs font-bold text-[#111115] mb-3">
                            Preview ({designPreviews.length} imagem(ns))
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
                            ? 'Salvando...'
                            : isEditingCurrentTab
                            ? 'Salvar Alterações do Design'
                            : 'Publicar em Design'}
                        </span>
                      </button>
                    </form>
                  )}

                  {/* ABA VFX */}
                  {activeTab === 'vfx' && (
                    <form onSubmit={handleVfxSubmit} className="space-y-5">
                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Título do Projeto VFX *
                        </label>
                        <input
                          type="text"
                          required
                          value={vfxForm.title}
                          onChange={(e) =>
                            setVfxForm({ ...vfxForm, title: e.target.value })
                          }
                          placeholder="Ex: Tempestade Atmosférica & Iluminação"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#9999FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Descrição
                        </label>
                        <input
                          type="text"
                          value={vfxForm.description}
                          onChange={(e) =>
                            setVfxForm({ ...vfxForm, description: e.target.value })
                          }
                          placeholder="Ex: Substituição de céu, partículas e ambientação"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#9999FF] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <label className="block text-xs font-bold text-[#111115]">
                              1. Imagem Antes {isEditingCurrentTab ? '(Opcional)' : '*'}
                            </label>
                            <div className="inline-flex p-0.5 rounded-full bg-white border border-[#E4E4EC]">
                              <button
                                type="button"
                                onClick={() => setRawSourceMode('upload')}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  rawSourceMode === 'upload'
                                    ? 'bg-[#111115] text-white'
                                    : 'text-[#52525B]'
                                }`}
                              >
                                Upload
                              </button>
                              <button
                                type="button"
                                onClick={() => setRawSourceMode('link')}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  rawSourceMode === 'link'
                                    ? 'bg-[#111115] text-white'
                                    : 'text-[#52525B]'
                                }`}
                              >
                                Link URL
                              </button>
                            </div>
                          </div>
                          {rawSourceMode === 'upload' ? (
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => setRawFile(e.target.files?.[0] || null)}
                              className="w-full text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border file:border-[#E4E4EC] file:bg-white file:text-[#111115] file:font-bold cursor-pointer"
                            />
                          ) : (
                            <div className="space-y-1.5">
                              <input
                                type="text"
                                value={rawUrlInput}
                                onChange={(e) => setRawUrlInput(e.target.value)}
                                placeholder="https://i.postimg.cc/.../antes.jpg"
                                className="w-full bg-white border border-[#E4E4EC] focus:border-[#9999FF] focus:outline-none px-3 py-2 text-xs text-[#111115] rounded-xl"
                              />
                              <p className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-300/60 rounded-lg px-2.5 py-1">
                                Atenção: Copie o 'Link Direto' da imagem (a URL deve terminar
                                obrigatoriamente em .jpg, .png ou .webp)
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="border border-[#9999FF]/50 bg-[#9999FF]/10 rounded-2xl p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <label className="block text-xs font-bold text-[#4848d6]">
                              2. Imagem Depois {isEditingCurrentTab ? '(Opcional)' : '*'}
                            </label>
                            <div className="inline-flex p-0.5 rounded-full bg-white border border-[#9999FF]/40">
                              <button
                                type="button"
                                onClick={() => setVfxSourceMode('upload')}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  vfxSourceMode === 'upload'
                                    ? 'bg-[#9999FF] text-[#111115]'
                                    : 'text-[#52525B]'
                                }`}
                              >
                                Upload
                              </button>
                              <button
                                type="button"
                                onClick={() => setVfxSourceMode('link')}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  vfxSourceMode === 'link'
                                    ? 'bg-[#9999FF] text-[#111115]'
                                    : 'text-[#52525B]'
                                }`}
                              >
                                Link URL
                              </button>
                            </div>
                          </div>
                          {vfxSourceMode === 'upload' ? (
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => setVfxFile(e.target.files?.[0] || null)}
                              className="w-full text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-[#9999FF] file:text-[#111115] file:font-bold cursor-pointer"
                            />
                          ) : (
                            <div className="space-y-1.5">
                              <input
                                type="text"
                                value={vfxUrlInput}
                                onChange={(e) => setVfxUrlInput(e.target.value)}
                                placeholder="https://i.postimg.cc/.../depois.jpg"
                                className="w-full bg-white border border-[#9999FF]/50 focus:border-[#4848d6] focus:outline-none px-3 py-2 text-xs text-[#111115] rounded-xl"
                              />
                              <p className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-300/60 rounded-lg px-2.5 py-1">
                                Atenção: Copie o 'Link Direto' da imagem (a URL deve terminar
                                obrigatoriamente em .jpg, .png ou .webp)
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {(rawPreview || (rawSourceMode === 'link' && rawUrlInput.trim())) &&
                        (vfxPreview || (vfxSourceMode === 'link' && vfxUrlInput.trim())) && (
                        <div className="border border-[#E4E4EC] bg-[#FAFAFC] rounded-2xl p-3 space-y-2">
                          <div className="text-xs font-bold text-[#31A8FF]">
                            Preview Antes / Depois
                          </div>
                          <div className="aspect-video overflow-hidden rounded-xl border border-[#E4E4EC]">
                            <ReactCompareSlider
                              itemOne={
                                <ReactCompareSliderImage
                                  src={
                                    rawSourceMode === 'link' && rawUrlInput.trim()
                                      ? rawUrlInput.trim()
                                      : rawPreview
                                  }
                                  alt="Antes"
                                />
                              }
                              itemTwo={
                                <ReactCompareSliderImage
                                  src={
                                    vfxSourceMode === 'link' && vfxUrlInput.trim()
                                      ? vfxUrlInput.trim()
                                      : vfxPreview
                                  }
                                  alt="Depois"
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
                            ? 'Salvando...'
                            : isEditingCurrentTab
                            ? 'Salvar Alterações VFX'
                            : 'Publicar Comparativo VFX'}
                        </span>
                      </button>
                    </form>
                  )}

                  {/* ABA TRIFOLD 3D */}
                  {activeTab === 'trifold' && (
                    <form onSubmit={handleTrifoldSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Título da Apresentação 3D *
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
                          Descrição *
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
                          <span>Código HTML 3D (Opcional)</span>
                          <Code2 className="w-4 h-4 text-[#31A8FF]" />
                        </label>
                        <textarea
                          rows={4}
                          value={trifoldForm.htmlCode}
                          onChange={(e) =>
                            setTrifoldForm({ ...trifoldForm, htmlCode: e.target.value })
                          }
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-xs text-[#111115] rounded-xl"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#111115] hover:bg-[#31A8FF] disabled:opacity-50 text-white font-display text-sm font-bold py-4 px-6 rounded-full transition-all flex items-center justify-center gap-2 shadow-lg"
                      >
                        <Box className="w-4 h-4" />
                        <span>
                          {isEditingCurrentTab
                            ? 'Salvar Alterações 3D'
                            : 'Salvar Apresentação 3D'}
                        </span>
                      </button>
                    </form>
                  )}

                  {/* ABA ÁUDIO */}
                  {activeTab === 'audio' && (
                    <form onSubmit={handleAudioSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Nome da Faixa *
                        </label>
                        <input
                          type="text"
                          required
                          value={audioForm.title}
                          onChange={(e) =>
                            setAudioForm({ ...audioForm, title: e.target.value })
                          }
                          placeholder="Ex: Ambientação Cinemática & Sub-Bass"
                          className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#00E4B5] focus:bg-white focus:outline-none px-4 py-3 text-sm text-[#111115] rounded-xl"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111115] mb-1.5">
                          Descrição *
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

                      <div className="border border-[#00E4B5]/50 bg-[#00E4B5]/5 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <label className="block text-xs font-bold text-[#008a6e]">
                            Áudio (.mp3 ou .wav) {isEditingCurrentTab ? '(Opcional)' : '*'}
                          </label>
                          <div className="inline-flex p-0.5 rounded-full bg-white border border-[#00E4B5]/40">
                            <button
                              type="button"
                              onClick={() => setAudioSourceMode('upload')}
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                audioSourceMode === 'upload'
                                  ? 'bg-[#00E4B5] text-[#111115]'
                                  : 'text-[#52525B]'
                              }`}
                            >
                              Upload de Arquivo
                            </button>
                            <button
                              type="button"
                              onClick={() => setAudioSourceMode('link')}
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                audioSourceMode === 'link'
                                  ? 'bg-[#00E4B5] text-[#111115]'
                                  : 'text-[#52525B]'
                              }`}
                            >
                              Link Externo (URL)
                            </button>
                          </div>
                        </div>

                        {audioSourceMode === 'upload' ? (
                          <input
                            type="file"
                            accept=".mp3,.wav,audio/*"
                            onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                            className="w-full text-xs text-[#52525B] file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#00E4B5] file:text-[#111115] file:font-bold cursor-pointer"
                          />
                        ) : (
                          <input
                            type="text"
                            value={audioUrlInput}
                            onChange={(e) => setAudioUrlInput(e.target.value)}
                            placeholder="https://.../trilha.mp3"
                            className="w-full bg-white border border-[#E4E4EC] focus:border-[#00E4B5] focus:outline-none px-4 py-2.5 text-sm text-[#111115] rounded-xl"
                          />
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#111115] hover:bg-[#00E4B5] hover:text-[#111115] disabled:opacity-50 text-white font-display text-sm font-bold py-4 px-6 rounded-full transition-all flex items-center justify-center gap-2 shadow-lg"
                      >
                        <FileAudio className="w-4 h-4" />
                        <span>
                          {isEditingCurrentTab
                            ? 'Salvar Alterações do Áudio'
                            : 'Publicar Faixa de Áudio'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* LISTA DE ITENS PUBLICADOS COM DRAG & DROP E BOTÕES EDITAR / REMOVER */}
              <div className="xl:col-span-5 bg-white border border-[#E4E4EC] rounded-3xl shadow-studio flex flex-col overflow-hidden">
                <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between">
                  <div>
                    <span className="font-display text-xs uppercase tracking-wider font-black text-[#111115] block">
                      Itens Publicados
                    </span>
                    <span className="text-[11px] text-[#52525B]">
                      Arraste para reordenar a vitrine
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#31A8FF] bg-[#31A8FF]/10 px-3 py-0.5 rounded-full">
                    {activeItems.length}
                  </span>
                </div>

                <div className="p-3 flex-1 max-h-[540px] overflow-y-auto">
                  {activeItems.length === 0 ? (
                    <div className="py-16 text-center text-xs text-[#52525B] space-y-1">
                      <div className="font-bold text-[#111115]">
                        Nenhum item customizado cadastrado nesta seção
                      </div>
                      <div>Use o formulário ao lado para publicar novos conteúdos.</div>
                    </div>
                  ) : (
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleDragEnd}
                    >
                      <SortableContext
                        items={activeItems.map((i) => i.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        <div className="space-y-1.5">
                          {activeItems.map((item) => (
                            <SortablePublishedItem
                              key={item.id}
                              item={item}
                              activeTab={activeTab}
                              isEditing={
                                isEditingCurrentTab && editingItem.item.id === item.id
                              }
                              onEdit={handleStartEdit}
                              onDelete={(id) => handleDelete(activeCollectionName, id)}
                            />
                          ))}
                        </div>
                      </SortableContext>
                    </DndContext>
                  )}
                </div>
              </div>
            </div>
            )}
          </div>

          <div className="bg-white border border-[#E4E4EC] rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#52525B] shadow-sm">
            <span className="font-semibold text-[#111115]">{logs[0]}</span>
            <span className="text-[#31A8FF] font-bold">● Firebase Conectado</span>
          </div>
        </main>
      </div>
    </div>
  );
};
