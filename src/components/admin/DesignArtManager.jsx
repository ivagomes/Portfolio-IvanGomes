import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  CircleAlert,
  CircleCheck,
  Image as ImageIcon,
  ImagePlus,
  Images,
  Layers,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { db, isFirebaseConfigured } from '../../config/firebase';
import {
  DESIGN_BLOCK_DOC_IDS,
  DESIGN_BLOCK_TYPES,
  PORTFOLIO_BLOCKS_COLLECTION,
  getLocalDesignBlocks,
  saveDesignBlock,
} from '../../utils/designBlocks';
import {
  MAX_MARQUEE_IMAGES,
  describeStorageError,
  uploadFileWithProgress,
} from '../../utils/videoBlocks';

const SUBTABS = [
  {
    id: DESIGN_BLOCK_TYPES.HIGHLIGHT,
    label: '1. Destaque Singular',
    subtitle: 'Imagem Única Centralizada (ImageHighlight)',
    icon: ImageIcon,
    accent: '#31A8FF',
  },
  {
    id: DESIGN_BLOCK_TYPES.GALLERY_3D,
    label: '2. Galeria em Leque 3D',
    subtitle: 'Cartas Interativas no Scroll (ImageGallery3D)',
    icon: Layers,
    accent: '#EA77FF',
  },
  {
    id: DESIGN_BLOCK_TYPES.MARQUEE,
    label: '3. Efeito de Slide Contínuo',
    subtitle: 'Marquee de 3 Linhas Infinitas (ImageMarquee)',
    icon: Images,
    accent: '#9999FF',
  },
];

const DIRECT_LINK_WARNING =
  "Atenção: Copie o 'Link Direto' da imagem (a URL deve terminar obrigatoriamente em .jpg, .png ou .webp)";

