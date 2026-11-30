/**
 * DESIGN & ARTES — Blocos estritamente segregados na coleção `portfolio_blocks`
 * ----------------------------------------------------------------------------
 * Cada seção possui seu próprio documento e `type` exclusivo no Firestore:
 *  - portfolio_blocks/image_highlight  -> type: 'ImageHighlight'
 *  - portfolio_blocks/image_gallery_3d -> type: 'ImageGallery3D'
 *  - portfolio_blocks/image_marquee    -> type: 'ImageMarquee'
 *
 * Isso garante isolamento total e zero vazamento de imagens entre seções.
 */
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';

export const PORTFOLIO_BLOCKS_COLLECTION = 'portfolio_blocks';

export const DESIGN_BLOCK_TYPES = {
  HIGHLIGHT: 'ImageHighlight',
  GALLERY_3D: 'ImageGallery3D',
  MARQUEE: 'ImageMarquee',
};

export const DESIGN_BLOCK_DOC_IDS = {
  [DESIGN_BLOCK_TYPES.HIGHLIGHT]: 'image_highlight',
  [DESIGN_BLOCK_TYPES.GALLERY_3D]: 'image_gallery_3d',
  [DESIGN_BLOCK_TYPES.MARQUEE]: 'image_marquee',
};

const LOCAL_DESIGN_BLOCKS_KEY = 'nle_portfolio_blocks_design_v1';

export const getLocalDesignBlocks = () => {
  try {
    const raw = localStorage.getItem(LOCAL_DESIGN_BLOCKS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveLocalDesignBlock = (docId, payload) => {
  const current = getLocalDesignBlocks();
  current[docId] = payload;
  localStorage.setItem(LOCAL_DESIGN_BLOCKS_KEY, JSON.stringify(current));
  window.dispatchEvent(new Event('nle-local-store-updated'));
};

const sanitizePayload = (obj) => JSON.parse(JSON.stringify(obj));

/**
 * Salva EXCLUSIVAMENTE o bloco do tipo especificado em `portfolio_blocks/<docId>`,
 * sem jamais alterar os demais tipos.
 */
export const saveDesignBlock = async (blockType, data) => {
  const docId = DESIGN_BLOCK_DOC_IDS[blockType];
  if (!docId) {
    throw new Error(`Tipo de bloco inválido: ${blockType}`);
  }

  let payload;
  if (blockType === DESIGN_BLOCK_TYPES.MARQUEE) {
    const cleanItems = (Array.isArray(data.items) ? data.items : [])
      .map((it) => (typeof it === 'string' ? it.trim() : String(it?.url || '').trim()))
      .filter(Boolean)
      .slice(0, 10);

    payload = {
      id: docId,
      type: DESIGN_BLOCK_TYPES.MARQUEE,
      title: data.title || 'Slide Contínuo de Artes',
      speedSeconds: Math.min(60, Math.max(15, Number(data.speedSeconds) || 38)),
      items: cleanItems,
    };
  } else {
    const cleanItems = (Array.isArray(data.items) ? data.items : [])
      .filter((item) => item && (item.imageUrl || (Array.isArray(item.images) && item.images.length > 0)))
      .map((item, idx) => {
        const imgs = Array.isArray(item.images) && item.images.length > 0
          ? item.images.map((u) => String(u || '').trim()).filter(Boolean)
          : [String(item.imageUrl || '').trim()].filter(Boolean);
        return {
          id: item.id || `${docId}-${Date.now()}-${idx}`,
          title: String(item.title || '').trim() || `Arte ${idx + 1}`,
          category: String(item.category || '').trim() || 'Direção de Arte',
          dimensions: String(item.dimensions || '').trim(),
          imageUrl: imgs[0] || '',
          images: imgs,
        };
      });

    payload = {
      id: docId,
      type: blockType,
      items: cleanItems,
    };
  }

  const clean = sanitizePayload(payload);

  if (!isFirebaseConfigured) {
    saveLocalDesignBlock(docId, { ...clean, updatedAt: new Date().toISOString() });
    return { mode: 'local', payload: clean };
  }

  await setDoc(doc(db, PORTFOLIO_BLOCKS_COLLECTION, docId), {
    ...clean,
    updatedAt: serverTimestamp(),
  });

  return { mode: 'firestore', payload: clean };
};
