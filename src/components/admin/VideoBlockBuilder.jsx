import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DragDropContext, Draggable, Droppable } from '@hello-pangea/dnd';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  CircleAlert,
  CircleCheck,
  GripVertical,
  ImagePlus,
  Link2,
  Loader2,
  Monitor,
  Pencil,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { db, isFirebaseConfigured } from '../../config/firebase';
import {
  BLOCK_TYPES,
  PAGE_BLOCKS_DOC_ID,
  VERTICAL_GRID_SLOTS,
  captureVideoFrame,
  createBlock,
  createSlot,
  deriveBlocksFromVideos,
  describeStorageError,
  getLocalVideoBlocks,
  getSlotThumbnail,
  isSlotFilled,
  normalizeBlocks,
  saveVideoBlocks,
  uploadFileWithProgress,
} from '../../utils/videoBlocks';

const BLOCK_META = {
  [BLOCK_TYPES.HORIZONTAL]: {
    label: 'Linha Horizontal',
    hint: '1 vídeo 16:9 em largura total',
    icon: Monitor,
    accent: '#EA77FF',
  },
  [BLOCK_TYPES.VERTICAL_GRID]: {
    label: 'Linha Vertical',
    hint: `Exatamente ${VERTICAL_GRID_SLOTS} vídeos 9:16 (deck de cartas)`,
    icon: Smartphone,
    accent: '#31A8FF',
  },
};

