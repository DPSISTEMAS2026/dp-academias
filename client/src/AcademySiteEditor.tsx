import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type { PlanFees } from './types';
import type { AcademySiteManifest, SiteTextFieldDef } from './academies/siteManifests';
import PanelTabs from './PanelTabs';
import InstagramGalleryCard from './components/InstagramGalleryCard';
import { uploadAcademyFile } from './uploadAcademyImage';
import './academies/escueladeboxeolaserena/LaSerenaSiteEditor.css';

export type AcademySiteSlide = {
  id: string;
  tabTitle: string;
  kicker: string;
  titleTop: string;
  titleAccent: string;
  desc: string;
  bg: string;
  igUrl: string;
  igLabel: string;
};

export type AcademySiteConfigState = {
  instagram: string;
  motto: string;
  aboutTitle: string;
  aboutBody: string;
  whatsapp?: string;
  address?: string;
  heroSubtitle?: string;
  founderBio1?: string;
  founderBio2?: string;
  founderQuote?: string;
  photos?: Record<string, string>;
  texts?: Record<string, string>;
  hiddenPlans?: string[];
  hiddenSections?: string[];
  heroSlides: AcademySiteSlide[];
};

export type SiteNewsItem = {
  id?: string | number;
  title: string;
  body: string;
  img: string;
  date: string;
  label: string;
  link: string;
  stats: Array<{ label: string; text: string }>;
};

export type SiteProductItem = {
  id: string;
  name: string;
  description: string;
  price?: string;
  img: string;
};

type EditorTabId =
  | 'visibilidad'
  | 'fotos'
  | 'textos'
  | 'portada'
  | 'noticias'
  | 'galeria'
  | 'tienda';

type Props = {
  manifest: AcademySiteManifest;
  apiUrl: string;
  siteUrl: string;
  siteConfig: AcademySiteConfigState;
  fees?: PlanFees;
  news: SiteNewsItem[];
  heroVideos: string[];
  gallery: Array<{ img: string; size?: string }>;
  products: { enabled: boolean; whatsapp: string; items: SiteProductItem[] };
  authToken?: string | null;
  demoLocked?: boolean;
  onDemoBlocked?: () => void;
  onSaveSiteConfig: (next: AcademySiteConfigState) => Promise<boolean>;
  onSaveNews: (next: SiteNewsItem[]) => Promise<boolean>;
  onSaveHeroVideos: (next: string[]) => Promise<boolean>;
  onSaveGallery: (next: Array<{ img: string; size: 'small' | 'wide' | 'tall' | 'large' }>) => Promise<boolean>;
  onSaveProducts: (next: { enabled: boolean; whatsapp: string; items: SiteProductItem[] }) => Promise<boolean>;
};

function readFieldValue(cfg: AcademySiteConfigState, field: SiteTextFieldDef): string {
  if (field.target === 'root') {
    const raw = (cfg as Record<string, unknown>)[field.key];
    return typeof raw === 'string' && raw.length > 0 ? raw : field.defaultValue;
  }
  const raw = cfg.texts?.[field.key];
  return typeof raw === 'string' && raw.length > 0 ? raw : field.defaultValue;
}

