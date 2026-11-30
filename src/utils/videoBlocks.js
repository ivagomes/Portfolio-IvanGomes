/**
 * BLOCK ENGINE — Page Builder modular (Vídeos & Faixa Contínua de Artes)
 * -----------------------------------------------------------------------
 * O layout da vitrine é um array centralizado de Blocos (linhas):
 *  - VideoHorizontal   → 1 slot  (16:9, largura total)
 *  - VideoVerticalGrid → EXATAMENTE 3 slots (9:16, deck de cartas)
 *  - ImageMarquee      → Até 10 imagens em carrossel infinito (ticker CSS)
 *
 * Persistência: documento `videos/portfolio_blocks` no Firestore.
 */
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { db, isFirebaseConfigured, storage } from '../config/firebase';
import {
  buildYouTubeEmbedUrl,
  extractYouTubeId,
  getYouTubeThumbnailUrl,
  isVerticalVideoItem,
  parseVideoEmbed,
} from './nleStore';

export const PAGE_BLOCKS_DOC_ID = 'portfolio_blocks';
export const BLOCK_TYPES = {
  HORIZONTAL: 'VideoHorizontal',
  VERTICAL_GRID: 'VideoVerticalGrid',
  IMAGE_MARQUEE: 'ImageMarquee',
};
export const VERTICAL_GRID_SLOTS = 3;
export const MAX_MARQUEE_IMAGES = 10;

const LOCAL_BLOCKS_KEY = 'nle_portfolio_blocks_v1';

const uid = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export const slotCountForType = (type) => {
  if (type === BLOCK_TYPES.VERTICAL_GRID) return VERTICAL_GRID_SLOTS;
  if (type === BLOCK_TYPES.IMAGE_MARQUEE) return 0;
  return 1;
};

export const createSlot = (data = {}) => {
  const rawVideo = data.videoId || data.videoUrl || '';
  const ytId = extractYouTubeId(rawVideo);
  return {
    id: uid('slot'),
    title: '',
    description: '',
    category: '',
    videoId: ytId || data.videoId || '',
    videoUrl: ytId || data.videoUrl || '',
    thumbnailUrl: '',
    sourceType: ytId ? 'youtube' : 'link',
    ...data,
    ...(ytId ? { videoId: ytId, videoUrl: ytId } : {}),
  };
};

export const createMarqueeItem = (data = {}) => ({
  id: uid('art'),
  title: '',
  url: '',
  fileName: null,
  ...data,
});

export const createBlock = (type, extra = {}) => {
  if (type === BLOCK_TYPES.IMAGE_MARQUEE) {
    const rawItems = Array.isArray(extra.items)
      ? extra.items
          .map((it) => (typeof it === 'string' ? it.trim() : it?.url?.trim() || ''))
          .filter(Boolean)
      : Array.isArray(extra.images)
      ? extra.images.map((img) => img?.url?.trim() || '').filter(Boolean)
      : [];
    const items = rawItems.slice(0, MAX_MARQUEE_IMAGES);
    const images = items.map((url, idx) =>
      createMarqueeItem({ title: `Arte ${idx + 1}`, url })
    );
    return {
      id: uid('block'),
      type: BLOCK_TYPES.IMAGE_MARQUEE,
      title: extra.title || 'Slide de Imagens',
      speedSeconds: Number(extra.speedSeconds) || 38,
      items,
      images,
      slots: [],
    };
  }
  return {
    id: uid('block'),
    type,
    slots: Array.from({ length: slotCountForType(type) }, () => null),
  };
};