const createUid = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const DesignArtManager = ({ appendLog = () => {} }) => {
  const [activeSubTab, setActiveSubTab] = useState(DESIGN_BLOCK_TYPES.HIGHLIGHT);
  const [blocksByType, setBlocksByType] = useState({
    [DESIGN_BLOCK_TYPES.HIGHLIGHT]: { items: [] },
    [DESIGN_BLOCK_TYPES.GALLERY_3D]: { items: [] },
    [DESIGN_BLOCK_TYPES.MARQUEE]: { items: [], speedSeconds: 38 },
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text }

  // Estado do formulário para ImageHighlight e ImageGallery3D
  const [editingItemId, setEditingItemId] = useState(null);
  const [artSourceMode, setArtSourceMode] = useState('link'); // 'link' | 'upload'
  const [artForm, setArtForm] = useState({
    title: '',
    category: 'Direção de Arte',
    dimensions: '',
    urlsText: '',
  });
  const [artFiles, setArtFiles] = useState([]);

  // Estado exclusivo do array dinâmico do ImageMarquee (blindado das outras abas)
  const [marqueeRows, setMarqueeRows] = useState([{ id: createUid('m'), url: '' }]);
  const [marqueeSpeed, setMarqueeSpeed] = useState(38);
  const [marqueeInputMode, setMarqueeInputMode] = useState('link'); // 'link' | 'upload'
  const [marqueeFiles, setMarqueeFiles] = useState([]);

  // Sincronização em tempo real EXCLUSIVA da coleção `portfolio_blocks`
  useEffect(() => {
    const hydrateFromMap = (docsList) => {
      const next = {
        [DESIGN_BLOCK_TYPES.HIGHLIGHT]: { items: [] },
        [DESIGN_BLOCK_TYPES.GALLERY_3D]: { items: [] },
        [DESIGN_BLOCK_TYPES.MARQUEE]: { items: [], speedSeconds: 38 },
      };
      docsList.forEach((d) => {
        if (d?.type === DESIGN_BLOCK_TYPES.HIGHLIGHT) {
          next[DESIGN_BLOCK_TYPES.HIGHLIGHT] = { items: Array.isArray(d.items) ? d.items : [] };
        } else if (d?.type === DESIGN_BLOCK_TYPES.GALLERY_3D) {
          next[DESIGN_BLOCK_TYPES.GALLERY_3D] = { items: Array.isArray(d.items) ? d.items : [] };
        } else if (d?.type === DESIGN_BLOCK_TYPES.MARQUEE) {
          const urls = (Array.isArray(d.items) ? d.items : [])
            .map((it) => (typeof it === 'string' ? it.trim() : String(it?.url || '').trim()))
            .filter(Boolean);
          next[DESIGN_BLOCK_TYPES.MARQUEE] = {
            items: urls,
            speedSeconds: Number(d.speedSeconds) || 38,
          };
        }
      });
      setBlocksByType(next);

      const mItems = next[DESIGN_BLOCK_TYPES.MARQUEE].items;
      setMarqueeRows(
        mItems.length > 0
          ? mItems.map((url, idx) => ({ id: `m-${idx}-${url.slice(-6)}`, url }))
          : [{ id: createUid('m'), url: '' }]
      );
      setMarqueeSpeed(next[DESIGN_BLOCK_TYPES.MARQUEE].speedSeconds || 38);
      setLoading(false);
    };

    if (!isFirebaseConfigured) {
      const local = getLocalDesignBlocks();
      hydrateFromMap(Object.values(local));
      const onLocal = () => hydrateFromMap(Object.values(getLocalDesignBlocks()));
      window.addEventListener('nle-local-store-updated', onLocal);
      return () => window.removeEventListener('nle-local-store-updated', onLocal);
    }

    const unsub = onSnapshot(
      collection(db, PORTFOLIO_BLOCKS_COLLECTION),
      (snap) => {
        const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        hydrateFromMap(docs);
      },
      (err) => {
        setFeedback({ type: 'error', text: describeStorageError(err) });
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const resetArtForm = () => {
    setEditingItemId(null);
    setArtForm({ title: '', category: 'Direção de Arte', dimensions: '', urlsText: '' });
    setArtFiles([]);
    setUploadPct(0);
  };

  const handleSwitchSubTab = (tabId) => {
    setActiveSubTab(tabId);
    setFeedback(null);
    resetArtForm();
  };

  /* ---------------- SUBMIT: ImageHighlight ou ImageGallery3D ---------------- */
  const handleArtSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!artForm.title.trim()) {
      setFeedback({ type: 'error', text: 'Informe o título da arte ou projeto.' });
      return;
    }

    const currentItems = blocksByType[activeSubTab]?.items || [];
    const existingItem = editingItemId
      ? currentItems.find((it) => it.id === editingItemId)
      : null;

    const externalUrls =
      artSourceMode === 'link'
        ? artForm.urlsText
            .split(/[\n,]+/)
            .map((u) => u.trim())
            .filter(Boolean)
        : [];

    if (!existingItem && externalUrls.length === 0 && artFiles.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Informe pelo menos um Link Externo (URL) ou envie um arquivo de imagem.',
      });
      return;
    }

    setSaving(true);
    setUploadPct(0);

    try {
      let finalUrls = existingItem
        ? existingItem.images || [existingItem.imageUrl]
        : [];

      if (artSourceMode === 'link' && externalUrls.length > 0) {
        finalUrls =
          activeSubTab === DESIGN_BLOCK_TYPES.HIGHLIGHT
            ? [externalUrls[0]]
            : externalUrls;
      } else if (artSourceMode === 'upload' && artFiles.length > 0) {
        const filesToSend =
          activeSubTab === DESIGN_BLOCK_TYPES.HIGHLIGHT ? [artFiles[0]] : artFiles;
        const totalBytes = filesToSend.reduce((acc, f) => acc + (f.size || 1), 0);
        const perFile = new Array(filesToSend.length).fill(0);

        finalUrls = await Promise.all(
          filesToSend.map(async (file, idx) => {
            const res = await uploadFileWithProgress(file, `marquee_art_${idx}_`, (loaded) => {
              perFile[idx] = loaded;
              const sum = perFile.reduce((a, b) => a + b, 0);
              setUploadPct(Math.min(100, Math.round((sum / totalBytes) * 100)));
            });
            return res.url;
          })
        );
      }

      const newEntry = {
        id: existingItem ? existingItem.id : createUid(DESIGN_BLOCK_DOC_IDS[activeSubTab]),
        title: artForm.title.trim(),
        category: artForm.category.trim() || 'Direção de Arte',
        dimensions:
          artForm.dimensions.trim() ||
          (activeSubTab === DESIGN_BLOCK_TYPES.HIGHLIGHT
            ? 'Destaque Singular'
            : `${finalUrls.length} imagem(ns)`),
        imageUrl: finalUrls[0],
        images: finalUrls,
      };

      const nextItems = existingItem
        ? currentItems.map((it) => (it.id === existingItem.id ? newEntry : it))
        : [newEntry, ...currentItems];

      await saveDesignBlock(activeSubTab, { items: nextItems });
      appendLog(
        `${existingItem ? 'Atualizado' : 'Publicado'} "${newEntry.title}" em ${activeSubTab}.`
      );
      setFeedback({
        type: 'success',
        text: `Salvo exclusivamente em ${activeSubTab} (portfolio_blocks/${DESIGN_BLOCK_DOC_IDS[activeSubTab]})!`,
      });
      resetArtForm();
    } catch (err) {
      setFeedback({ type: 'error', text: describeStorageError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleEditArt = (item) => {
    setFeedback(null);
    setEditingItemId(item.id);
    setArtSourceMode('link');
    setArtFiles([]);
    setArtForm({
      title: item.title || '',
      category: item.category || 'Direção de Arte',
      dimensions: item.dimensions || '',
      urlsText:
        Array.isArray(item.images) && item.images.length > 0
          ? item.images.join('\n')
          : item.imageUrl || '',
    });
  };

  const handleDeleteArt = async (itemId) => {
    if (!window.confirm('Remover este item desta seção?')) return;
    setSaving(true);
    setFeedback(null);
    try {
      const currentItems = blocksByType[activeSubTab]?.items || [];
      const nextItems = currentItems.filter((it) => it.id !== itemId);
      await saveDesignBlock(activeSubTab, { items: nextItems });
      if (editingItemId === itemId) resetArtForm();
      appendLog(`Item removido de ${activeSubTab}.`);
      setFeedback({ type: 'success', text: `Item removido de ${activeSubTab}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: describeStorageError(err) });
    } finally {
      setSaving(false);
    }
  };

  /* ---------------- SUBMIT EXCLUSIVO: ImageMarquee ---------------- */
  const handleSaveMarquee = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    setUploadPct(0);

    try {
      const cleanUrls = marqueeRows
        .map((r) => r.url.trim())
        .filter(Boolean)
        .slice(0, MAX_MARQUEE_IMAGES);

      let uploadedUrls = [];
      if (marqueeInputMode === 'upload' && marqueeFiles.length > 0) {
        const remaining = Math.max(0, MAX_MARQUEE_IMAGES - cleanUrls.length);
        const filesToUpload = marqueeFiles.slice(0, remaining);
        const totalBytes = filesToUpload.reduce((acc, f) => acc + (f.size || 1), 0);
        const perFile = new Array(filesToUpload.length).fill(0);

        uploadedUrls = await Promise.all(
          filesToUpload.map(async (file, idx) => {
            const res = await uploadFileWithProgress(file, `marquee_${idx}_`, (loaded) => {
              perFile[idx] = loaded;
              const sum = perFile.reduce((a, b) => a + b, 0);
              setUploadPct(Math.min(100, Math.round((sum / totalBytes) * 100)));
            });
            return res.url;
          })
        );
      }

      const finalItems = [...cleanUrls, ...uploadedUrls].slice(0, MAX_MARQUEE_IMAGES);
      await saveDesignBlock(DESIGN_BLOCK_TYPES.MARQUEE, {
        items: finalItems,
        speedSeconds: Number(marqueeSpeed) || 38,
      });

      setMarqueeFiles([]);
      appendLog(`ImageMarquee atualizado com ${finalItems.length} link(s) exclusivo(s).`);
      setFeedback({
        type: 'success',
        text: `Slide Contínuo (ImageMarquee) salvo com ${finalItems.length} imagem(ns) em portfolio_blocks/image_marquee!`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: describeStorageError(err) });
    } finally {
      setSaving(false);
    }
  };

  const currentTabMeta = SUBTABS.find((t) => t.id === activeSubTab) || SUBTABS[0];
  const currentList = blocksByType[activeSubTab]?.items || [];

  return (
    <div className="space-y-6">
      {/* SUBMENU INTERNO: 3 SEÇÕES ESTRITAMENTE SEGREGADAS */}
      <div className="bg-white border border-[#E4E4EC] rounded-3xl shadow-studio p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-black text-[#111115]">
              Design &amp; Artes — Seções Independentes
            </h2>
            <p className="text-xs text-[#52525B]">
              Cada aba grava em seu próprio bloco isolado dentro de{' '}
              <code className="font-semibold text-[#111115]">portfolio_blocks</code> — sem
              vazamento entre seções.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#31A8FF]/10 text-[#0974c2] text-[11px] font-bold self-start sm:self-auto">
            <Sparkles className="w-3.5 h-3.5" />
            Bloco ativo: {activeSubTab}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {SUBTABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            const count = (blocksByType[tab.id]?.items || []).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchSubTab(tab.id)}
                className={`text-left p-4 rounded-2xl border-2 transition-all flex items-start justify-between gap-3 ${
                  isActive
                    ? 'border-[#111115] bg-[#111115] text-white shadow-lg'
                    : 'border-[#E4E4EC] bg-[#FAFAFC] hover:border-[#31A8FF] text-[#111115]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: isActive ? tab.accent : `${tab.accent}22`,
                      color: isActive ? '#111115' : tab.accent,
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-black truncate">{tab.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 truncate ${
                        isActive ? 'text-white/75' : 'text-[#52525B]'
                      }`}
                    >
                      {tab.subtitle}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-black shrink-0 ${
                    isActive ? 'bg-white/20 text-white' : 'bg-white border border-[#E4E4EC] text-[#111115]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* FEEDBACK */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={`p-4 border rounded-2xl text-xs font-semibold flex items-center justify-between ${
              feedback.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-600'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CircleCheck className="w-4 h-4 shrink-0" />
              ) : (
                <CircleAlert className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="underline font-bold ml-4"
            >
              Fechar
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-[#52525B]">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando blocos de portfolio_blocks...
        </div>
      ) : activeSubTab === DESIGN_BLOCK_TYPES.MARQUEE ? (
        /* ==============================================================
         * SUBABA 3: EFEITO DE SLIDE CONTÍNUO (ImageMarquee EXCLUSIVO)
         * ============================================================== */
        <form
          onSubmit={handleSaveMarquee}
          className="bg-white border border-[#E4E4EC] rounded-3xl shadow-studio overflow-hidden"
        >
          <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#111115]">
                Efeito de Slide Contínuo — Marquee de 3 Linhas (type: ImageMarquee)
              </h3>
              <p className="text-[11px] text-[#52525B] mt-0.5">
                Altera exclusivamente <code>portfolio_blocks/image_marquee.items</code>. Não afeta
                Destaque Singular nem Galeria em Leque 3D.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#9999FF]/20 text-[#4848d6] text-xs font-bold">
              {marqueeRows.filter((r) => r.url.trim()).length}/{MAX_MARQUEE_IMAGES} imagens
            </span>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-[#F3F4F8] border border-[#E4E4EC] max-w-md">
              <button
                type="button"
                disabled={saving}
                onClick={() => setMarqueeInputMode('link')}
                className={`py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  marqueeInputMode === 'link'
                    ? 'bg-white text-[#111115] shadow-sm'
                    : 'text-[#52525B]'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" /> Link Externo (URL)
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => setMarqueeInputMode('upload')}
                className={`py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  marqueeInputMode === 'upload'
                    ? 'bg-white text-[#111115] shadow-sm'
                    : 'text-[#52525B]'
                }`}
              >
                <Upload className="w-3.5 h-3.5" /> Upload de Arquivo
              </button>
            </div>

            {marqueeInputMode === 'link' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#111115]">
                    Links Diretos do Slide Contínuo ({marqueeRows.length}/{MAX_MARQUEE_IMAGES})
                  </label>
                  {marqueeRows.length < MAX_MARQUEE_IMAGES && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setMarqueeRows((prev) => [...prev, { id: createUid('m'), url: '' }])
                      }
                      className="px-3.5 py-1.5 rounded-full bg-[#111115] hover:bg-[#0055FF] text-white text-xs font-bold flex items-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> Adicionar Imagem
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {marqueeRows.map((row, idx) => (
                    <div
                      key={row.id}
                      className="flex items-center gap-3 p-2.5 rounded-2xl border border-[#E4E4EC] bg-[#FAFAFC]"
                    >
                      <div className="w-12 h-14 rounded-xl overflow-hidden border border-[#E4E4EC] bg-white shrink-0 flex items-center justify-center">
                        {row.url.trim() ? (
                          <img
                            src={row.url.trim()}
                            alt={`Marquee ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImagePlus className="w-4 h-4 text-[#A1A1AA]" />
                        )}
                      </div>
                      <input
                        type="text"
                        value={row.url}
                        disabled={saving}
                        onChange={(e) =>
                          setMarqueeRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, url: e.target.value } : r))
                          )
                        }
                        placeholder={`Link Externo (URL) ${idx + 1} — ex: https://i.postimg.cc/.../arte.jpg`}
                        className="flex-1 bg-white border border-[#E4E4EC] focus:border-[#9999FF] focus:outline-none px-4 py-2.5 text-sm rounded-xl"
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          setMarqueeRows((prev) =>
                            prev.length > 1
                              ? prev.filter((r) => r.id !== row.id)
                              : [{ id: createUid('m'), url: '' }]
                          )
                        }
                        title="Remover link"
                        className="p-2.5 rounded-xl border border-[#E4E4EC] bg-white hover:border-rose-500 text-[#52525B] hover:text-rose-600 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-300/60 rounded-xl px-3.5 py-2">
                  {DIRECT_LINK_WARNING}
                </p>
              </div>
            ) : (
              <div className="border-2 border-dashed border-[#9999FF]/60 bg-[#9999FF]/10 rounded-2xl p-5 space-y-3">
                <label className="block text-xs font-bold text-[#4848d6]">
                  Enviar Imagens para o Slide Contínuo (até {MAX_MARQUEE_IMAGES} no total)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={saving}
                  onChange={(e) => setMarqueeFiles(Array.from(e.target.files || []))}
                  className="w-full text-xs text-[#52525B] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#9999FF] file:text-[#111115] file:font-bold cursor-pointer"
                />
                {marqueeFiles.length > 0 && (
                  <div className="text-xs font-semibold text-[#111115]">
                    {marqueeFiles.length} arquivo(s) selecionado(s) para upload.
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E4E4EC] bg-[#FAFAFC] px-4 py-3">
              <div>
                <div className="text-xs font-bold text-[#111115]">
                  Velocidade do Loop Contínuo (segundos)
                </div>
                <div className="text-[11px] text-[#52525B]">
                  Duração de cada ciclo nas 3 linhas infinitas (recomendado 30s a 45s)
                </div>
              </div>
              <input
                type="number"
                min={15}
                max={60}
                disabled={saving}
                value={marqueeSpeed}
                onChange={(e) => setMarqueeSpeed(e.target.value)}
                className="w-20 bg-white border border-[#E4E4EC] rounded-xl px-3 py-2 text-sm font-bold text-center"
              />
            </div>

            {saving && uploadPct > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold">
                  <span>Enviando imagens...</span>
                  <span>{uploadPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#E4E4EC] overflow-hidden">
                  <div
                    className="h-full bg-[#9999FF] transition-all"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-[#111115] hover:bg-[#0055FF] disabled:opacity-50 text-white font-display text-sm font-bold py-4 px-6 rounded-full transition-all flex items-center justify-center gap-2 shadow-lg"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>Salvar Slide Contínuo (ImageMarquee)</span>
            </button>
          </div>
        </form>
      ) : (
        /* ==============================================================
         * SUBABAS 1 E 2: DESTAQUE SINGULAR (ImageHighlight) OU LEQUE 3D (ImageGallery3D)
         * ============================================================== */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
          <form
            onSubmit={handleArtSubmit}
            className="xl:col-span-7 bg-white border border-[#E4E4EC] rounded-3xl shadow-studio overflow-hidden"
          >
            <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#111115]">
                  {editingItemId
                    ? `Editando em ${currentTabMeta.label}`
                    : `Adicionar em ${currentTabMeta.label}`}
                </h3>
                <p className="text-[11px] text-[#52525B] mt-0.5">
                  Grava exclusivamente em <code>portfolio_blocks/{DESIGN_BLOCK_DOC_IDS[activeSubTab]}</code>{' '}
                  (type: {activeSubTab})
                </p>
              </div>
              {editingItemId && (
                <button
                  type="button"
                  onClick={resetArtForm}
                  className="px-3 py-1 rounded-full bg-rose-500/10 text-rose-600 hover:bg-rose-500 hover:text-white text-xs font-bold flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Cancelar
                </button>
              )}
            </div>

            <div className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#111115] mb-1.5">
                  Título da Arte / Projeto *
                </label>
                <input
                  type="text"
                  required
                  value={artForm.title}
                  onChange={(e) => setArtForm({ ...artForm, title: e.target.value })}
                  placeholder="Ex: Identidade Visual Neon Horizon"
                  className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#111115] mb-1.5">Categoria</label>
                  <input
                    type="text"
                    value={artForm.category}
                    onChange={(e) => setArtForm({ ...artForm, category: e.target.value })}
                    placeholder="Direção de Arte / Branding"
                    className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111115] mb-1.5">
                    Subtítulo / Detalhe (Opcional)
                  </label>
                  <input
                    type="text"
                    value={artForm.dimensions}
                    onChange={(e) => setArtForm({ ...artForm, dimensions: e.target.value })}
                    placeholder="Ex: Campanha Visual & Impresso"
                    className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm rounded-xl"
                  />
                </div>
              </div>

              {/* MÍDIA: LINK EXTERNO OU UPLOAD */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#111115]">
                    {activeSubTab === DESIGN_BLOCK_TYPES.HIGHLIGHT
                      ? 'Imagem do Destaque Singular *'
                      : 'Imagem(ns) do Card no Leque 3D *'}
                  </label>
                  <div className="inline-flex p-0.5 rounded-full bg-[#F3F4F8] border border-[#E4E4EC]">
                    <button
                      type="button"
                      onClick={() => setArtSourceMode('link')}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                        artSourceMode === 'link'
                          ? 'bg-white text-[#111115] shadow-sm'
                          : 'text-[#52525B]'
                      }`}
                    >
                      Link Externo (URL)
                    </button>
                    <button
                      type="button"
                      onClick={() => setArtSourceMode('upload')}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                        artSourceMode === 'upload'
                          ? 'bg-white text-[#111115] shadow-sm'
                          : 'text-[#52525B]'
                      }`}
                    >
                      Upload de Arquivo
                    </button>
                  </div>
                </div>

                {artSourceMode === 'link' ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={artForm.urlsText}
                      onChange={(e) => setArtForm({ ...artForm, urlsText: e.target.value })}
                      placeholder={
                        activeSubTab === DESIGN_BLOCK_TYPES.HIGHLIGHT
                          ? 'https://i.postimg.cc/.../destaque.jpg'
                          : 'https://i.postimg.cc/.../arte1.jpg (separe múltiplas URLs com vírgula)'
                      }
                      className="w-full bg-[#FAFAFC] border border-[#E4E4EC] focus:border-[#31A8FF] focus:bg-white focus:outline-none px-4 py-3 text-sm rounded-xl"
                    />
                    <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-300/60 rounded-xl px-3 py-1.5">
                      {DIRECT_LINK_WARNING}
                    </p>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-[#31A8FF]/50 bg-[#31A8FF]/5 rounded-2xl p-5">
                    <input
                      type="file"
                      accept="image/*"
                      multiple={activeSubTab === DESIGN_BLOCK_TYPES.GALLERY_3D}
                      onChange={(e) => setArtFiles(Array.from(e.target.files || []))}
                      className="w-full text-xs text-[#52525B] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#31A8FF] file:text-white file:font-bold cursor-pointer"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full bg-[#111115] hover:bg-[#31A8FF] disabled:opacity-50 text-white font-display text-sm font-bold py-4 px-6 rounded-full transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>
                  {editingItemId
                    ? `Salvar Alterações em ${currentTabMeta.label}`
                    : `Publicar em ${currentTabMeta.label}`}
                </span>
              </button>
            </div>
          </form>

          {/* LISTA EXCLUSIVA DESTA SUBABA */}
          <div className="xl:col-span-5 bg-white border border-[#E4E4EC] rounded-3xl shadow-studio flex flex-col overflow-hidden">
            <div className="border-b border-[#E4E4EC] bg-[#FAFAFC] px-6 py-4 flex items-center justify-between">
              <div>
                <span className="font-display text-xs uppercase tracking-wider font-black text-[#111115] block">
                  Itens em {currentTabMeta.label}
                </span>
                <span className="text-[11px] text-[#52525B]">
                  Bloco exclusivo: {activeSubTab}
                </span>
              </div>
              <span className="text-xs font-bold text-[#31A8FF] bg-[#31A8FF]/10 px-3 py-0.5 rounded-full">
                {currentList.length}
              </span>
            </div>

            <div className="p-3 flex-1 max-h-[520px] overflow-y-auto space-y-2">
              {currentList.length === 0 ? (
                <div className="py-14 text-center text-xs text-[#52525B]">
                  Nenhum item cadastrado em <strong>{currentTabMeta.label}</strong>.
                </div>
              ) : (
                currentList.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                      editingItemId === item.id
                        ? 'border-[#31A8FF] bg-[#31A8FF]/8'
                        : 'border-[#E4E4EC] bg-[#FAFAFC]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-12 h-14 rounded-xl object-cover border border-[#E4E4EC] shrink-0 bg-white"
                      />
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-[#111115] truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[#52525B] truncate">
                          {item.category || 'Direção de Arte'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditArt(item)}
                        title="Editar"
                        className="p-2 rounded-xl border border-[#E4E4EC] bg-white hover:border-[#31A8FF] text-[#52525B] hover:text-[#31A8FF]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteArt(item.id)}
                        title="Remover"
                        className="p-2 rounded-xl border border-[#E4E4EC] bg-white hover:border-rose-500 text-[#52525B] hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DesignArtManager;
