import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DragDropContext, Draggable, Droppable } from '@hello-pangea/dnd';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  CircleAlert,
  CircleCheck,
  GripVertical,
  ImagePlus,
  Images,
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
  MAX_MARQUEE_IMAGES,
  PAGE_BLOCKS_DOC_ID,
  VERTICAL_GRID_SLOTS,
  captureVideoFrame,
  createBlock,
  createMarqueeItem,
  createSlot,
  deriveBlocksFromVideos,
  describeStorageError,
  extractYouTubeId,
  getLocalVideoBlocks,
  getSlotThumbnail,
  getYouTubeThumbnailUrl,
  isSlotFilled,
  normalizeBlocks,
  saveVideoBlocks,
  uploadFileWithProgress,
} from '../../utils/videoBlocks';

const BLOCK_META = {
  [BLOCK_TYPES.VERTICAL_GRID]: {
    label: 'Linha Vertical (3 × 9:16)',
    hint: `Exatamente ${VERTICAL_GRID_SLOTS} vídeos 9:16 (deck de cartas)`,
    icon: Smartphone,
    accent: '#31A8FF',
  },
  [BLOCK_TYPES.IMAGE_MARQUEE]: {
    label: 'Faixa Contínua de Artes (ImageMarquee)',
    hint: `Carrossel infinito horizontal (até ${MAX_MARQUEE_IMAGES} imagens)`,
    icon: Images,
    accent: '#9999FF',
  },
  [BLOCK_TYPES.HORIZONTAL]: {
    label: 'Linha Horizontal (16:9)',
    hint: '1 vídeo 16:9 em largura total',
    icon: Monitor,
    accent: '#EA77FF',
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
            className="absolute top-full mt-1 z-30 bg-white border border-[#E4E4EC] rounded-2xl shadow-xl p-2 grid grid-cols-1 sm:grid-cols-3 gap-2 w-[min(94vw,640px)]"
          >
            {[
              BLOCK_TYPES.VERTICAL_GRID,
              BLOCK_TYPES.IMAGE_MARQUEE,
              BLOCK_TYPES.HORIZONTAL,
            ].map((type) => {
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
                  <div className="flex items-center gap-2 font-display text-xs font-black text-[#111115]">
                    <Icon className="w-4 h-4 shrink-0" style={{ color: meta.accent }} />
                    <span className="truncate">{meta.label}</span>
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

/* ---------------- Tile de slot de vídeo ---------------- */
const SlotTile = ({ slot, vertical, onEdit, onClear }) => {
  const filled = isSlotFilled(slot);
  const thumb = filled ? getSlotThumbnail(slot) : '';
  const ytId = filled ? extractYouTubeId(slot.videoId || slot.videoUrl || '') : null;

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
      {ytId && (
        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#111115]/80 text-white text-[10px] font-bold backdrop-blur-md">
          YT • {ytId}
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 to-transparent">
        <div className="font-display text-xs font-bold text-white truncate">
          {slot.title || 'Sem título'}
        </div>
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

/* ---------------- Modal de edição do slot de vídeo (YouTube ID + Upload Duplo) ---------------- */
const SlotEditorModal = ({ context, onClose, onSave }) => {
  const { block, slotIndex, slot } = context;
  const isVertical = block.type === BLOCK_TYPES.VERTICAL_GRID;
  const existing = slot || null;

  const [form, setForm] = useState({
    title: existing?.title || '',
    description: existing?.description || '',
    category: existing?.category || (isVertical ? 'Shorts' : 'Filme'),
    videoUrl:
      existing?.sourceType !== 'upload'
        ? existing?.videoId || existing?.videoUrl || ''
        : '',
  });
  const [sourceMode, setSourceMode] = useState(
    existing?.sourceType === 'upload' ? 'upload' : 'link'
  );
  const [videoFile, setVideoFile] = useState(null);
  const [thumbMode, setThumbMode] = useState('upload');
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbUrlInput, setThumbUrlInput] = useState(existing?.thumbnailUrl || '');
  const [thumbPreview, setThumbPreview] = useState('');
  const [progress, setProgress] = useState(null);
  const [phase, setPhase] = useState('idle');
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

  const detectedYtId =
    sourceMode === 'link' ? extractYouTubeId(form.videoUrl) : null;
  const externalThumbUrl = thumbMode === 'link' ? thumbUrlInput.trim() : '';
  const currentThumb =
    externalThumbUrl ||
    thumbPreview ||
    (detectedYtId ? getYouTubeThumbnailUrl(detectedYtId) : '') ||
    (existing ? getSlotThumbnail(existing) : '');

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
      setError('Cole o link do YouTube (watch?v= ou /shorts/) ou o ID do vídeo.');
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
      const hasExternalThumb = thumbMode === 'link' && thumbUrlInput.trim().length > 0;
      let finalThumbFile = hasExternalThumb ? null : thumbFile;
      const needsAutoThumb =
        !hasExternalThumb && !thumbFile && videoFile && (!existing?.thumbnailUrl || videoFile);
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
      const extractedYtId =
        sourceMode === 'link' ? extractYouTubeId(form.videoUrl.trim()) : null;
      const savedVideoValue =
        sourceMode === 'link'
          ? extractedYtId || form.videoUrl.trim()
          : videoResult?.url || existing?.videoUrl || '';

      const nextSlot = {
        ...base,
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        sourceType:
          sourceMode === 'upload' ? 'upload' : extractedYtId ? 'youtube' : 'link',
        videoId: extractedYtId || '',
        videoUrl: savedVideoValue,
        fileName: videoFile ? videoFile.name : base.fileName || null,
        thumbnailUrl: hasExternalThumb
          ? thumbUrlInput.trim()
          : thumbResult?.url ||
            (extractedYtId ? '' : videoFile ? '' : existing?.thumbnailUrl || ''),
        updatedAt: new Date().toISOString(),
      };

      await onSave(block.id, slotIndex, nextSlot);
      setPhase('done');
      setTimeout(onClose, 450);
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
              {isVertical
                ? `Slot ${slotIndex + 1} de ${VERTICAL_GRID_SLOTS} (9:16)`
                : 'Linha Horizontal (16:9)'}
            </div>
            <div className="text-[11px] text-[#52525B]">
              YouTube / Shorts (extrai VIDEO_ID e capa hqdefault.jpg) ou Upload Direto
            </div>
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
                { id: 'link', label: 'Link YouTube / Shorts', icon: Link2 },
                { id: 'upload', label: 'Upload direto (.mp4)', icon: Upload },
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
              <div className="space-y-2">
                <input
                  type="text"
                  value={form.videoUrl}
                  disabled={busy}
                  onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=... ou https://www.youtube.com/shorts/..."
                  className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#0055FF] focus:bg-white focus:outline-none px-4 py-3 text-sm rounded-xl"
                />
                {detectedYtId && (
                  <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2 text-xs text-emerald-800 font-semibold">
                    <span>
                      VIDEO_ID extraído e pronto para salvar:{' '}
                      <strong className="font-mono">{detectedYtId}</strong>
                    </span>
                    <span className="text-[11px] text-emerald-700">hqdefault.jpg ativa</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CAPA (THUMBNAIL) — Upload de Arquivo ou Link Externo */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-bold text-[#111115]">
                Capa do Vídeo (Thumbnail)
              </label>
              <div className="inline-flex p-0.5 rounded-full bg-[#F3F4F8] border border-[#E4E4EC]">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setThumbMode('upload')}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                    thumbMode === 'upload'
                      ? 'bg-white text-[#111115] shadow-sm'
                      : 'text-[#52525B]'
                  }`}
                >
                  Upload de Arquivo
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setThumbMode('link')}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                    thumbMode === 'link'
                      ? 'bg-white text-[#111115] shadow-sm'
                      : 'text-[#52525B]'
                  }`}
                >
                  Link Externo (URL)
                </button>
              </div>
            </div>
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
              {thumbMode === 'upload' ? (
                <div className="border-2 border-dashed border-[#31A8FF]/50 bg-[#31A8FF]/5 rounded-2xl p-4">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    disabled={busy}
                    onChange={(e) => setThumbFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-[#52525B] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#31A8FF] file:text-white file:font-bold cursor-pointer"
                  />
                  <p className="text-[11px] text-[#52525B] mt-2">
                    Para links do YouTube / Shorts, a capa{' '}
                    <code className="text-[#111115] font-semibold">hqdefault.jpg</code> é gerada
                    automaticamente. Envie uma imagem apenas se quiser sobrepor.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={thumbUrlInput}
                    disabled={busy}
                    onChange={(e) => setThumbUrlInput(e.target.value)}
                    placeholder="https://i.postimg.cc/.../capa.jpg"
                    className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm rounded-xl"
                  />
                  <p className="text-[11px] text-[#52525B]">
                    Cole a URL direta da imagem (Postimages, Imgur, etc.). O upload no Storage será
                    ignorado.
                  </p>
                </div>
              )}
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
                <ProgressBar
                  label="Total"
                  accent="#0055FF"
                  loaded={totalLoaded}
                  total={totalBytes}
                />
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

/* ---------------- Modal de upload/edição do bloco ImageMarquee (até 10 imagens — Upload ou Link Externo) ---------------- */
const MarqueeEditorModal = ({ block, onClose, onSaveBlock }) => {
  const [images, setImages] = useState(() =>
    Array.isArray(block.images) ? block.images.slice(0, MAX_MARQUEE_IMAGES) : []
  );
  const [speedSeconds, setSpeedSeconds] = useState(Number(block.speedSeconds) || 25);
  const [inputMode, setInputMode] = useState('upload'); // upload | link
  const [externalUrlInput, setExternalUrlInput] = useState('');
  const [pendingFiles, setPendingFiles] = useState([]);
  const [pendingPreviews, setPendingPreviews] = useState([]);
  const [progress, setProgress] = useState(null); // { loaded, total }
  const [phase, setPhase] = useState('idle'); // idle | uploading | saving | done
  const [error, setError] = useState('');
  const busy = phase !== 'idle' && phase !== 'done';

  useEffect(() => {
    if (!pendingFiles.length) {
      setPendingPreviews([]);
      return undefined;
    }
    const urls = pendingFiles.map((f) => URL.createObjectURL(f));
    setPendingPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [pendingFiles]);

  const remainingSlots = Math.max(0, MAX_MARQUEE_IMAGES - images.length);

  const handleAddExternalUrl = () => {
    setError('');
    const urls = externalUrlInput
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length === 0) {
      setError('Cole pelo menos uma URL direta de imagem.');
      return;
    }
    if (urls.length > remainingSlots) {
      setError(
        `Limite de ${MAX_MARQUEE_IMAGES} imagens. Adicionando apenas as ${remainingSlots} primeira(s).`
      );
    }
    const toAdd = urls.slice(0, remainingSlots).map((url, idx) =>
      createMarqueeItem({
        title: `Arte ${images.length + idx + 1}`,
        url,
        fileName: null,
      })
    );
    setImages((prev) => [...prev, ...toAdd].slice(0, MAX_MARQUEE_IMAGES));
    setExternalUrlInput('');
  };

  const handleSelectFiles = (e) => {
    setError('');
    const selected = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (selected.length > remainingSlots) {
      setError(
        `O bloco ImageMarquee suporta no máximo ${MAX_MARQUEE_IMAGES} imagens. Restam ${remainingSlots} vaga(s).`
      );
      setPendingFiles(selected.slice(0, remainingSlots));
      return;
    }
    setPendingFiles(selected);
  };

  const handleRemoveExisting = (imgId) => {
    setImages((prev) => prev.filter((img) => img.id !== imgId));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Se houver URL digitada no campo de Link Externo e o usuário clicar direto em Salvar, inclui sem precisar clicar no botão "+"
    const inlineUrls =
      inputMode === 'link' && externalUrlInput.trim()
        ? externalUrlInput
            .split(/[\n,]+/)
            .map((u) => u.trim())
            .filter(Boolean)
            .slice(0, remainingSlots)
            .map((url, idx) =>
              createMarqueeItem({
                title: `Arte ${images.length + idx + 1}`,
                url,
                fileName: null,
              })
            )
        : [];

    const combinedBaseImages = [...images, ...inlineUrls].slice(0, MAX_MARQUEE_IMAGES);
    const filesToUpload = inputMode === 'upload' ? pendingFiles : [];

    if (combinedBaseImages.length === 0 && filesToUpload.length === 0) {
      setError('Adicione pelo menos 1 imagem (máximo 10) para a Faixa Contínua de Artes.');
      return;
    }
    if (combinedBaseImages.length + filesToUpload.length > MAX_MARQUEE_IMAGES) {
      setError(`Limite máximo de ${MAX_MARQUEE_IMAGES} imagens excedido.`);
      return;
    }

    try {
      let uploadedItems = [];
      if (filesToUpload.length > 0) {
        setPhase('uploading');
        const totalBytes = filesToUpload.reduce((acc, f) => acc + (f.size || 1), 0);
        const perFileLoaded = new Array(filesToUpload.length).fill(0);
        setProgress({ loaded: 0, total: totalBytes });

        uploadedItems = await Promise.all(
          filesToUpload.map(async (file, idx) => {
            const res = await uploadFileWithProgress(
              file,
              `marquee_${idx}_`,
              (loaded) => {
                perFileLoaded[idx] = loaded;
                const sumLoaded = perFileLoaded.reduce((a, b) => a + b, 0);
                setProgress({ loaded: sumLoaded, total: totalBytes });
              }
            );
            return createMarqueeItem({
              title: file.name.replace(/\.[^/.]+$/, ''),
              url: res.url,
              fileName: file.name,
            });
          })
        );
      }

      setPhase('saving');
      const nextImages = [...combinedBaseImages, ...uploadedItems].slice(0, MAX_MARQUEE_IMAGES);
      await onSaveBlock(block.id, {
        ...block,
        images: nextImages,
        speedSeconds: Math.min(45, Math.max(15, Number(speedSeconds) || 25)),
      });
      setPhase('done');
      setTimeout(onClose, 450);
    } catch (err) {
      setPhase('idle');
      setError(describeStorageError(err));
    }
  };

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
              Faixa Contínua de Artes (ImageMarquee)
            </div>
            <div className="text-[11px] text-[#52525B]">
              Upload direto via Firebase Storage de até {MAX_MARQUEE_IMAGES} imagens • Carrossel infinito CSS
            </div>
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
          {/* IMAGENS ATUAIS */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#111115]">
                Artes na Faixa ({images.length}/{MAX_MARQUEE_IMAGES})
              </label>
              <span className="text-[11px] text-[#52525B]">
                {remainingSlots > 0
                  ? `Você pode enviar mais ${remainingSlots} imagem(ns)`
                  : 'Limite de 10 imagens atingido'}
              </span>
            </div>

            {images.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                {images.map((img, idx) => (
                  <div
                    key={img.id || idx}
                    className="group relative aspect-[4/5] rounded-2xl overflow-hidden border border-[#E4E4EC] bg-[#F3F4F8]"
                  >
                    <img
                      src={img.url}
                      alt={img.title || `Arte ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveExisting(img.id)}
                      title="Remover arte"
                      className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-[#111115]/80 text-white hover:bg-rose-600 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#E4E4EC] bg-[#FAFAFC] py-6 text-center text-xs text-[#52525B]">
                Nenhuma arte cadastrada nesta faixa ainda. Selecione até 10 imagens abaixo.
              </div>
            )}
          </div>

          {/* ADICIONAR NOVAS IMAGENS — Upload de Arquivo ou Link Externo (URL) */}
          {remainingSlots > 0 && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-[#F3F4F8] border border-[#E4E4EC]">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setInputMode('upload')}
                  className={`py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    inputMode === 'upload'
                      ? 'bg-white text-[#111115] shadow-sm'
                      : 'text-[#52525B]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" /> Upload de Arquivo
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setInputMode('link')}
                  className={`py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    inputMode === 'link'
                      ? 'bg-white text-[#111115] shadow-sm'
                      : 'text-[#52525B]'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" /> Link Externo (URL)
                </button>
              </div>

              {inputMode === 'upload' ? (
                <div className="border-2 border-dashed border-[#9999FF]/60 bg-[#9999FF]/10 rounded-2xl p-5 space-y-3">
                  <label className="block text-xs font-bold text-[#4848d6]">
                    Selecionar Novas Artes (até {remainingSlots} imagem(ns))
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    multiple
                    disabled={busy}
                    onChange={handleSelectFiles}
                    className="w-full text-xs text-[#52525B] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#9999FF] file:text-[#111115] file:font-bold cursor-pointer"
                  />
                  {pendingPreviews.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <div className="text-[11px] font-bold text-[#111115]">
                        Prontas para upload ({pendingPreviews.length} selecionada(s)):
                      </div>
                      <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
                        {pendingPreviews.map((src, idx) => (
                          <img
                            key={idx}
                            src={src}
                            alt={`Nova arte ${idx + 1}`}
                            className="aspect-[4/5] w-full object-cover rounded-xl border border-[#9999FF]"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="border border-[#9999FF]/50 bg-[#FAFAFC] rounded-2xl p-4 space-y-3">
                  <label className="block text-xs font-bold text-[#111115]">
                    Colar Link(s) Externo(s) das Imagens (Postimages, Imgur, etc.)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={externalUrlInput}
                      disabled={busy}
                      onChange={(e) => setExternalUrlInput(e.target.value)}
                      placeholder="https://i.postimg.cc/.../arte.jpg (separe vários com vírgula)"
                      className="flex-1 bg-white border border-[#E4E4EC] focus:border-[#0055FF] focus:outline-none px-4 py-2.5 text-sm rounded-xl"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleAddExternalUrl}
                      className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#0055FF] text-white text-xs font-bold transition-colors shrink-0"
                    >
                      + Adicionar
                    </button>
                  </div>
                  <p className="text-[11px] text-[#52525B]">
                    Salva a URL diretamente no Firestore sem usar o Firebase Storage.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* VELOCIDADE DO TICKER */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E4E4EC] bg-[#FAFAFC] px-4 py-3">
            <div>
              <div className="text-xs font-bold text-[#111115]">
                Velocidade do Loop Contínuo (segundos)
              </div>
              <div className="text-[11px] text-[#52525B]">
                Tempo para completar 1 ciclo horizontal (`translateX(0)` → `translateX(-50%)`)
              </div>
            </div>
            <input
              type="number"
              min={15}
              max={45}
              disabled={busy}
              value={speedSeconds}
              onChange={(e) => setSpeedSeconds(e.target.value)}
              className="w-20 bg-white border border-[#E4E4EC] rounded-xl px-3 py-2 text-sm font-bold text-center"
            />
          </div>

          {/* BARRA DE PROGRESSO VISUAL */}
          {progress && phase !== 'idle' && (
            <div className="rounded-2xl border border-[#E4E4EC] bg-[#FAFAFC] p-4">
              <ProgressBar
                label={`Enviando ${pendingFiles.length} imagem(ns)`}
                accent="#9999FF"
                loaded={progress.loaded}
                total={progress.total}
              />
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
                {phase === 'uploading'
                  ? `Enviando imagens... ${
                      progress?.total ? Math.round((progress.loaded / progress.total) * 100) : 0
                    }%`
                  : phase === 'saving'
                  ? 'Salvando no Firestore...'
                  : phase === 'done'
                  ? 'Faixa Salva!'
                  : 'Salvar Faixa ImageMarquee'}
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
export const VideoBlockBuilder = ({
  legacyVideos = [],
  legacyDesigns = [],
  appendLog = () => {},
}) => {
  const [blocks, setBlocks] = useState([]);
  const [source, setSource] = useState('loading'); // loading | remote | imported
  const [saveState, setSaveState] = useState({ status: 'idle', message: '' });
  const [editorContext, setEditorContext] = useState(null);
  const [marqueeEditorBlock, setMarqueeEditorBlock] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;

  // Assina o documento de layout (`videos/portfolio_blocks`) ou o fallback local.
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

  // Sem layout salvo ainda: importa automaticamente os vídeos e a faixa de artes.
  const importedBlocks = useMemo(
    () => deriveBlocksFromVideos(legacyVideos, legacyDesigns),
    [legacyVideos, legacyDesigns]
  );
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
      setSaveState({ status: 'saved', message: 'Layout salvo em portfolio_blocks.' });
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
    const newBlock = createBlock(type);
    const next = [...blocksRef.current];
    next.splice(index, 0, newBlock);
    safePersist(next, `Novo bloco ${BLOCK_META[type].label} inserido na posição ${index + 1}.`);
    if (type === BLOCK_TYPES.IMAGE_MARQUEE) {
      setMarqueeEditorBlock(newBlock);
    }
  };

  // Insere um bloco ImageMarquee imediatamente ANTES do primeiro bloco VideoHorizontal
  const handleQuickAddMarquee = () => {
    const current = [...blocksRef.current];
    const existingMarquee = current.find((b) => b.type === BLOCK_TYPES.IMAGE_MARQUEE);
    if (existingMarquee) {
      setMarqueeEditorBlock(existingMarquee);
      return;
    }
    const newBlock = createBlock(BLOCK_TYPES.IMAGE_MARQUEE);
    const firstHorizIdx = current.findIndex((b) => b.type === BLOCK_TYPES.HORIZONTAL);
    const insertIdx = firstHorizIdx === -1 ? current.length : firstHorizIdx;
    current.splice(insertIdx, 0, newBlock);
    safePersist(current, 'Bloco ImageMarquee criado antes do Vídeo Horizontal.');
    setMarqueeEditorBlock(newBlock);
  };

  const handleDeleteBlock = (blockId) => {
    const block = blocksRef.current.find((b) => b.id === blockId);
    const count =
      block?.type === BLOCK_TYPES.IMAGE_MARQUEE
        ? (block.images || []).length
        : block
        ? block.slots.filter(isSlotFilled).length
        : 0;
    if (count > 0 && !window.confirm(`Remover este bloco e seus ${count} item(ns) da vitrine?`))
      return;
    safePersist(
      blocksRef.current.filter((b) => b.id !== blockId),
      'Bloco removido do layout.'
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
      `Vídeo "${slot.title}" salvo em portfolio_blocks.`
    );

  const handleSaveMarqueeBlock = (blockId, updatedBlock) =>
    persist(
      blocksRef.current.map((b) => (b.id === blockId ? updatedBlock : b)),
      `Faixa ImageMarquee atualizada (${updatedBlock.images?.length || 0} imagens).`
    );

  const handleDragEnd = (result) => {
    setIsDragging(false);
    const { source: from, destination } = result;
    if (!destination || destination.index === from.index) return;
    const next = [...blocksRef.current];
    const [moved] = next.splice(from.index, 1);
    next.splice(destination.index, 0, moved);
    safePersist(next, `Bloco movido para a posição ${destination.index + 1}.`);
  };

  const totalVideos = blocks.reduce(
    (acc, b) =>
      acc + (b.type === BLOCK_TYPES.IMAGE_MARQUEE ? 0 : b.slots.filter(isSlotFilled).length),
    0
  );

  return (
    <div className="space-y-6">
      {/* CABEÇALHO DO BUILDER */}
      <div className="bg-white border border-[#E4E4EC] rounded-3xl shadow-studio px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-black text-[#111115]">
            Page Builder — Blocos da Vitrine
          </h2>
          <p className="text-xs text-[#52525B] mt-0.5">
            Arraste os blocos para reordenar. Passe o mouse entre duas linhas e clique em{' '}
            <strong className="text-[#0055FF]">+</strong> para inserir Vídeos ou Faixa Contínua de
            Artes (`ImageMarquee`).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={handleQuickAddMarquee}
            className="px-3.5 py-2 rounded-full bg-[#9999FF]/20 hover:bg-[#9999FF] text-[#4848d6] hover:text-[#111115] transition-colors flex items-center gap-1.5"
          >
            <Images className="w-3.5 h-3.5" />
            <span>+ Faixa de Artes (ImageMarquee)</span>
          </button>
          <span className="px-3 py-1.5 rounded-full bg-[#F3F4F8] text-[#111115]">
            {blocks.length} bloco(s) • {totalVideos} vídeo(s)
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
          <button
            type="button"
            onClick={() => setSaveState({ status: 'idle', message: '' })}
            className="underline"
          >
            Fechar
          </button>
        </div>
      )}

      {source === 'imported' && blocks.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-amber-50 p-4 text-xs text-amber-900">
          <span>
            Layout montado automaticamente com a Faixa Contínua de Artes antes do Vídeo Horizontal.
            Clique em Publicar layout para gravar em <code>portfolio_blocks</code>.
          </span>
          <button
            type="button"
            onClick={() => safePersist(blocks, 'Layout publicado em portfolio_blocks.')}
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
                    const meta = BLOCK_META[block.type] || BLOCK_META[BLOCK_TYPES.HORIZONTAL];
                    const Icon = meta.icon;
                    const isVertical = block.type === BLOCK_TYPES.VERTICAL_GRID;
                    const isMarquee = block.type === BLOCK_TYPES.IMAGE_MARQUEE;
                    const filled = isMarquee
                      ? (block.images || []).length
                      : block.slots.filter(isSlotFilled).length;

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
                                    title="Arrastar bloco"
                                    className="p-1.5 rounded-lg text-[#52525B] hover:text-[#111115] hover:bg-[#F3F4F8] cursor-grab active:cursor-grabbing"
                                  >
                                    <GripVertical className="w-4 h-4" />
                                  </span>
                                  <span
                                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                                    style={{
                                      backgroundColor: `${meta.accent}22`,
                                      color: meta.accent,
                                    }}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="font-display text-sm font-black text-[#111115]">
                                      {index + 1}. {meta.label}
                                    </div>
                                    <div className="text-[11px] text-[#52525B] truncate">
                                      {isMarquee
                                        ? `${filled}/${MAX_MARQUEE_IMAGES} imagens • Loop contínuo (${
                                            block.speedSeconds || 25
                                          }s)`
                                        : isVertical
                                        ? `${filled}/${VERTICAL_GRID_SLOTS} slots preenchidos`
                                        : filled
                                        ? '16:9 • largura total'
                                        : 'Slot vazio'}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {isMarquee && (
                                    <button
                                      type="button"
                                      onClick={() => setMarqueeEditorBlock(block)}
                                      className="px-3 py-1.5 rounded-xl border border-[#9999FF] bg-[#9999FF]/15 hover:bg-[#9999FF] text-[#4848d6] hover:text-[#111115] text-xs font-bold flex items-center gap-1.5 transition-colors"
                                    >
                                      <Upload className="w-3.5 h-3.5" />
                                      <span>Gerenciar Imagens ({filled}/10)</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteBlock(block.id)}
                                    title="Remover linha"
                                    className="rounded-xl border border-[#E4E4EC] hover:border-rose-500 text-[#52525B] hover:text-rose-600 p-2 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {isMarquee ? (
                                <div className="p-4">
                                  {Array.isArray(block.images) && block.images.length > 0 ? (
                                    <div className="flex items-center gap-3 overflow-x-auto pb-2">
                                      {block.images.map((img, i) => (
                                        <div
                                          key={img.id || i}
                                          onClick={() => setMarqueeEditorBlock(block)}
                                          className="shrink-0 w-28 aspect-[4/5] rounded-2xl overflow-hidden border border-[#E4E4EC] bg-[#F3F4F8] cursor-pointer hover:border-[#9999FF] transition-colors"
                                        >
                                          <img
                                            src={img.url}
                                            alt={img.title || `Arte ${i + 1}`}
                                            className="w-full h-full object-cover"
                                          />
                                        </div>
                                      ))}
                                      {block.images.length < MAX_MARQUEE_IMAGES && (
                                        <button
                                          type="button"
                                          onClick={() => setMarqueeEditorBlock(block)}
                                          className="shrink-0 w-28 aspect-[4/5] rounded-2xl border-2 border-dashed border-[#9999FF]/60 hover:border-[#0055FF] bg-[#9999FF]/5 text-[#4848d6] flex flex-col items-center justify-center gap-1.5 text-xs font-bold"
                                        >
                                          <Plus className="w-4 h-4" />
                                          <span>+ Imagens</span>
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setMarqueeEditorBlock(block)}
                                      className="w-full py-8 rounded-2xl border-2 border-dashed border-[#9999FF]/60 hover:border-[#0055FF] bg-[#9999FF]/5 text-[#4848d6] flex flex-col items-center justify-center gap-2 text-xs font-bold transition-colors"
                                    >
                                      <Upload className="w-5 h-5" />
                                      <span>
                                        Enviar até {MAX_MARQUEE_IMAGES} imagens para a Faixa Contínua
                                        (ImageMarquee)
                                      </span>
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div
                                  className={`p-4 ${
                                    isVertical
                                      ? 'grid grid-cols-3 gap-3 sm:gap-4'
                                      : 'max-w-xl mx-auto'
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
                              )}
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
        {marqueeEditorBlock && (
          <MarqueeEditorModal
            key={marqueeEditorBlock.id}
            block={marqueeEditorBlock}
            onClose={() => setMarqueeEditorBlock(null)}
            onSaveBlock={handleSaveMarqueeBlock}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default VideoBlockBuilder;
