/**
 * BLOCK ENGINE — Page Builder modular dos Vídeos
 * -------------------------------------------------
 * O layout de vídeos da vitrine é um array centralizado de Blocos (linhas).
 *  - VideoHorizontal   → 1 slot  (16:9, largura total)
 *  - VideoVerticalGrid → EXATAMENTE 3 slots (9:16, deck de cartas)
 *
 * Persistência: documento único `videos/__page_blocks__` no Firestore
 * (mesma coleção já liberada para leitura pública / escrita do admin).
 */
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { db, isFirebaseConfigured, storage } from '../config/firebase';
import { isVerticalVideoItem, parseVideoEmbed } from './nleStore';

export const PAGE_BLOCKS_DOC_ID = '__page_blocks__';
export const BLOCK_TYPES = {
  HORIZONTAL: 'VideoHorizontal',
  VERTICAL_GRID: 'VideoVerticalGrid',
};
export const VERTICAL_GRID_SLOTS = 3;

const LOCAL_BLOCKS_KEY = 'nle_page_blocks_videos_v1';

const uid = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export const slotCountForType = (type) =>
  type === BLOCK_TYPES.VERTICAL_GRID ? VERTICAL_GRID_SLOTS : 1;

export const createSlot = (data = {}) => ({
  id: uid('slot'),
  title: '',
  description: '',
  category: '',
  videoUrl: '',
  thumbnailUrl: '',
  sourceType: 'link',
  ...data,
});

export const createBlock = (type) => ({
  id: uid('block'),
  type,
  slots: Array.from({ length: slotCountForType(type) }, () => null),
});

/** Garante a matemática estrita: Horizontal = 1 slot, VerticalGrid = 3 slots. */
export const normalizeBlocks = (blocks) =>
  (Array.isArray(blocks) ? blocks : [])
    .filter(
      (b) =>
        b && (b.type === BLOCK_TYPES.HORIZONTAL || b.type === BLOCK_TYPES.VERTICAL_GRID)
    )
    .map((b) => {
      const size = slotCountForType(b.type);
      const slots = Array.from({ length: size }, (_, i) => {
        const s = Array.isArray(b.slots) ? b.slots[i] : null;
        return s && typeof s === 'object' ? { ...s, id: s.id || uid('slot') } : null;
      });
      return { id: b.id || uid('block'), type: b.type, slots };
    });

export const isPageBlocksDoc = (item) =>
  !!item && (item.id === PAGE_BLOCKS_DOC_ID || item.isPageBlocksConfig === true);

const slotFromLegacyVideo = (v) =>
  createSlot({
    id: `slot-${v.id}`,
    title: v.title || '',
    description: v.description || '',
    category: v.category || '',
    videoUrl: v.videoUrl || '',
    thumbnailUrl: v.thumbnailUrl || '',
    sourceType: v.sourceType || 'link',
    fileName: v.fileName || null,
  });

/** Migração: converte a coleção antiga de vídeos em blocos (verticais em grupos de 3). */
export const deriveBlocksFromVideos = (videos = []) => {
  const list = (videos || []).filter((v) => v && !isPageBlocksDoc(v) && v.videoUrl);
  const verticals = list.filter((v) => isVerticalVideoItem(v));
  const horizontals = list.filter((v) => !isVerticalVideoItem(v));
  const blocks = [];

  for (let i = 0; i < verticals.length; i += VERTICAL_GRID_SLOTS) {
    const chunk = verticals.slice(i, i + VERTICAL_GRID_SLOTS);
    blocks.push({
      id: `block-legacy-v-${chunk[0].id}`,
      type: BLOCK_TYPES.VERTICAL_GRID,
      slots: Array.from({ length: VERTICAL_GRID_SLOTS }, (_, idx) =>
        chunk[idx] ? slotFromLegacyVideo(chunk[idx]) : null
      ),
    });
  }

  horizontals.forEach((v) => {
    blocks.push({
      id: `block-legacy-h-${v.id}`,
      type: BLOCK_TYPES.HORIZONTAL,
      slots: [slotFromLegacyVideo(v)],
    });
  });

  return blocks;
};

const getYouTubeId = (url = '') => {
  const m = String(url).match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return m ? m[1] : null;
};