/** Garante a matemática estrita: Horizontal = 1 slot, VerticalGrid = 3 slots, ImageMarquee = até 10 imagens. */
export const normalizeBlocks = (blocks) =>
  (Array.isArray(blocks) ? blocks : [])
    .filter(
      (b) =>
        b &&
        (b.type === BLOCK_TYPES.HORIZONTAL ||
          b.type === BLOCK_TYPES.VERTICAL_GRID ||
          b.type === BLOCK_TYPES.IMAGE_MARQUEE)
    )
    .map((b) => {
      if (b.type === BLOCK_TYPES.IMAGE_MARQUEE) {
        const fromItems = Array.isArray(b.items)
          ? b.items
              .map((it, idx) => {
                const url = typeof it === 'string' ? it.trim() : it?.url?.trim() || '';
                if (!url) return null;
                return {
                  id: (typeof it === 'object' && it?.id) || uid(`art-${idx}`),
                  title: (typeof it === 'object' && it?.title) || `Arte ${idx + 1}`,
                  url,
                  fileName: (typeof it === 'object' && it?.fileName) || null,
                };
              })
              .filter(Boolean)
          : [];

        const fromImages = Array.isArray(b.images)
          ? b.images
              .filter((img) => img && typeof img === 'object' && img.url && String(img.url).trim())
              .map((img, idx) => ({
                id: img.id || uid(`art-${idx}`),
                title: img.title || `Arte ${idx + 1}`,
                url: String(img.url).trim(),
                fileName: img.fileName || null,
              }))
          : [];

        const images = (fromItems.length > 0 ? fromItems : fromImages).slice(
          0,
          MAX_MARQUEE_IMAGES
        );
        const items = images.map((img) => img.url);

        return {
          id: b.id || uid('block'),
          type: BLOCK_TYPES.IMAGE_MARQUEE,
          title: b.title || 'Slide de Imagens',
          speedSeconds: Math.min(60, Math.max(10, Number(b.speedSeconds) || 38)),
          items,
          images,
          slots: [],
        };
      }

      const size = slotCountForType(b.type);
      const slots = Array.from({ length: size }, (_, i) => {
        const s = Array.isArray(b.slots) ? b.slots[i] : null;
        if (!s || typeof s !== 'object') return null;
        const ytId = extractYouTubeId(s.videoId || s.videoUrl || '');
        return {
          ...s,
          id: s.id || uid('slot'),
          ...(ytId ? { videoId: ytId, videoUrl: ytId } : {}),
        };
      });
      return { id: b.id || uid('block'), type: b.type, slots };
    });

export const isPageBlocksDoc = (item) =>
  !!item && (item.id === PAGE_BLOCKS_DOC_ID || item.isPageBlocksConfig === true);

const slotFromLegacyVideo = (v) => {
  const ytId = extractYouTubeId(v.videoId || v.videoUrl || '');
  return createSlot({
    id: `slot-${v.id}`,
    title: v.title || '',
    description: v.description || '',
    category: v.category || '',
    videoId: ytId || '',
    videoUrl: ytId || v.videoUrl || '',
    thumbnailUrl: v.thumbnailUrl || '',
    sourceType: ytId ? 'youtube' : v.sourceType || 'link',
    fileName: v.fileName || null,
  });
};

/** Extrai até 10 imagens das artes cadastradas para popular o ImageMarquee inicial. */
export const extractMarqueeImagesFromDesigns = (designs = []) => {
  const collected = [];
  (designs || []).forEach((d) => {
    if (!d) return;
    const list = Array.isArray(d.images) && d.images.length > 0 ? d.images : [d.imageUrl];
    list.forEach((url, idx) => {
      if (url && collected.length < MAX_MARQUEE_IMAGES) {
        collected.push({
          id: `art-${d.id || idx}-${collected.length}`,
          title: d.title || 'Arte',
          url,
          fileName: null,
        });
      }
    });
  });
  return collected;
};

/**
 * Migração: converte a coleção de vídeos e artes em blocos:
 * 1) VideoVerticalGrid (grupos de 3)
 * 2) ImageMarquee (posicionada ANTES do bloco de Vídeo Horizontal)
 * 3) VideoHorizontal
 */
export const deriveBlocksFromVideos = (videos = [], designs = []) => {
  const list = (videos || []).filter(
    (v) => v && !isPageBlocksDoc(v) && (v.videoUrl || v.videoId)
  );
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

  const marqueeImages = extractMarqueeImagesFromDesigns(designs);
  if (marqueeImages.length > 0) {
    blocks.push({
      id: 'block-legacy-marquee',
      type: BLOCK_TYPES.IMAGE_MARQUEE,
      title: 'Faixa Contínua de Artes',
      speedSeconds: 25,
      images: marqueeImages,
      slots: [],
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

/**
 * Capa Segura do Facade:
 * Prioriza `https://img.youtube.com/vi/[VIDEO_ID]/hqdefault.jpg` para YouTube/Shorts
 * ou a thumbnail enviada no upload direto.
 */
export const getSlotThumbnail = (slot) => {
  if (!slot) return '';
  if (slot.thumbnailUrl && String(slot.thumbnailUrl).trim()) {
    return String(slot.thumbnailUrl).trim();
  }
  const ytId = extractYouTubeId(slot.videoId || slot.videoUrl || '');
  if (ytId) return getYouTubeThumbnailUrl(ytId);
  return '';
};

export const isSlotFilled = (slot) =>
  !!slot && !!(slot.videoId || slot.videoUrl || slot.thumbnailUrl);

export const getEmbedForSlot = (slot) => {
  const raw = slot?.videoId || slot?.videoUrl || '';
  return parseVideoEmbed(raw);
};

export { buildYouTubeEmbedUrl, extractYouTubeId, getYouTubeThumbnailUrl };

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
    title: 'Page Builder — Layout de Blocos',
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
    const folder = prefix.startsWith('marquee_') ? 'designs' : 'videos';
    const path = `${folder}/${prefix}${Date.now()}_${safeName}`;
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