const formatBytes = (bytes = 0) => {
  if (!bytes) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(bytes > 10 * 1024 * 1024 ? 0 : 1)} MB`;
};

/* ---------------- Barra de progresso ---------------- */
const ProgressBar = ({ label, loaded, total, accent = '#0055FF' }) => {
  const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-bold text-[#111115]">
        <span>{label}</span>
        <span className="tabular-nums text-[#52525B]">
          {formatBytes(loaded)} / {formatBytes(total)} • {pct}%
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-[#E4E4EC] overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: accent }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ ease: 'easeOut', duration: 0.25 }}
        />
      </div>
    </div>
  );
};

/* ---------------- Divisor de inserção contextual ---------------- */
const InsertDivider = ({ onInsert, hidden, alwaysVisible = false }) => {
  const [open, setOpen] = useState(false);

  if (hidden) return <div className="h-4" />;

  return (
    <div
      className="group relative h-8 flex items-center justify-center"
      onMouseLeave={() => setOpen(false)}
    >
      <div
        className={`absolute inset-x-2 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-gradient-to-r from-[#31A8FF] via-[#EA77FF] to-[#9999FF] transition-opacity ${
          open || alwaysVisible ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Adicionar linha aqui"
        className={`relative z-10 w-8 h-8 rounded-full bg-white border-2 border-[#0055FF] text-[#0055FF] shadow-md flex items-center justify-center transition-all hover:bg-[#0055FF] hover:text-white ${
          open || alwaysVisible
            ? 'opacity-100 scale-100'
            : 'opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100'
        }`}
      >
        <Plus className="w-4 h-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            className="absolute top-full mt-1 z-30 bg-white border border-[#E4E4EC] rounded-2xl shadow-xl p-2 grid grid-cols-1 sm:grid-cols-2 gap-2 w-[min(92vw,460px)]"
          >
            {[BLOCK_TYPES.HORIZONTAL, BLOCK_TYPES.VERTICAL_GRID].map((type) => {
              const meta = BLOCK_META[type];
              const Icon = meta.icon;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onInsert(type);
                  }}
                  className="text-left p-3 rounded-xl border border-[#E4E4EC] hover:border-[#0055FF] hover:bg-[#0055FF]/5 transition-colors"
                >
                  <div className="flex items-center gap-2 font-display text-sm font-black text-[#111115]">
                    <Icon className="w-4 h-4" style={{ color: meta.accent }} />
                    {meta.label}
                  </div>
                  <div className="text-[11px] text-[#52525B] mt-0.5">{meta.hint}</div>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ---------------- Tile de slot ---------------- */
const SlotTile = ({ slot, vertical, onEdit, onClear }) => {
  const filled = isSlotFilled(slot);
  const thumb = filled ? getSlotThumbnail(slot) : '';

  if (!filled) {
    return (
      <button
        type="button"
        onClick={onEdit}
        className={`w-full ${
          vertical ? 'aspect-[9/16]' : 'aspect-video'
        } rounded-2xl border-2 border-dashed border-[#D4D4DE] hover:border-[#0055FF] hover:bg-[#0055FF]/5 text-[#52525B] hover:text-[#0055FF] flex flex-col items-center justify-center gap-2 transition-colors mx-auto`}
      >
        <Plus className="w-5 h-5" />
        <span className="text-xs font-bold">Adicionar vídeo</span>
      </button>
    );
  }

  return (
    <div
      className={`group relative w-full ${
        vertical ? 'aspect-[9/16]' : 'aspect-video'
      } rounded-2xl overflow-hidden border border-[#E4E4EC] bg-[#111115] mx-auto`}
    >
      {thumb ? (
        <img src={thumb} alt={slot.title} className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#1b1b22] to-[#2a1730]" />
      )}
      {!slot.thumbnailUrl && (
        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-amber-400 text-[#111115] text-[10px] font-bold">
          Sem capa
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 to-transparent">
        <div className="font-display text-xs font-bold text-white truncate">{slot.title || 'Sem título'}</div>
      </div>
      <div className="absolute inset-0 bg-[#111115]/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={onEdit}
          className="px-3 py-2 rounded-full bg-white text-[#111115] text-xs font-bold flex items-center gap-1.5 hover:bg-[#0055FF] hover:text-white transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" /> Editar
        </button>
        <button
          type="button"
          onClick={onClear}
          title="Esvaziar slot"
          className="p-2 rounded-full bg-white text-rose-600 hover:bg-rose-600 hover:text-white transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

/* ---------------- Modal de edição do slot (upload duplo) ---------------- */
const SlotEditorModal = ({ context, onClose, onSave }) => {
  const { block, slotIndex, slot } = context;
  const isVertical = block.type === BLOCK_TYPES.VERTICAL_GRID;
  const existing = slot || null;

  const [form, setForm] = useState({
    title: existing?.title || '',
    description: existing?.description || '',
    category: existing?.category || (isVertical ? 'Reels' : 'Filme'),
    videoUrl: existing?.sourceType === 'link' ? existing?.videoUrl || '' : '',
  });
  const [sourceMode, setSourceMode] = useState(existing?.sourceType === 'upload' ? 'upload' : existing ? 'link' : 'upload');
  const [videoFile, setVideoFile] = useState(null);
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState('');
  const [progress, setProgress] = useState(null); // { video:{loaded,total}, thumb:{loaded,total} }
  const [phase, setPhase] = useState('idle'); // idle | capturing | uploading | saving | done
  const [error, setError] = useState('');
  const busy = phase !== 'idle' && phase !== 'done';

  useEffect(() => {
    if (!thumbFile) {
      setThumbPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(thumbFile);
    setThumbPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [thumbFile]);

  const currentThumb = thumbPreview || (existing ? getSlotThumbnail(existing) : '');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.title.trim()) {
      setError('Informe um título para o vídeo.');
      return;
    }
    const keepsExistingUpload = existing?.sourceType === 'upload' && existing?.videoUrl;
    if (sourceMode === 'upload' && !videoFile && !keepsExistingUpload) {
      setError('Selecione um arquivo de vídeo (.mp4 ou .webm) para enviar.');
      return;
    }
    if (sourceMode === 'link' && !form.videoUrl.trim()) {
      setError('Cole o link do vídeo (YouTube, Vimeo ou URL direta .mp4).');
      return;
    }
    if (videoFile && !videoFile.type.startsWith('video/')) {
      setError('O arquivo de vídeo selecionado não é um vídeo válido.');
      return;
    }
    if (thumbFile && !thumbFile.type.startsWith('image/')) {
      setError('A capa precisa ser uma imagem (.jpg, .png ou .webp).');
      return;
    }

    try {
      // Capa automática a partir do frame do vídeo quando nenhuma capa foi enviada.
      let finalThumbFile = thumbFile;
      const needsAutoThumb = !thumbFile && videoFile && (!existing?.thumbnailUrl || videoFile);
      if (needsAutoThumb) {
        setPhase('capturing');
        finalThumbFile = await captureVideoFrame(videoFile);
      }

      setPhase('uploading');
      setProgress({
        video: videoFile && sourceMode === 'upload' ? { loaded: 0, total: videoFile.size } : null,
        thumb: finalThumbFile ? { loaded: 0, total: finalThumbFile.size } : null,
      });

      const [videoResult, thumbResult] = await Promise.all([
        sourceMode === 'upload' && videoFile
          ? uploadFileWithProgress(videoFile, '', (loaded, total) =>
              setProgress((p) => ({ ...p, video: { loaded, total } }))
            )
          : Promise.resolve(null),
        finalThumbFile
          ? uploadFileWithProgress(finalThumbFile, 'thumb_', (loaded, total) =>
              setProgress((p) => ({ ...p, thumb: { loaded, total } }))
            )
          : Promise.resolve(null),
      ]);

      setPhase('saving');
      const base = existing || createSlot();
      const nextSlot = {
        ...base,
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        sourceType: sourceMode,
        videoUrl:
          sourceMode === 'link'
            ? form.videoUrl.trim()
            : videoResult?.url || existing?.videoUrl || '',
        fileName: videoFile ? videoFile.name : base.fileName || null,
        thumbnailUrl: thumbResult?.url || (videoFile ? '' : existing?.thumbnailUrl || ''),
        updatedAt: new Date().toISOString(),
      };

      await onSave(block.id, slotIndex, nextSlot);
      setPhase('done');
      setTimeout(onClose, 500);
    } catch (err) {
      setPhase('idle');
      setError(describeStorageError(err));
    }
  };

  const totalLoaded = (progress?.video?.loaded || 0) + (progress?.thumb?.loaded || 0);
  const totalBytes = (progress?.video?.total || 0) + (progress?.thumb?.total || 0);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] bg-[#111115]/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !busy && onClose()}
    >
      <motion.form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.98 }}
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-[#E4E4EC]"
      >
        <div className="sticky top-0 z-10 bg-[#FAFAFC] border-b border-[#E4E4EC] px-6 py-4 flex items-center justify-between">
          <div>
            <div className="font-display text-sm font-black uppercase tracking-wide text-[#111115]">
              {existing ? 'Editar vídeo' : 'Novo vídeo'} —{' '}
              {isVertical ? `Slot ${slotIndex + 1} de ${VERTICAL_GRID_SLOTS} (9:16)` : 'Linha Horizontal (16:9)'}
            </div>
            <div className="text-[11px] text-[#52525B]">Vídeo + Capa (thumbnail) para carregamento otimizado</div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#E4E4EC] disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#111115] mb-1.5">Título *</label>
              <input
                type="text"
                value={form.title}
                disabled={busy}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-3 text-sm rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#111115] mb-1.5">Descrição</label>
              <textarea
                rows={2}
                value={form.description}
                disabled={busy}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-3 text-sm rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#111115] mb-1.5">Categoria</label>
              <input
                type="text"
                value={form.category}
                disabled={busy}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-3 text-sm rounded-xl"
              />
            </div>
          </div>

          {/* FONTE DO VÍDEO */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-[#111115]">Vídeo *</label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-[#F3F4F8] border border-[#E4E4EC]">
              {[
                { id: 'upload', label: 'Upload direto', icon: Upload },
                { id: 'link', label: 'Link externo', icon: Link2 },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  disabled={busy}
                  onClick={() => setSourceMode(id)}
                  className={`py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    sourceMode === id ? 'bg-white text-[#111115] shadow-sm' : 'text-[#52525B]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {label}
                </button>
              ))}
            </div>

            {sourceMode === 'upload' ? (
              <div className="border-2 border-dashed border-[#EA77FF]/50 bg-[#EA77FF]/5 rounded-2xl p-4">
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  disabled={busy}
                  onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[#52525B] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#EA77FF] file:text-white file:font-bold cursor-pointer"
                />
                <p className="text-[11px] text-[#52525B] mt-2">
                  {videoFile
                    ? `${videoFile.name} • ${formatBytes(videoFile.size)}`
                    : existing?.sourceType === 'upload' && existing?.videoUrl
                    ? `Mantendo o vídeo atual${existing.fileName ? ` (${existing.fileName})` : ''}. Selecione outro arquivo para substituir.`
                    : 'Formatos recomendados: .mp4 (H.264) ou .webm.'}
                </p>
              </div>
            ) : (
              <input
                type="url"
                value={form.videoUrl}
                disabled={busy}
                onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                placeholder="https://youtube.com/... ou https://.../video.mp4"
                className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-3 text-sm rounded-xl"
              />
            )}
          </div>

          {/* CAPA (THUMBNAIL) */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-[#111115]">Capa do Vídeo (Thumbnail)</label>
            <div className="grid grid-cols-[auto,1fr] gap-4 items-center">
              <div
                className={`${
                  isVertical ? 'w-24 aspect-[9/16]' : 'w-40 aspect-video'
                } rounded-xl overflow-hidden border border-[#E4E4EC] bg-[#F3F4F8] flex items-center justify-center`}
              >
                {currentThumb ? (
                  <img src={currentThumb} alt="Capa" className="w-full h-full object-cover" />
                ) : (
                  <ImagePlus className="w-5 h-5 text-[#A1A1AA]" />
                )}
              </div>
              <div className="border-2 border-dashed border-[#31A8FF]/50 bg-[#31A8FF]/5 rounded-2xl p-4">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  disabled={busy}
                  onChange={(e) => setThumbFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[#52525B] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#31A8FF] file:text-white file:font-bold cursor-pointer"
                />
                <p className="text-[11px] text-[#52525B] mt-2">
                  Recomendado {isVertical ? '1080×1920' : '1920×1080'}. Se vazio, uma capa é gerada
                  automaticamente a partir do vídeo enviado (ou do YouTube).
                </p>
              </div>
            </div>
          </div>

          {/* PROGRESSO */}
          {progress && phase !== 'idle' && (
            <div className="rounded-2xl border border-[#E4E4EC] bg-[#FAFAFC] p-4 space-y-3">
              {progress.video && (
                <ProgressBar label="Vídeo" accent="#EA77FF" {...progress.video} />
              )}
              {progress.thumb && (
                <ProgressBar label="Capa" accent="#31A8FF" {...progress.thumb} />
              )}
              {totalBytes > 0 && (
                <ProgressBar label="Total" accent="#0055FF" loaded={totalLoaded} total={totalBytes} />
              )}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-rose-600 p-4 text-xs font-semibold">
              <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-3 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="flex-1 py-3.5 rounded-full border border-[#E4E4EC] text-sm font-bold text-[#52525B] hover:border-[#111115] disabled:opacity-40"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex-[2] py-3.5 rounded-full bg-[#111115] hover:bg-[#0055FF] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              {phase === 'done' ? (
                <CircleCheck className="w-4 h-4" />
              ) : busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>
                {phase === 'capturing'
                  ? 'Gerando capa automática...'
                  : phase === 'uploading'
                  ? `Enviando... ${totalBytes ? Math.round((totalLoaded / totalBytes) * 100) : 0}%`
                  : phase === 'saving'
                  ? 'Salvando no Firestore...'
                  : phase === 'done'
                  ? 'Salvo!'
                  : existing
                  ? 'Salvar alterações'
                  : 'Publicar vídeo'}
              </span>
            </button>
          </div>
        </div>
      </motion.form>
    </motion.div>
  );
};

/* =====================================================================
 * PAGE BUILDER — lista vertical de Blocos com Drag & Drop global
 * ===================================================================== */
export const VideoBlockBuilder = ({ legacyVideos = [], appendLog = () => {} }) => {
  const [blocks, setBlocks] = useState([]);
  const [source, setSource] = useState('loading'); // loading | remote | imported
  const [saveState, setSaveState] = useState({ status: 'idle', message: '' });
  const [editorContext, setEditorContext] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;

  // Assina o documento de layout (Firestore) ou o fallback local.
  useEffect(() => {
    if (!isFirebaseConfigured) {
      const local = getLocalVideoBlocks();
      if (local) {
        setBlocks(local);
        setSource('remote');
      } else {
        setSource('imported');
      }
      return undefined;
    }
    const unsub = onSnapshot(
      doc(db, 'videos', PAGE_BLOCKS_DOC_ID),
      (snap) => {
        if (snap.exists()) {
          setBlocks(normalizeBlocks(snap.data().blocks));
          setSource('remote');
        } else {
          setSource('imported');
        }
      },
      (err) => {
        setSaveState({ status: 'error', message: describeStorageError(err) });
        setSource('imported');
      }
    );
    return () => unsub();
  }, []);

  // Sem layout salvo ainda: importa automaticamente os vídeos já publicados.
  const importedBlocks = useMemo(() => deriveBlocksFromVideos(legacyVideos), [legacyVideos]);
  useEffect(() => {
    if (source === 'imported') setBlocks(importedBlocks);
  }, [source, importedBlocks]);

  const persist = async (nextBlocks, logMessage) => {
    const normalized = normalizeBlocks(nextBlocks);
    const previous = blocksRef.current;
    setBlocks(normalized);
    setSaveState({ status: 'saving', message: 'Salvando layout...' });
    try {
      await saveVideoBlocks(normalized);
      setSource('remote');
      setSaveState({ status: 'saved', message: 'Layout publicado na vitrine.' });
      if (logMessage) appendLog(logMessage);
    } catch (err) {
      setBlocks(previous);
      const message = describeStorageError(err);
      setSaveState({ status: 'error', message: `Falha ao salvar o layout: ${message}` });
      throw new Error(message);
    }
  };

  const safePersist = (nextBlocks, logMessage) => persist(nextBlocks, logMessage).catch(() => {});

  const handleInsert = (index, type) => {
    const next = [...blocksRef.current];
    next.splice(index, 0, createBlock(type));
    safePersist(next, `Nova ${BLOCK_META[type].label} inserida na posição ${index + 1}.`);
  };

  const handleDeleteBlock = (blockId) => {
    const block = blocksRef.current.find((b) => b.id === blockId);
    const filled = block ? block.slots.filter(isSlotFilled).length : 0;
    if (filled > 0 && !window.confirm(`Remover esta linha e seus ${filled} vídeo(s) da vitrine?`)) return;
    safePersist(
      blocksRef.current.filter((b) => b.id !== blockId),
      'Linha removida do layout.'
    );
  };

  const handleClearSlot = (blockId, slotIndex) => {
    if (!window.confirm('Esvaziar este slot? O vídeo deixará de aparecer na vitrine.')) return;
    safePersist(
      blocksRef.current.map((b) =>
        b.id === blockId
          ? { ...b, slots: b.slots.map((s, i) => (i === slotIndex ? null : s)) }
          : b
      ),
      'Slot esvaziado.'
    );
  };

  const handleSaveSlot = (blockId, slotIndex, slot) =>
    persist(
      blocksRef.current.map((b) =>
        b.id === blockId
          ? { ...b, slots: b.slots.map((s, i) => (i === slotIndex ? slot : s)) }
          : b
      ),
      `Vídeo "${slot.title}" salvo no layout.`
    );

  const handleDragEnd = (result) => {
    setIsDragging(false);
    const { source: from, destination } = result;
    if (!destination || destination.index === from.index) return;
    const next = [...blocksRef.current];
    const [moved] = next.splice(from.index, 1);
    next.splice(destination.index, 0, moved);
    safePersist(next, `Linha movida para a posição ${destination.index + 1}.`);
  };

  const totalVideos = blocks.reduce((acc, b) => acc + b.slots.filter(isSlotFilled).length, 0);

  return (
    <div className="space-y-6">
      {/* CABEÇALHO DO BUILDER */}
      <div className="bg-white border border-[#E4E4EC] rounded-3xl shadow-studio px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-black text-[#111115]">Page Builder — Vídeos</h2>
          <p className="text-xs text-[#52525B] mt-0.5">
            Arraste as linhas para reordenar. Passe o mouse entre duas linhas e clique em{' '}
            <strong className="text-[#0055FF]">+</strong> para inserir uma nova.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1 rounded-full bg-[#F3F4F8] text-[#111115]">
            {blocks.length} linha(s) • {totalVideos} vídeo(s)
          </span>
          {saveState.status === 'saving' && (
            <span className="px-3 py-1 rounded-full bg-[#0055FF]/10 text-[#0055FF] flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Salvando
            </span>
          )}
          {saveState.status === 'saved' && (
            <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 flex items-center gap-1.5">
              <CircleCheck className="w-3.5 h-3.5" /> Salvo
            </span>
          )}
        </div>
      </div>

      {saveState.status === 'error' && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-rose-600 p-4 text-xs font-semibold">
          <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="flex-1">{saveState.message}</span>
          <button type="button" onClick={() => setSaveState({ status: 'idle', message: '' })} className="underline">
            Fechar
          </button>
        </div>
      )}

      {source === 'imported' && blocks.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-amber-50 p-4 text-xs text-amber-900">
          <span>
            Layout montado automaticamente a partir dos vídeos já publicados. Revise e confirme para
            ativar o Page Builder na vitrine.
          </span>
          <button
            type="button"
            onClick={() => safePersist(blocks, 'Layout importado e publicado.')}
            className="px-4 py-2 rounded-full bg-[#111115] hover:bg-[#0055FF] text-white font-bold flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Publicar layout
          </button>
        </div>
      )}

      {source === 'loading' ? (
        <div className="py-16 flex items-center justify-center text-xs text-[#52525B] gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando layout...
        </div>
      ) : (
        <div className="bg-white/60 border border-[#E4E4EC] rounded-3xl p-3 sm:p-4">
          <DragDropContext onDragStart={() => setIsDragging(true)} onDragEnd={handleDragEnd}>
            <Droppable droppableId="video-blocks">
              {(dropProvided) => (
                <div ref={dropProvided.innerRef} {...dropProvided.droppableProps}>
                  {blocks.map((block, index) => {
                    const meta = BLOCK_META[block.type];
                    const Icon = meta.icon;
                    const isVertical = block.type === BLOCK_TYPES.VERTICAL_GRID;
                    const filled = block.slots.filter(isSlotFilled).length;

                    return (
                      <Draggable key={block.id} draggableId={block.id} index={index}>
                        {(dragProvided, snapshot) => (
                          <div ref={dragProvided.innerRef} {...dragProvided.draggableProps}>
                            <InsertDivider
                              hidden={isDragging}
                              onInsert={(type) => handleInsert(index, type)}
                            />
                            <div
                              className={`rounded-3xl border bg-white transition-shadow ${
                                snapshot.isDragging
                                  ? 'border-[#0055FF] shadow-2xl'
                                  : 'border-[#E4E4EC] shadow-studio'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#E4E4EC]">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    {...dragProvided.dragHandleProps}
                                    title="Arrastar linha"
                                    className="p-1.5 rounded-lg text-[#52525B] hover:text-[#111115] hover:bg-[#F3F4F8] cursor-grab active:cursor-grabbing"
                                  >
                                    <GripVertical className="w-4 h-4" />
                                  </span>
                                  <span
                                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: `${meta.accent}22`, color: meta.accent }}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="font-display text-sm font-black text-[#111115]">
                                      {index + 1}. {meta.label}
                                    </div>
                                    <div className="text-[11px] text-[#52525B] truncate">
                                      {isVertical
                                        ? `${filled}/${VERTICAL_GRID_SLOTS} slots preenchidos`
                                        : filled
                                        ? '16:9 • largura total'
                                        : 'Slot vazio'}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBlock(block.id)}
                                  title="Remover linha"
                                  className="rounded-xl border border-[#E4E4EC] hover:border-rose-500 text-[#52525B] hover:text-rose-600 p-2 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div
                                className={`p-4 ${
                                  isVertical ? 'grid grid-cols-3 gap-3 sm:gap-4' : 'max-w-xl mx-auto'
                                }`}
                              >
                                {block.slots.map((slot, slotIndex) => (
                                  <SlotTile
                                    key={slot?.id || `${block.id}-empty-${slotIndex}`}
                                    slot={slot}
                                    vertical={isVertical}
                                    onEdit={() => setEditorContext({ block, slotIndex, slot })}
                                    onClear={() => handleClearSlot(block.id, slotIndex)}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    );
                  })}
                  {dropProvided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>

          <InsertDivider
            hidden={isDragging}
            alwaysVisible={blocks.length === 0}
            onInsert={(type) => handleInsert(blocks.length, type)}
          />
          {blocks.length === 0 && (
            <p className="text-center text-xs text-[#52525B] pb-4">
              Nenhuma linha ainda. Clique em + para criar a primeira.
            </p>
          )}
        </div>
      )}

      <AnimatePresence>
        {editorContext && (
          <SlotEditorModal
            key={`${editorContext.block.id}-${editorContext.slotIndex}`}
            context={editorContext}
            onClose={() => setEditorContext(null)}
            onSave={handleSaveSlot}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default VideoBlockBuilder;