/** Capa do Facade: thumbnail enviada > capa automática do YouTube > vazio (placeholder). */
export const getSlotThumbnail = (slot) => {
  if (!slot) return '';
  if (slot.thumbnailUrl) return slot.thumbnailUrl;
  const ytId = getYouTubeId(slot.videoUrl);
  if (ytId) return `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
  return '';
};

export const isSlotFilled = (slot) => !!slot && !!(slot.videoUrl || slot.thumbnailUrl);

export const getEmbedForSlot = (slot) => parseVideoEmbed(slot?.videoUrl || '');

/* ---------------- Persistência ---------------- */

export const getLocalVideoBlocks = () => {
  try {
    const raw = localStorage.getItem(LOCAL_BLOCKS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeBlocks(parsed) : null;
  } catch {
    return null;
  }
};

// Firestore rejeita `undefined`; o round-trip JSON remove esses campos.
const sanitizeForFirestore = (blocks) => JSON.parse(JSON.stringify(normalizeBlocks(blocks)));

export const saveVideoBlocks = async (blocks) => {
  const clean = sanitizeForFirestore(blocks);

  if (!isFirebaseConfigured) {
    localStorage.setItem(LOCAL_BLOCKS_KEY, JSON.stringify(clean));
    window.dispatchEvent(new Event('nle-local-store-updated'));
    return { mode: 'local' };
  }

  await setDoc(doc(db, 'videos', PAGE_BLOCKS_DOC_ID), {
    isPageBlocksConfig: true,
    title: 'Page Builder — Layout de Vídeos',
    blocks: clean,
    order: -1,
    updatedAt: serverTimestamp(),
  });
  return { mode: 'firestore' };
};

/* ---------------- Uploads com progresso ---------------- */

export const describeStorageError = (err) => {
  const code = err?.code || '';
  if (code === 'storage/unauthorized')
    return 'Sem permissão no Firebase Storage. Confirme se você está logado como administrador e se as regras do Storage permitem escrita.';
  if (code === 'storage/unauthenticated')
    return 'Sessão expirada. Faça login novamente no painel para enviar arquivos.';
  if (code === 'storage/quota-exceeded')
    return 'Cota do Firebase Storage excedida. Libere espaço ou atualize o plano do projeto.';
  if (code === 'storage/retry-limit-exceeded')
    return 'Conexão instável: o upload excedeu o limite de tentativas. Tente novamente.';
  if (code === 'storage/canceled') return 'Upload cancelado.';
  if (code === 'permission-denied')
    return 'Sem permissão para salvar no Firestore. Verifique o login de administrador.';
  return err?.message || 'Erro desconhecido durante o envio.';
};

/**
 * Envia um arquivo com `uploadBytesResumable` reportando o progresso em bytes.
 * Sem fallback silencioso: qualquer falha é rejeitada com mensagem legível.
 */
export const uploadFileWithProgress = (file, prefix, onProgress) =>
  new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }

    if (!isFirebaseConfigured) {
      const reader = new FileReader();
      reader.onload = () => {
        onProgress?.(file.size, file.size);
        resolve({ url: reader.result, path: null });
      };
      reader.onerror = () => reject(new Error('Falha ao ler o arquivo localmente.'));
      reader.readAsDataURL(file);
      return;
    }

    const safeName = (file.name || 'arquivo').replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `videos/${prefix}${Date.now()}_${safeName}`;
    const task = uploadBytesResumable(ref(storage, path), file, {
      contentType: file.type || undefined,
    });

    onProgress?.(0, file.size || 1);
    task.on(
      'state_changed',
      (snap) => onProgress?.(snap.bytesTransferred, snap.totalBytes || file.size || 1),
      (err) => reject(new Error(describeStorageError(err))),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ url, path });
        } catch (err) {
          reject(new Error(describeStorageError(err)));
        }
      }
    );
  });

/** Gera uma capa automática (JPEG) a partir de um frame do vídeo selecionado. */
export const captureVideoFrame = (file, maxWidth = 1080) =>
  new Promise((resolve) => {
    if (!file || !file.type?.startsWith('video/')) {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), 10000);

    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = url;
    video.onloadedmetadata = () => {
      const target = Math.min(1, (video.duration || 2) * 0.1);
      video.currentTime = Number.isFinite(target) ? target : 0;
    };
    video.onseeked = () => {
      try {
        const scale = Math.min(1, maxWidth / (video.videoWidth || maxWidth));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round((video.videoWidth || maxWidth) * scale);
        canvas.height = Math.round((video.videoHeight || maxWidth) * scale);
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            clearTimeout(timer);
            finish(
              blob ? new File([blob], 'capa_automatica.jpg', { type: 'image/jpeg' }) : null
            );
          },
          'image/jpeg',
          0.85
        );
      } catch {
        clearTimeout(timer);
        finish(null);
      }
    };
    video.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
  });