export default function AcademySiteEditor({
  manifest,
  apiUrl,
  siteUrl,
  siteConfig,
  fees,
  news,
  heroVideos,
  gallery,
  products,
  authToken,
  demoLocked,
  onDemoBlocked,
  onSaveSiteConfig,
  onSaveNews,
  onSaveHeroVideos,
  onSaveGallery,
  onSaveProducts,
}: Props) {
  const availableTabs = useMemo(() => {
    const items: Array<{ id: EditorTabId; label: string }> = [];
    if (manifest.sections.length > 0 || (manifest.plans && manifest.plans.length > 0)) {
      items.push({ id: 'visibilidad', label: 'Qué se ve' });
    }
    if (manifest.photoSlots.length > 0) {
      items.push({ id: 'fotos', label: `Fotos (${manifest.photoSlots.length})` });
    }
    if (manifest.textFields.length > 0) {
      items.push({ id: 'textos', label: 'Textos y contacto' });
    }
    if (manifest.modules.slides || manifest.modules.heroVideos) {
      items.push({
        id: 'portada',
        label: manifest.modules.slides
          ? 'Portada'
          : manifest.modules.heroVideos?.label || 'Videos',
      });
    }
    if (manifest.modules.news) {
      items.push({ id: 'noticias', label: manifest.modules.news.label });
    }
    if (manifest.modules.gallery) {
      items.push({ id: 'galeria', label: manifest.modules.gallery.label });
    }
    if (manifest.modules.products) {
      items.push({ id: 'tienda', label: manifest.modules.products.label });
    }
    return items;
  }, [manifest]);

  const [tab, setTab] = useState<EditorTabId>(availableTabs[0]?.id || 'visibilidad');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  // Textos dinámicos
  const buildTextMap = () => {
    const next: Record<string, string> = {};
    for (const f of manifest.textFields) {
      next[f.key] = readFieldValue(siteConfig, f);
    }
    return next;
  };
  const [textValues, setTextValues] = useState<Record<string, string>>(buildTextMap);

  useEffect(() => {
    setTextValues(buildTextMap());
  }, [manifest.slug, siteConfig]);

  useEffect(() => {
    if (!availableTabs.some((t) => t.id === tab) && availableTabs[0]) {
      setTab(availableTabs[0].id);
    }
  }, [availableTabs, tab]);

  // Borradores de módulos opcionales
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [slideDraft, setSlideDraft] = useState({
    tabTitle: '',
    kicker: '',
    titleTop: '',
    titleAccent: '',
    desc: '',
    bg: '',
    igUrl: '',
    igLabel: '',
  });
  const [uploadingSlideImg, setUploadingSlideImg] = useState(false);

  const [videoUrlDraft, setVideoUrlDraft] = useState('');

  const [editingNewsIdx, setEditingNewsIdx] = useState<number | null>(null);
  const [newsDraft, setNewsDraft] = useState({
    title: '',
    body: '',
    img: '',
    link: '',
    label: manifest.modules.news?.defaultTag || 'Novedad',
    date: new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' }),
  });
  const [uploadingNewsImg, setUploadingNewsImg] = useState(false);

  const [uploadingGallery, setUploadingGallery] = useState(false);

  const [prodWhatsapp, setProdWhatsapp] = useState(products.whatsapp || '');
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [prodDraft, setProdDraft] = useState({ name: '', price: '', description: '', img: '' });
  const [uploadingProdImg, setUploadingProdImg] = useState(false);

  useEffect(() => {
    setProdWhatsapp(products.whatsapp || '');
  }, [products.whatsapp]);

  const photos = siteConfig.photos || {};
  const defaultHiddenPlans = manifest.defaultHiddenPlans || [];
  const hiddenPlans = Array.isArray(siteConfig.hiddenPlans)
    ? siteConfig.hiddenPlans
    : defaultHiddenPlans;
  const hiddenSections = Array.isArray(siteConfig.hiddenSections)
    ? siteConfig.hiddenSections
    : [];

  const blockIfDemo = () => {
    if (demoLocked) {
      onDemoBlocked?.();
      return true;
    }
    return false;
  };

  const togglePlan = async (planKey: string) => {
    if (blockIfDemo()) return;
    setSavingKey(`plan:${planKey}`);
    setFeedback(null);
    const isHidden = hiddenPlans.includes(planKey);
    const nextHidden = isHidden
      ? hiddenPlans.filter((p) => p !== planKey)
      : [...hiddenPlans, planKey];
    const ok = await onSaveSiteConfig({ ...siteConfig, hiddenPlans: nextHidden });
    if (ok) {
      setFeedback({
        ok: true,
        msg: isHidden
          ? `«${planKey}» ahora es visible en tu sitio web.`
          : `«${planKey}» quedó oculto en tu sitio web.`,
      });
    }
    setSavingKey(null);
  };

  const toggleSection = async (sectionId: string, label: string) => {
    if (blockIfDemo()) return;
    setSavingKey(`sec:${sectionId}`);
    setFeedback(null);
    const isHidden = hiddenSections.includes(sectionId);
    const nextHidden = isHidden
      ? hiddenSections.filter((s) => s !== sectionId)
      : [...hiddenSections, sectionId];
    const ok = await onSaveSiteConfig({ ...siteConfig, hiddenSections: nextHidden });
    if (ok) {
      setFeedback({
        ok: true,
        msg: isHidden
          ? `Sección «${label}» visible en el sitio web.`
          : `Sección «${label}» oculta en el sitio web.`,
      });
    }
    setSavingKey(null);
  };

  const handlePhotoUpload = async (slotKey: string, file: File) => {
    if (blockIfDemo()) return;
    setUploadingKey(slotKey);
    setFeedback(null);
    try {
      const maxWidth = /hero/i.test(slotKey) ? 2200 : 1600;
      const url = await uploadAcademyFile(apiUrl, file, maxWidth);
      const nextPhotos = { ...photos, [slotKey]: url };
      const ok = await onSaveSiteConfig({ ...siteConfig, photos: nextPhotos });
      if (ok) setFeedback({ ok: true, msg: 'Foto actualizada en tu sitio web.' });
    } catch (err: any) {
      setFeedback({ ok: false, msg: err?.message || 'No se pudo subir la foto.' });
    } finally {
      setUploadingKey(null);
    }
  };

  const handlePhotoReset = async (slotKey: string) => {
    if (blockIfDemo()) return;
    if (!window.confirm('¿Restaurar la foto original de esta sección?')) return;
    setUploadingKey(slotKey);
    setFeedback(null);
    try {
      const nextPhotos = { ...photos };
      delete nextPhotos[slotKey];
      const ok = await onSaveSiteConfig({ ...siteConfig, photos: nextPhotos });
      if (ok) setFeedback({ ok: true, msg: 'Foto restaurada al diseño original.' });
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSaveTexts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (blockIfDemo()) return;
    setSavingKey('texts');
    setFeedback(null);
    const nextConfig: AcademySiteConfigState = {
      ...siteConfig,
      texts: { ...(siteConfig.texts || {}) },
    };
    for (const f of manifest.textFields) {
      const val = (textValues[f.key] ?? '').trim();
      if (f.target === 'root') {
        (nextConfig as Record<string, unknown>)[f.key] = val;
      } else {
        nextConfig.texts![f.key] = val;
      }
    }
    const ok = await onSaveSiteConfig(nextConfig);
    if (ok) setFeedback({ ok: true, msg: 'Textos y contacto guardados en tu sitio web.' });
    setSavingKey(null);
  };

  const handleResetTexts = () => {
    if (!window.confirm('¿Restaurar todos los textos a los valores originales? Luego presiona Guardar.')) return;
    const defaults: Record<string, string> = {};
    for (const f of manifest.textFields) defaults[f.key] = f.defaultValue;
    setTextValues(defaults);
  };

  const photoSections = useMemo(
    () => Array.from(new Set(manifest.photoSlots.map((s) => s.section))),
    [manifest.photoSlots]
  );

  const textGroups = useMemo(
    () => Array.from(new Set(manifest.textFields.map((f) => f.group))),
    [manifest.textFields]
  );

  const resolveFee = (planKey: string, defaultFee: number, feeGroup: 'adults' | 'kids' = 'adults') => {
    const groupObj = fees?.[feeGroup] as Record<string, number> | undefined;
    const raw = Number(groupObj?.[planKey]);
    return Number.isFinite(raw) && raw > 0 ? raw : defaultFee;
  };

  return (
    <section className="dp-card lse-card">
      <div className="dp-head lse-head">
        <div>
          <div className="dp-kicker">Sitio web</div>
          <h2>{manifest.title}</h2>
          <p className="dp-lead">{manifest.lead}</p>
        </div>
        <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="lse-view-link">
          Ver sitio en vivo <ExternalLink size={14} />
        </a>
      </div>

      <PanelTabs
        name={`sitio-${manifest.slug}`}
        value={tab}
        onChange={(id) => {
          setTab(id as EditorTabId);
          setFeedback(null);
        }}
        items={availableTabs}
      />

      <div className="dp-body lse-body">
        {feedback && (
          <div className={`lse-feedback ${feedback.ok ? 'is-ok' : 'is-err'}`}>
            {feedback.ok && <Check size={16} />}
            <span>{feedback.msg}</span>
          </div>
        )}

        {/* 1. QUÉ SE VE (SECCIONES Y PLANES) */}
        {tab === 'visibilidad' && (
          <div className="lse-vis-stack">
            {manifest.plans && manifest.plans.length > 0 && (
              <div className="lse-vis-block">
                <div className="lse-vis-head">
                  <div>
                    <h3>Planes visibles en el sitio web</h3>
                    <p>
                      Los montos se leen en vivo desde <strong>Ajustes → Planes y tarifas</strong>.
                      Aquí decides cuáles aparecen publicados en tu página.
                    </p>
                  </div>
                </div>
                <div className="lse-vis-list">
                  {manifest.plans.map((p) => {
                    const visible = !hiddenPlans.includes(p.key);
                    const feeVal = resolveFee(p.key, p.defaultFee, p.feeGroup);
                    const busy = savingKey === `plan:${p.key}`;
                    return (
                      <div key={p.key} className={`lse-vis-row${visible ? '' : ' is-off'}`}>
                        <div className="lse-vis-info">
                          <div className="lse-vis-title">
                            <strong>{p.label}</strong>
                            {p.tag && <span className="lse-vis-tag">{p.tag}</span>}
                          </div>
                          <span className="lse-vis-price">
                            ${feeVal.toLocaleString('es-CL')} {p.unit || '/ mes'}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          className={`lse-toggle-pill${visible ? ' is-on' : ''}`}
                          onClick={() => togglePlan(p.key)}
                        >
                          {visible ? <Eye size={14} /> : <EyeOff size={14} />}
                          {busy ? 'Guardando…' : visible ? 'Visible' : 'Oculto'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {manifest.sections.length > 0 && (
              <div className="lse-vis-block">
                <div className="lse-vis-head">
                  <div>
                    <h3>Secciones de tu página web</h3>
                    <p>Activa u oculta bloques completos en 1 toque sin perder su contenido.</p>
                  </div>
                </div>
                <div className="lse-vis-list">
                  {manifest.sections.map((sec) => {
                    const visible = !hiddenSections.includes(sec.id);
                    const busy = savingKey === `sec:${sec.id}`;
                    return (
                      <div key={sec.id} className={`lse-vis-row${visible ? '' : ' is-off'}`}>
                        <div className="lse-vis-info">
                          <strong>{sec.label}</strong>
                          {sec.hint && <span className="lse-vis-price">{sec.hint}</span>}
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          className={`lse-toggle-pill${visible ? ' is-on' : ''}`}
                          onClick={() => toggleSection(sec.id, sec.label)}
                        >
                          {visible ? <Eye size={14} /> : <EyeOff size={14} />}
                          {busy ? 'Guardando…' : visible ? 'Visible' : 'Oculta'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. FOTOS DEL SITIO */}
        {tab === 'fotos' && (
          <div className="lse-sections">
            {photoSections.map((sectionName) => (
              <div key={sectionName} className="lse-group">
                <h3 className="lse-group-title">{sectionName}</h3>
                <div className="lse-photo-grid">
                  {manifest.photoSlots
                    .filter((s) => s.section === sectionName)
                    .map((slot) => {
                      const customUrl = photos[slot.key];
                      const currentUrl = customUrl || slot.defaultUrl;
                      const isBusy = uploadingKey === slot.key;
                      return (
                        <article key={slot.key} className="lse-photo-card">
                          <div className={`lse-photo-preview is-${slot.ratio}`}>
                            <img src={currentUrl} alt={slot.label} loading="lazy" />
                            <span className={`lse-photo-badge${customUrl ? ' is-custom' : ''}`}>
                              {customUrl ? 'Personalizada' : 'Original'}
                            </span>
                          </div>
                          <div className="lse-photo-info">
                            <strong>{slot.label}</strong>
                            <p>{slot.hint}</p>
                            <div className="lse-photo-actions">
                              <label className={`lse-btn-primary${isBusy ? ' is-busy' : ''}`}>
                                <Camera size={14} />
                                {isBusy ? 'Subiendo…' : 'Cambiar foto'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={isBusy}
                                  style={{ display: 'none' }}
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    e.target.value = '';
                                    if (f) void handlePhotoUpload(slot.key, f);
                                  }}
                                />
                              </label>
                              {customUrl && (
                                <button
                                  type="button"
                                  className="lse-btn-ghost"
                                  disabled={isBusy}
                                  onClick={() => void handlePhotoReset(slot.key)}
                                >
                                  <RotateCcw size={13} /> Restaurar
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 3. TEXTOS Y CONTACTO */}
        {tab === 'textos' && (
          <form className="lse-form" onSubmit={handleSaveTexts}>
            {textGroups.map((groupName) => (
              <div key={groupName} className="lse-group">
                <h3 className="lse-group-title">{groupName}</h3>
                <div className="lse-field-grid">
                  {manifest.textFields
                    .filter((f) => f.group === groupName)
                    .map((field) => (
                      <label key={field.key} className={`lse-field${field.fullWidth ? ' is-full' : ''}`}>
                        <span>{field.label}</span>
                        {field.multiline ? (
                          <textarea
                            rows={field.rows || 3}
                            value={textValues[field.key] ?? ''}
                            placeholder={field.placeholder || field.defaultValue}
                            onChange={(e) =>
                              setTextValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                            }
                          />
                        ) : (
                          <input
                            type="text"
                            value={textValues[field.key] ?? ''}
                            placeholder={field.placeholder || field.defaultValue}
                            onChange={(e) =>
                              setTextValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                            }
                          />
                        )}
                      </label>
                    ))}
                </div>
              </div>
            ))}

            <div className="lse-form-actions">
              <button type="button" className="lse-btn-ghost" onClick={handleResetTexts}>
                <RotateCcw size={14} /> Restaurar textos originales
              </button>
              <button type="submit" className="lse-btn-primary" disabled={savingKey === 'texts'}>
                <Save size={15} /> {savingKey === 'texts' ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        )}

        {/* 4. PORTADA: SLIDES Y/O REELS / VIDEOS */}
        {tab === 'portada' && (
          <div className="lse-vis-stack">
            {manifest.modules.slides && (
              <div className="lse-vis-block">
                <div className="lse-vis-head">
                  <div>
                    <h3>Slider Principal (Fotos y Titulares)</h3>
                    <p>Agrega o edita slides panorámicos para la portada principal de tu web.</p>
                  </div>
                </div>
                <div className="lse-field-grid">
                  <label className="lse-field">
                    <span>Titular línea 1</span>
                    <input
                      placeholder="Ej: NORTHSIDE"
                      value={slideDraft.titleTop}
                      onChange={(e) => setSlideDraft((p) => ({ ...p, titleTop: e.target.value }))}
                    />
                  </label>
                  <label className="lse-field">
                    <span>Titular línea 2 (acento)</span>
                    <input
                      placeholder="Ej: FIGHT CLUB"
                      value={slideDraft.titleAccent}
                      onChange={(e) => setSlideDraft((p) => ({ ...p, titleAccent: e.target.value }))}
                    />
                  </label>
                  <label className="lse-field">
                    <span>Pestaña corta</span>
                    <input
                      placeholder="Ej: El Dojo"
                      value={slideDraft.tabTitle}
                      onChange={(e) => setSlideDraft((p) => ({ ...p, tabTitle: e.target.value }))}
                    />
                  </label>
                  <label className="lse-field">
                    <span>Enlace Instagram / Video (opcional)</span>
                    <input
                      placeholder="https://www.instagram.com/..."
                      value={slideDraft.igUrl}
                      onChange={(e) => setSlideDraft((p) => ({ ...p, igUrl: e.target.value }))}
                    />
                  </label>
                  <label className="lse-field is-full">
                    <span>Descripción corta</span>
                    <input
                      placeholder="Frase breve que acompaña la portada..."
                      value={slideDraft.desc}
                      onChange={(e) => setSlideDraft((p) => ({ ...p, desc: e.target.value }))}
                    />
                  </label>
                  <div className="lse-prod-upload is-full">
                    {slideDraft.bg && (
                      <img src={slideDraft.bg} alt="Preview slide" className="lse-prod-thumb" />
                    )}
                    <label className={`lse-btn-ghost${uploadingSlideImg ? ' is-busy' : ''}`}>
                      <Camera size={14} /> {uploadingSlideImg ? 'Subiendo…' : 'Subir foto panorámica'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingSlideImg}
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          setUploadingSlideImg(true);
                          try {
                            const url = await uploadAcademyFile(apiUrl, f, 2000);
                            setSlideDraft((p) => ({ ...p, bg: url }));
                          } catch (err: any) {
                            setFeedback({ ok: false, msg: err?.message || 'Error al subir imagen.' });
                          } finally {
                            setUploadingSlideImg(false);
                          }
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="lse-btn-primary"
                      onClick={async () => {
                        if (blockIfDemo()) return;
                        if (!slideDraft.bg.trim() || !slideDraft.titleTop.trim()) {
                          setFeedback({ ok: false, msg: 'Sube una foto y escribe el titular línea 1.' });
                          return;
                        }
                        const slide: AcademySiteSlide = {
                          id: editingSlideId || `slide-${Date.now()}`,
                          tabTitle: slideDraft.tabTitle.trim() || slideDraft.titleTop.trim(),
                          kicker: slideDraft.kicker.trim(),
                          titleTop: slideDraft.titleTop.trim(),
                          titleAccent: slideDraft.titleAccent.trim(),
                          desc: slideDraft.desc.trim(),
                          bg: slideDraft.bg.trim(),
                          igUrl: slideDraft.igUrl.trim(),
                          igLabel: slideDraft.igLabel.trim() || 'Ver en Instagram',
                        };
                        const updatedSlides = editingSlideId
                          ? siteConfig.heroSlides.map((s) => (s.id === editingSlideId ? slide : s))
                          : [...siteConfig.heroSlides, slide];
                        const ok = await onSaveSiteConfig({ ...siteConfig, heroSlides: updatedSlides });
                        if (ok) {
                          setEditingSlideId(null);
                          setSlideDraft({
                            tabTitle: '',
                            kicker: '',
                            titleTop: '',
                            titleAccent: '',
                            desc: '',
                            bg: '',
                            igUrl: '',
                            igLabel: '',
                          });
                          setFeedback({ ok: true, msg: 'Slide guardado en la portada.' });
                        }
                      }}
                    >
                      <Plus size={14} /> {editingSlideId ? 'Guardar slide' : 'Agregar slide'}
                    </button>
                    {editingSlideId && (
                      <button
                        type="button"
                        className="lse-btn-ghost"
                        onClick={() => {
                          setEditingSlideId(null);
                          setSlideDraft({
                            tabTitle: '',
                            kicker: '',
                            titleTop: '',
                            titleAccent: '',
                            desc: '',
                            bg: '',
                            igUrl: '',
                            igLabel: '',
                          });
                        }}
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>

                {siteConfig.heroSlides.length > 0 && (
                  <div className="lse-photo-grid" style={{ marginTop: '1rem' }}>
                    {siteConfig.heroSlides.map((s) => (
                      <article key={s.id} className="lse-photo-card">
                        <div className="lse-photo-preview is-wide">
                          <img src={s.bg} alt={s.titleTop} loading="lazy" />
                        </div>
                        <div className="lse-photo-info">
                          <strong>{s.titleTop} {s.titleAccent}</strong>
                          <p>{s.desc || s.tabTitle}</p>
                          <div className="lse-photo-actions">
                            <button
                              type="button"
                              className="lse-btn-ghost"
                              onClick={() => {
                                setEditingSlideId(s.id);
                                setSlideDraft({
                                  tabTitle: s.tabTitle || '',
                                  kicker: s.kicker || '',
                                  titleTop: s.titleTop || '',
                                  titleAccent: s.titleAccent || '',
                                  desc: s.desc || '',
                                  bg: s.bg || '',
                                  igUrl: s.igUrl || '',
                                  igLabel: s.igLabel || '',
                                });
                              }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="lse-btn-ghost"
                              onClick={async () => {
                                if (blockIfDemo()) return;
                                if (!window.confirm(`¿Eliminar el slide «${s.titleTop}»?`)) return;
                                const next = {
                                  ...siteConfig,
                                  heroSlides: siteConfig.heroSlides.filter((x) => x.id !== s.id),
                                };
                                if (await onSaveSiteConfig(next)) {
                                  setFeedback({ ok: true, msg: 'Slide eliminado.' });
                                }
                              }}
                            >
                              <Trash2 size={13} /> Eliminar
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {manifest.modules.heroVideos && (
              <div className="lse-vis-block">
                <div className="lse-vis-head">
                  <div>
                    <h3>
                      {manifest.modules.heroVideos.kind === 'reels'
                        ? 'Reels de Portada (Slider 3D)'
                        : 'Videos de YouTube'}
                    </h3>
                    <p>{manifest.modules.heroVideos.hint}</p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <input
                    type="url"
                    style={{
                      flex: 1,
                      minWidth: 220,
                      padding: '0.62rem 0.82rem',
                      borderRadius: 10,
                      border: '1px solid var(--panel-border, rgba(22,22,22,0.16))',
                      background: 'var(--panel-card, #fff)',
                      color: 'var(--text-main, #161616)',
                      fontSize: '0.86rem',
                    }}
                    placeholder={
                      manifest.modules.heroVideos.kind === 'reels'
                        ? 'https://pub-...r2.dev/reel.mp4'
                        : 'https://www.youtube.com/watch?v=...'
                    }
                    value={videoUrlDraft}
                    onChange={(e) => setVideoUrlDraft(e.target.value)}
                  />
                  <button
                    type="button"
                    className="lse-btn-primary"
                    onClick={async () => {
                      if (blockIfDemo()) return;
                      const url = videoUrlDraft.trim();
                      if (!/^https?:\/\//i.test(url)) {
                        setFeedback({ ok: false, msg: 'Ingresa una URL válida que empiece con https://' });
                        return;
                      }
                      if (
                        manifest.modules.heroVideos?.kind === 'youtube' &&
                        !/youtu\.?be/i.test(url)
                      ) {
                        setFeedback({ ok: false, msg: 'Pega un enlace de YouTube válido.' });
                        return;
                      }
                      const ok = await onSaveHeroVideos([...heroVideos, url]);
                      if (ok) {
                        setVideoUrlDraft('');
                        setFeedback({ ok: true, msg: 'Video agregado a tu sitio web.' });
                      }
                    }}
                  >
                    <Plus size={14} /> Agregar video
                  </button>
                </div>

                <div className="lse-vis-list" style={{ marginTop: '0.9rem' }}>
                  {heroVideos.length === 0 ? (
                    <p className="lse-empty">Sin videos personalizados (se muestran los de fábrica).</p>
                  ) : (
                    heroVideos.map((url, idx) => (
                      <div key={`${url}-${idx}`} className="lse-vis-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0, flex: 1 }}>
                          <Play size={15} />
                          <span
                            style={{
                              fontSize: '0.8rem',
                              color: 'var(--panel-muted)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {url}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="lse-btn-ghost"
                          onClick={async () => {
                            if (blockIfDemo()) return;
                            if (!window.confirm('¿Quitar este video?')) return;
                            const ok = await onSaveHeroVideos(heroVideos.filter((_, i) => i !== idx));
                            if (ok) setFeedback({ ok: true, msg: 'Video eliminado.' });
                          }}
                        >
                          <Trash2 size={13} /> Quitar
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. NOTICIAS */}
        {tab === 'noticias' && manifest.modules.news && (
          <div className="lse-vis-stack">
            <div className="lse-vis-block">
              <div className="lse-vis-head">
                <div>
                  <h3>{editingNewsIdx !== null ? 'Editar noticia' : 'Publicar nueva noticia'}</h3>
                  <p>Se muestra automáticamente en la sección de noticias / cartelera de tu sitio web.</p>
                </div>
              </div>
              <div className="lse-field-grid">
                <label className="lse-field">
                  <span>Titular</span>
                  <input
                    placeholder="Ej: Medallas en torneo regional"
                    value={newsDraft.title}
                    onChange={(e) => setNewsDraft((p) => ({ ...p, title: e.target.value }))}
                  />
                </label>
                <label className="lse-field">
                  <span>Etiqueta / Categoría</span>
                  <input
                    placeholder={manifest.modules.news.defaultTag}
                    value={newsDraft.label}
                    onChange={(e) => setNewsDraft((p) => ({ ...p, label: e.target.value }))}
                  />
                </label>
                <label className="lse-field">
                  <span>Fecha visible</span>
                  <input
                    value={newsDraft.date}
                    onChange={(e) => setNewsDraft((p) => ({ ...p, date: e.target.value }))}
                  />
                </label>
                <label className="lse-field">
                  <span>Enlace externo (opcional)</span>
                  <input
                    placeholder="https://..."
                    value={newsDraft.link}
                    onChange={(e) => setNewsDraft((p) => ({ ...p, link: e.target.value }))}
                  />
                </label>
                <label className="lse-field is-full">
                  <span>Resumen / Cuerpo</span>
                  <textarea
                    rows={3}
                    placeholder="Cuenta brevemente los resultados, fecha o detalles..."
                    value={newsDraft.body}
                    onChange={(e) => setNewsDraft((p) => ({ ...p, body: e.target.value }))}
                  />
                </label>
                <div className="lse-prod-upload is-full">
                  {newsDraft.img && (
                    <img src={newsDraft.img} alt="Preview noticia" className="lse-prod-thumb" />
                  )}
                  <label className={`lse-btn-ghost${uploadingNewsImg ? ' is-busy' : ''}`}>
                    <Camera size={14} /> {uploadingNewsImg ? 'Subiendo…' : 'Subir foto'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingNewsImg}
                      style={{ display: 'none' }}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        setUploadingNewsImg(true);
                        try {
                          const url = await uploadAcademyFile(apiUrl, f, 1400);
                          setNewsDraft((p) => ({ ...p, img: url }));
                        } catch (err: any) {
                          setFeedback({ ok: false, msg: err?.message || 'Error al subir foto.' });
                        } finally {
                          setUploadingNewsImg(false);
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="lse-btn-primary"
                    onClick={async () => {
                      if (blockIfDemo()) return;
                      if (!newsDraft.title.trim()) {
                        setFeedback({ ok: false, msg: 'Escribe al menos el titular de la noticia.' });
                        return;
                      }
                      const item: SiteNewsItem = {
                        title: newsDraft.title.trim(),
                        body: newsDraft.body.trim(),
                        img: newsDraft.img.trim(),
                        link: newsDraft.link.trim() || '#',
                        label: newsDraft.label.trim() || manifest.modules.news?.defaultTag || 'Novedad',
                        date: newsDraft.date.trim(),
                        stats:
                          editingNewsIdx !== null && Array.isArray(news[editingNewsIdx]?.stats)
                            ? news[editingNewsIdx].stats
                            : [],
                      };
                      const next =
                        editingNewsIdx !== null
                          ? news.map((n, i) => (i === editingNewsIdx ? { ...n, ...item } : n))
                          : [item, ...news];
                      if (await onSaveNews(next)) {
                        setEditingNewsIdx(null);
                        setNewsDraft({
                          title: '',
                          body: '',
                          img: '',
                          link: '',
                          label: manifest.modules.news?.defaultTag || 'Novedad',
                          date: new Date().toLocaleDateString('es-CL', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          }),
                        });
                        setFeedback({ ok: true, msg: 'Noticia publicada en el sitio web.' });
                      }
                    }}
                  >
                    <Plus size={14} /> {editingNewsIdx !== null ? 'Guardar noticia' : 'Publicar noticia'}
                  </button>
                  {editingNewsIdx !== null && (
                    <button
                      type="button"
                      className="lse-btn-ghost"
                      onClick={() => {
                        setEditingNewsIdx(null);
                        setNewsDraft({
                          title: '',
                          body: '',
                          img: '',
                          link: '',
                          label: manifest.modules.news?.defaultTag || 'Novedad',
                          date: new Date().toLocaleDateString('es-CL', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          }),
                        });
                      }}
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="lse-photo-grid">
              {news.map((item, idx) => (
                <article key={`${item.title}-${idx}`} className="lse-photo-card">
                  {item.img && (
                    <div className="lse-photo-preview is-wide">
                      <img src={item.img} alt={item.title} loading="lazy" />
                      <span className="lse-photo-badge">{item.label || 'Noticia'}</span>
                    </div>
                  )}
                  <div className="lse-photo-info">
                    <strong>{item.title}</strong>
                    <p>{item.body || item.date}</p>
                    <div className="lse-photo-actions">
                      <button
                        type="button"
                        className="lse-btn-ghost"
                        onClick={() => {
                          setEditingNewsIdx(idx);
                          setNewsDraft({
                            title: item.title || '',
                            body: item.body || '',
                            img: item.img || '',
                            link: item.link || '',
                            label: item.label || manifest.modules.news?.defaultTag || 'Novedad',
                            date: item.date || '',
                          });
                        }}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="lse-btn-ghost"
                        onClick={async () => {
                          if (blockIfDemo()) return;
                          if (!window.confirm(`¿Eliminar la noticia «${item.title}»?`)) return;
                          if (await onSaveNews(news.filter((_, i) => i !== idx))) {
                            setFeedback({ ok: true, msg: 'Noticia eliminada.' });
                          }
                        }}
                      >
                        <Trash2 size={13} /> Eliminar
                      </button>
                    </div>
                  </div>
                </article>
              ))}
              {news.length === 0 && (
                <p className="lse-empty">Todavía no hay noticias publicadas.</p>
              )}
            </div>
          </div>
        )}

        {/* 6. GALERÍA */}
        {tab === 'galeria' && manifest.modules.gallery && (
          <div className="lse-extras">
            {manifest.modules.gallery.supportsInstagram && (
              <InstagramGalleryCard
                apiUrl={apiUrl}
                authToken={authToken ?? null}
                demoLocked={Boolean(demoLocked)}
                onDemoBlocked={() => onDemoBlocked?.()}
              />
            )}
            <div className="lse-extra-block">
              <div className="lse-extra-head">
                <div>
                  <h3>Galería de fotos del sitio</h3>
                  <p>
                    {manifest.modules.gallery.supportsInstagram
                      ? 'Se usa automáticamente si Instagram no está conectado (o como respaldo).'
                      : 'Fotos publicadas en la galería del sitio web.'}
                  </p>
                </div>
                <label className={`lse-btn-primary${uploadingGallery ? ' is-busy' : ''}`}>
                  <Plus size={15} /> {uploadingGallery ? 'Subiendo…' : 'Agregar foto'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingGallery}
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f || blockIfDemo()) return;
                      setUploadingGallery(true);
                      setFeedback(null);
                      try {
                        const url = await uploadAcademyFile(apiUrl, f, 1600);
                        const next = [
                          ...gallery.map((g) => ({
                            img: g.img,
                            size: (g.size as 'small' | 'wide' | 'tall' | 'large') || 'small',
                          })),
                          { img: url, size: 'small' as const },
                        ];
                        if (await onSaveGallery(next)) {
                          setFeedback({ ok: true, msg: 'Foto agregada a la galería.' });
                        }
                      } catch (err: any) {
                        setFeedback({ ok: false, msg: err?.message || 'No se pudo subir la foto.' });
                      } finally {
                        setUploadingGallery(false);
                      }
                    }}
                  />
                </label>
              </div>

              {gallery.length === 0 ? (
                <p className="lse-empty">Aún no hay fotos cargadas manualmente en la galería.</p>
              ) : (
                <div className="lse-gal-grid">
                  {gallery.map((item, idx) => (
                    <div key={`${item.img}-${idx}`} className="lse-gal-item">
                      <img src={item.img} alt={`Galería ${idx + 1}`} loading="lazy" />
                      <button
                        type="button"
                        className="lse-icon-del"
                        aria-label="Eliminar foto"
                        onClick={async () => {
                          if (blockIfDemo()) return;
                          if (!window.confirm('¿Quitar esta foto de la galería?')) return;
                          const next = gallery
                            .filter((_, i) => i !== idx)
                            .map((g) => ({
                              img: g.img,
                              size: (g.size as 'small' | 'wide' | 'tall' | 'large') || 'small',
                            }));
                          if (await onSaveGallery(next)) {
                            setFeedback({ ok: true, msg: 'Foto eliminada de la galería.' });
                          }
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 7. TIENDA / PRODUCTOS */}
        {tab === 'tienda' && manifest.modules.products && (
          <div className="lse-extra-block">
            <div className="lse-extra-head">
              <div>
                <h3>{manifest.modules.products.label}</h3>
                <p>{manifest.modules.products.hint}</p>
              </div>
              <label className="lse-switch">
                <input
                  type="checkbox"
                  checked={products.enabled}
                  onChange={async (e) => {
                    if (blockIfDemo()) return;
                    const next = { ...products, enabled: e.target.checked };
                    if (await onSaveProducts(next)) {
                      setFeedback({
                        ok: true,
                        msg: e.target.checked ? 'Tienda visible en tu web.' : 'Tienda oculta en tu web.',
                      });
                    }
                  }}
                />
                <span>{products.enabled ? 'Visible en la web' : 'Oculta'}</span>
              </label>
            </div>

            <div className="lse-field-grid" style={{ marginBottom: '1rem' }}>
              <label className="lse-field">
                <span>WhatsApp para consultas de tienda</span>
                <input
                  type="tel"
                  placeholder="+56 9 1234 5678"
                  value={prodWhatsapp}
                  onChange={(e) => setProdWhatsapp(e.target.value)}
                />
              </label>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button
                  type="button"
                  className="lse-btn-ghost"
                  onClick={async () => {
                    if (blockIfDemo()) return;
                    if (await onSaveProducts({ ...products, whatsapp: prodWhatsapp.trim() })) {
                      setFeedback({ ok: true, msg: 'WhatsApp de tienda guardado.' });
                    }
                  }}
                >
                  <Save size={14} /> Guardar WhatsApp
                </button>
              </div>
            </div>

            <div className="lse-prod-form">
              <input
                type="text"
                placeholder={manifest.modules.products.placeholderName}
                value={prodDraft.name}
                onChange={(e) => setProdDraft((p) => ({ ...p, name: e.target.value }))}
              />
              <input
                type="text"
                placeholder="Precio (ej: $28.000)"
                value={prodDraft.price}
                onChange={(e) => setProdDraft((p) => ({ ...p, price: e.target.value }))}
              />
              <input
                type="text"
                placeholder="Descripción breve (tallas, tela, encargos...)"
                value={prodDraft.description}
                onChange={(e) => setProdDraft((p) => ({ ...p, description: e.target.value }))}
                className="is-full"
              />
              <div className="lse-prod-upload is-full">
                {prodDraft.img && (
                  <img src={prodDraft.img} alt="Preview producto" className="lse-prod-thumb" />
                )}
                <label className={`lse-btn-ghost${uploadingProdImg ? ' is-busy' : ''}`}>
                  <Camera size={14} /> {uploadingProdImg ? 'Subiendo…' : 'Foto del producto'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingProdImg}
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setUploadingProdImg(true);
                      try {
                        const url = await uploadAcademyFile(apiUrl, f, 1200);
                        setProdDraft((p) => ({ ...p, img: url }));
                      } catch (err: any) {
                        setFeedback({ ok: false, msg: err?.message || 'Error al subir foto.' });
                      } finally {
                        setUploadingProdImg(false);
                      }
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="lse-btn-primary"
                  onClick={async () => {
                    if (blockIfDemo()) return;
                    if (!prodDraft.name.trim() || !prodDraft.img) {
                      setFeedback({ ok: false, msg: 'Agrega nombre y foto del producto.' });
                      return;
                    }
                    const item: SiteProductItem = {
                      id: editingProdId || `prod-${Date.now()}`,
                      name: prodDraft.name.trim(),
                      price: prodDraft.price.trim(),
                      description: prodDraft.description.trim(),
                      img: prodDraft.img,
                    };
                    const updatedItems = editingProdId
                      ? products.items.map((p) => (p.id === editingProdId ? item : p))
                      : [item, ...products.items];
                    const next = {
                      ...products,
                      whatsapp: prodWhatsapp.trim() || products.whatsapp,
                      enabled: true,
                      items: updatedItems,
                    };
                    if (await onSaveProducts(next)) {
                      setEditingProdId(null);
                      setProdDraft({ name: '', price: '', description: '', img: '' });
                      setFeedback({ ok: true, msg: 'Producto guardado en tu sitio web.' });
                    }
                  }}
                >
                  <Plus size={14} /> {editingProdId ? 'Guardar producto' : 'Agregar producto'}
                </button>
                {editingProdId && (
                  <button
                    type="button"
                    className="lse-btn-ghost"
                    onClick={() => {
                      setEditingProdId(null);
                      setProdDraft({ name: '', price: '', description: '', img: '' });
                    }}
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>

            {products.items.length > 0 && (
              <div className="lse-prod-list">
                {products.items.map((p) => (
                  <div key={p.id} className="lse-prod-row">
                    <img src={p.img} alt={p.name} />
                    <div
                      style={{ flex: 1, cursor: 'pointer' }}
                      onClick={() => {
                        setEditingProdId(p.id);
                        setProdDraft({
                          name: p.name || '',
                          price: p.price || '',
                          description: p.description || '',
                          img: p.img || '',
                        });
                      }}
                    >
                      <strong>{p.name}</strong>
                      <span>{p.price || 'Consultar'}</span>
                    </div>
                    <button
                      type="button"
                      className="lse-btn-ghost"
                      aria-label="Eliminar producto"
                      onClick={async () => {
                        if (blockIfDemo()) return;
                        if (!window.confirm(`¿Eliminar «${p.name}»?`)) return;
                        if (
                          await onSaveProducts({
                            ...products,
                            items: products.items.filter((x) => x.id !== p.id),
                          })
                        ) {
                          setFeedback({ ok: true, msg: 'Producto eliminado.' });
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
