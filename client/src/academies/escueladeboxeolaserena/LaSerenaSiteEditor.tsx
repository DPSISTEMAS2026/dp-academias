import { useEffect, useState } from 'react';
import { Camera, Check, ExternalLink, Eye, EyeOff, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { PlanFees } from '../../types';
import PanelTabs from '../../PanelTabs';
import { uploadAcademyFile } from '../../uploadAcademyImage';
import './LaSerenaSiteEditor.css';

export const LASERENA_DEFAULT_HIDDEN_PLANS = ['Plan Clientas Antiguas'];

const LASERENA_WEB_PLANS: Array<{ key: string; label: string; defaultFee: number; tag?: string }> = [
  { key: 'Plan Mensual Full', label: 'Plan Mensual Full', defaultFee: 42000 },
  { key: 'Boxeo Online', label: 'Boxeo Online', defaultFee: 34990 },
  { key: 'Boxeo Femenino', label: 'Boxeo Femenino', defaultFee: 35000 },
  { key: 'Plan Clientas Antiguas', label: 'Plan Clientas Antiguas', defaultFee: 35000, tag: 'Interno' },
  { key: 'Pase Diario', label: 'Pase Diario', defaultFee: 5000 },
];

const LASERENA_WEB_SECTIONS: Array<{ id: string; label: string }> = [
  { id: 'planes', label: 'Planes y Tarifas' },
  { id: 'horarios', label: 'Cartelera de Horarios' },
  { id: 'clases', label: 'Modalidades en el Ring' },
  { id: 'fundadora', label: 'Entrenadora (Ámbar)' },
  { id: 'ubicacion', label: 'Comunidad y Ubicación' },
];

const ASSET = (file: string) => `/academies/escueladeboxeolaserena/${file}`;

export const LASERENA_DEFAULT_TEXTS = {
  instagram: 'https://www.instagram.com/escueladeboxeo.laserena/',
  whatsapp: '+56 9 9615 9042',
  address: 'Espacio Eukaliptus, Sector La Florida · La Serena',
  heroSubtitle:
    'Técnica, disciplina y excelencia dentro y fuera del ring. Clases con aforo controlado dirigidas por Ámbar Herrera.',
  founderBio1:
    'Exseleccionada nacional y campeona nacional de boxeo en 2018. Ha dedicado su trayectoria a promover el boxeo como una herramienta de desarrollo físico, mental y personal.',
  founderBio2:
    'Su metodología se basa en la técnica, la disciplina y la búsqueda constante de la excelencia, a través del esfuerzo y el compromiso de ser mejores cada día. Como entrenadora exigente, busca sacar el 100% de cada alumno, impulsándolo a superar sus propios límites y desarrollar su máximo potencial, dentro y fuera del ring.',
  founderQuote:
    'La excelencia no se alcanza de un día para otro; se construye con esfuerzo, disciplina y el compromiso de ser mejor cada día.',
};

export const LASERENA_PHOTO_SLOTS: Array<{
  key: string;
  section: string;
  label: string;
  hint: string;
  defaultUrl: string;
  ratio: 'wide' | 'square' | 'portrait';
}> = [
  {
    key: 'hero',
    section: 'Portada principal',
    label: 'Fondo principal (Hero)',
    hint: 'Foto panorámica horizontal del ring o gimnasio (se ve al abrir la web).',
    defaultUrl: ASSET('hero-ring.jpg?v=3'),
    ratio: 'wide',
  },
  {
    key: 'founder',
    section: 'Entrenadora',
    label: 'Foto de Ámbar Herrera',
    hint: 'Retrato o foto entrenando en la sección Dirección Técnica.',
    defaultUrl: ASSET('ambar-entrenando.jpg'),
    ratio: 'portrait',
  },
  {
    key: 'mod_boxeo',
    section: 'Modalidades en el Ring',
    label: 'Modalidad: Boxeo',
    hint: 'Foto principal de la pestaña Boxeo.',
    defaultUrl: ASSET('tecnica-saco.jpg'),
    ratio: 'wide',
  },
  {
    key: 'mod_femenino',
    section: 'Modalidades en el Ring',
    label: 'Modalidad: Boxeo Femenino',
    hint: 'Foto principal de la pestaña Boxeo Femenino.',
    defaultUrl: ASSET('ring-espalda.jpg'),
    ratio: 'wide',
  },
  {
    key: 'mod_cardio',
    section: 'Modalidades en el Ring',
    label: 'Modalidad: Cardio Boxing',
    hint: 'Foto principal de la pestaña Cardio Boxing.',
    defaultUrl: ASSET('combate-ring.jpg'),
    ratio: 'wide',
  },
  {
    key: 'mod_training',
    section: 'Modalidades en el Ring',
    label: 'Modalidad: Training',
    hint: 'Foto principal de la pestaña Training.',
    defaultUrl: ASSET('equipo-ring.jpg'),
    ratio: 'wide',
  },
  {
    key: 'mod_combate',
    section: 'Modalidades en el Ring',
    label: 'Modalidad: Combate',
    hint: 'Foto principal de la pestaña Combate / Sparring.',
    defaultUrl: ASSET('ring-sparring.jpg'),
    ratio: 'wide',
  },
  {
    key: 'community_wide',
    section: 'Comunidad y Ubicación',
    label: 'Comunidad · La Serena (foto ancha)',
    hint: 'Foto grupal panorámica sobre la sección de ubicación.',
    defaultUrl: ASSET('equipo-banner.jpg'),
    ratio: 'wide',
  },
  {
    key: 'community_tall',
    section: 'Comunidad y Ubicación',
    label: 'Disciplina en el Ring (foto vertical)',
    hint: 'Foto vertical junto a la foto grupal.',
    defaultUrl: ASSET('competidores.jpg'),
    ratio: 'portrait',
  },
];

export type LaSerenaSiteConfigState = {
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
  hiddenPlans?: string[];
  hiddenSections?: string[];
  heroSlides: Array<{
    id: string;
    tabTitle: string;
    kicker: string;
    titleTop: string;
    titleAccent: string;
    desc: string;
    bg: string;
    igUrl: string;
    igLabel: string;
  }>;
};

type ProductItem = {
  id: string;
  name: string;
  description: string;
  price?: string;
  img: string;
};

type Props = {
  apiUrl: string;
  siteUrl: string;
  siteConfig: LaSerenaSiteConfigState;
  fees?: PlanFees;
  gallery: Array<{ img: string; size?: string }>;
  products: { enabled: boolean; whatsapp: string; items: ProductItem[] };
  onSaveSiteConfig: (next: LaSerenaSiteConfigState) => Promise<boolean>;
  onSaveGallery: (next: Array<{ img: string; size: 'small' | 'wide' | 'tall' | 'large' }>) => Promise<boolean>;
  onSaveProducts: (next: { enabled: boolean; whatsapp: string; items: ProductItem[] }) => Promise<boolean>;
};

export default function LaSerenaSiteEditor({
  apiUrl,
  siteUrl,
  siteConfig,
  fees,
  gallery,
  products,
  onSaveSiteConfig,
  onSaveGallery,
  onSaveProducts,
}: Props) {
  const [tab, setTab] = useState<'visibilidad' | 'fotos' | 'textos' | 'galeria'>('visibilidad');
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [savingVisibility, setSavingVisibility] = useState<string | null>(null);
  const [savingTexts, setSavingTexts] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const [texts, setTexts] = useState({
    instagram: siteConfig.instagram || LASERENA_DEFAULT_TEXTS.instagram,
    whatsapp: siteConfig.whatsapp || LASERENA_DEFAULT_TEXTS.whatsapp,
    address: siteConfig.address || LASERENA_DEFAULT_TEXTS.address,
    heroSubtitle: siteConfig.heroSubtitle || LASERENA_DEFAULT_TEXTS.heroSubtitle,
    founderBio1: siteConfig.founderBio1 || LASERENA_DEFAULT_TEXTS.founderBio1,
    founderBio2: siteConfig.founderBio2 || LASERENA_DEFAULT_TEXTS.founderBio2,
    founderQuote: siteConfig.founderQuote || LASERENA_DEFAULT_TEXTS.founderQuote,
  });

  const [prodDraft, setProdDraft] = useState({ name: '', price: '', description: '', img: '' });
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingProdImg, setUploadingProdImg] = useState(false);

  useEffect(() => {
    setTexts({
      instagram: siteConfig.instagram || LASERENA_DEFAULT_TEXTS.instagram,
      whatsapp: siteConfig.whatsapp || LASERENA_DEFAULT_TEXTS.whatsapp,
      address: siteConfig.address || LASERENA_DEFAULT_TEXTS.address,
      heroSubtitle: siteConfig.heroSubtitle || LASERENA_DEFAULT_TEXTS.heroSubtitle,
      founderBio1: siteConfig.founderBio1 || LASERENA_DEFAULT_TEXTS.founderBio1,
      founderBio2: siteConfig.founderBio2 || LASERENA_DEFAULT_TEXTS.founderBio2,
      founderQuote: siteConfig.founderQuote || LASERENA_DEFAULT_TEXTS.founderQuote,
    });
  }, [
    siteConfig.instagram,
    siteConfig.whatsapp,
    siteConfig.address,
    siteConfig.heroSubtitle,
    siteConfig.founderBio1,
    siteConfig.founderBio2,
    siteConfig.founderQuote,
  ]);

  const photos = siteConfig.photos || {};

  const handlePhotoUpload = async (slotKey: string, file: File) => {
    setUploadingKey(slotKey);
    setFeedback(null);
    try {
      const url = await uploadAcademyFile(apiUrl, file, slotKey === 'hero' ? 2200 : 1600);
      const nextPhotos = { ...photos, [slotKey]: url };
      const nextConfig: LaSerenaSiteConfigState = { ...siteConfig, photos: nextPhotos };
      const ok = await onSaveSiteConfig(nextConfig);
      if (ok) {
        setFeedback({ ok: true, msg: 'Foto actualizada en tu sitio web.' });
      }
    } catch (err: any) {
      setFeedback({ ok: false, msg: err?.message || 'No se pudo subir la foto.' });
    } finally {
      setUploadingKey(null);
    }
  };

  const handlePhotoReset = async (slotKey: string) => {
    if (!window.confirm('¿Restaurar la foto original de esta sección?')) return;
    setUploadingKey(slotKey);
    setFeedback(null);
    try {
      const nextPhotos = { ...photos };
      delete nextPhotos[slotKey];
      const nextConfig: LaSerenaSiteConfigState = { ...siteConfig, photos: nextPhotos };
      const ok = await onSaveSiteConfig(nextConfig);
      if (ok) {
        setFeedback({ ok: true, msg: 'Se restauró la foto original.' });
      }
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSaveTexts = async () => {
    setSavingTexts(true);
    setFeedback(null);
    try {
      const nextConfig: LaSerenaSiteConfigState = {
        ...siteConfig,
        instagram: texts.instagram.trim(),
        whatsapp: texts.whatsapp.trim(),
        address: texts.address.trim(),
        heroSubtitle: texts.heroSubtitle.trim(),
        founderBio1: texts.founderBio1.trim(),
        founderBio2: texts.founderBio2.trim(),
        founderQuote: texts.founderQuote.trim(),
      };
      const ok = await onSaveSiteConfig(nextConfig);
      if (ok) {
        setFeedback({ ok: true, msg: 'Textos y datos de contacto guardados en tu sitio web.' });
      }
    } finally {
      setSavingTexts(false);
    }
  };

  const handleAddGalleryPhoto = async (file: File) => {
    setUploadingGallery(true);
    setFeedback(null);
    try {
      const url = await uploadAcademyFile(apiUrl, file, 1600);
      const next = [{ img: url, size: 'small' as const }, ...gallery.map((g) => ({ img: g.img, size: (g.size || 'small') as 'small' | 'wide' | 'tall' | 'large' }))];
      const ok = await onSaveGallery(next);
      if (ok) setFeedback({ ok: true, msg: 'Foto agregada a la galería del sitio.' });
    } catch (err: any) {
      setFeedback({ ok: false, msg: err?.message || 'No se pudo subir la foto.' });
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleRemoveGalleryPhoto = async (idx: number) => {
    if (!window.confirm('¿Eliminar esta foto de la galería?')) return;
    const next = gallery
      .filter((_, i) => i !== idx)
      .map((g) => ({ img: g.img, size: (g.size || 'small') as 'small' | 'wide' | 'tall' | 'large' }));
    await onSaveGallery(next);
  };

  const handleAddProduct = async () => {
    if (!prodDraft.name.trim() || !prodDraft.img.trim()) {
      setFeedback({ ok: false, msg: 'Agrega el nombre y una foto del equipamiento.' });
      return;
    }
    const item: ProductItem = {
      id: `prod-${Date.now()}`,
      name: prodDraft.name.trim(),
      price: prodDraft.price.trim(),
      description: prodDraft.description.trim(),
      img: prodDraft.img.trim(),
    };
    const ok = await onSaveProducts({
      enabled: true,
      whatsapp: products.whatsapp || texts.whatsapp || LASERENA_DEFAULT_TEXTS.whatsapp,
      items: [item, ...products.items],
    });
    if (ok) {
      setProdDraft({ name: '', price: '', description: '', img: '' });
      setFeedback({ ok: true, msg: 'Producto agregado a tu sitio web.' });
    }
  };

  const hiddenPlans = Array.isArray(siteConfig.hiddenPlans)
    ? siteConfig.hiddenPlans
    : LASERENA_DEFAULT_HIDDEN_PLANS;
  const hiddenSections = Array.isArray(siteConfig.hiddenSections)
    ? siteConfig.hiddenSections
    : [];

  const handleTogglePlanVisibility = async (planKey: string) => {
    setSavingVisibility(`plan:${planKey}`);
    setFeedback(null);
    const isCurrentlyHidden = hiddenPlans.includes(planKey);
    const nextHidden = isCurrentlyHidden
      ? hiddenPlans.filter((k) => k !== planKey)
      : [...hiddenPlans, planKey];
    try {
      const ok = await onSaveSiteConfig({
        ...siteConfig,
        hiddenPlans: nextHidden,
        hiddenSections,
      });
      if (ok) {
        setFeedback({
          ok: true,
          msg: isCurrentlyHidden ? `"${planKey}" visible en la web.` : `"${planKey}" oculto en la web.`,
        });
      }
    } finally {
      setSavingVisibility(null);
    }
  };

  const handleToggleSectionVisibility = async (sectionId: string, label: string) => {
    setSavingVisibility(`sec:${sectionId}`);
    setFeedback(null);
    const isCurrentlyHidden = hiddenSections.includes(sectionId);
    const nextHidden = isCurrentlyHidden
      ? hiddenSections.filter((k) => k !== sectionId)
      : [...hiddenSections, sectionId];
    try {
      const ok = await onSaveSiteConfig({
        ...siteConfig,
        hiddenPlans,
        hiddenSections: nextHidden,
      });
      if (ok) {
        setFeedback({
          ok: true,
          msg: isCurrentlyHidden ? `Sección "${label}" visible.` : `Sección "${label}" oculta.`,
        });
      }
    } finally {
      setSavingVisibility(null);
    }
  };

  const sections = Array.from(new Set(LASERENA_PHOTO_SLOTS.map((s) => s.section)));

  return (
    <section className="dp-card lse-wrap">
      <div className="dp-head lse-head">
        <div>
          <div className="dp-kicker">Sitio web</div>
          <h2>
            {tab === 'visibilidad'
              ? 'Qué se muestra en la web'
              : tab === 'fotos'
                ? 'Fotos'
                : tab === 'textos'
                  ? 'Textos y contacto'
                  : 'Galería y equipamiento'}
          </h2>
        </div>
        <a
          href={siteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="lse-view-link"
        >
          Ver sitio <ExternalLink size={14} />
        </a>
      </div>

      <PanelTabs
        name="sitio-laserena"
        value={tab}
        onChange={(id) => {
          setTab(id as typeof tab);
          setFeedback(null);
        }}
        items={[
          { id: 'visibilidad', label: 'Qué mostrar' },
          { id: 'fotos', label: 'Fotos (9)' },
          { id: 'textos', label: 'Textos' },
          { id: 'galeria', label: 'Galería y tienda' },
        ]}
      />

      <div className="dp-body lse-body">
        {feedback && (
          <div className={`lse-feedback ${feedback.ok ? 'is-ok' : 'is-err'}`}>
            {feedback.ok && <Check size={15} />}
            <span>{feedback.msg}</span>
          </div>
        )}

        {tab === 'visibilidad' && (
          <div className="lse-vis-stack">
            <div className="lse-vis-group">
              <div className="lse-vis-head">
                <h3>Planes publicados</h3>
                <span>El precio se actualiza desde Finanzas</span>
              </div>
              <div className="lse-vis-list">
                {LASERENA_WEB_PLANS.map((pl) => {
                  const visible = !hiddenPlans.includes(pl.key);
                  const price = Number(fees?.adults?.[pl.key] ?? pl.defaultFee);
                  const busy = savingVisibility === `plan:${pl.key}`;
                  return (
                    <div key={pl.key} className={`lse-vis-row${visible ? '' : ' is-off'}`}>
                      <div className="lse-vis-info">
                        <div className="lse-vis-name">
                          <strong>{pl.label}</strong>
                          {pl.tag && <span className="lse-vis-tag">{pl.tag}</span>}
                        </div>
                        <span className="lse-vis-price">${price.toLocaleString('es-CL')}</span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleTogglePlanVisibility(pl.key)}
                        className={`lse-vis-toggle${visible ? ' is-on' : ''}`}
                      >
                        {visible ? <Eye size={14} /> : <EyeOff size={14} />}
                        {busy ? 'Guardando…' : visible ? 'Visible' : 'Oculto'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lse-vis-group">
              <div className="lse-vis-head">
                <h3>Secciones de la página</h3>
                <span>Activa o apaga bloques completos</span>
              </div>
              <div className="lse-vis-list">
                {LASERENA_WEB_SECTIONS.map((sec) => {
                  const visible = !hiddenSections.includes(sec.id);
                  const busy = savingVisibility === `sec:${sec.id}`;
                  return (
                    <div key={sec.id} className={`lse-vis-row${visible ? '' : ' is-off'}`}>
                      <div className="lse-vis-info">
                        <strong>{sec.label}</strong>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleSectionVisibility(sec.id, sec.label)}
                        className={`lse-vis-toggle${visible ? ' is-on' : ''}`}
                      >
                        {visible ? <Eye size={14} /> : <EyeOff size={14} />}
                        {busy ? 'Guardando…' : visible ? 'Visible' : 'Oculta'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'fotos' && (
          <div className="lse-sections">
            {sections.map((sectionName) => (
              <div key={sectionName} className="lse-group">
                <h3 className="lse-group-title">{sectionName}</h3>
                <div className="lse-photo-grid">
                  {LASERENA_PHOTO_SLOTS.filter((s) => s.section === sectionName).map((slot) => {
                    const customUrl = photos[slot.key];
                    const activeUrl = customUrl || slot.defaultUrl;
                    const busy = uploadingKey === slot.key;
                    return (
                      <article key={slot.key} className="lse-photo-card">
                        <div className={`lse-photo-preview is-${slot.ratio}`}>
                          <img src={activeUrl} alt={slot.label} loading="lazy" />
                          <span className={`lse-photo-badge${customUrl ? ' is-custom' : ''}`}>
                            {customUrl ? 'Personalizada' : 'Original'}
                          </span>
                        </div>
                        <div className="lse-photo-info">
                          <strong>{slot.label}</strong>
                          <div className="lse-photo-actions">
                            <label className={`lse-btn-primary${busy ? ' is-busy' : ''}`}>
                              <Camera size={14} />
                              {busy ? 'Subiendo…' : 'Cambiar foto'}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={busy}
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
                                disabled={busy}
                                onClick={() => handlePhotoReset(slot.key)}
                                title="Volver a la foto original"
                              >
                                <RotateCcw size={14} /> Restaurar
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

        {tab === 'textos' && (
          <div className="lse-form">
            <div className="lse-field-grid">
              <label className="lse-field">
                <span>WhatsApp oficial de consultas</span>
                <input
                  value={texts.whatsapp}
                  onChange={(e) => setTexts({ ...texts, whatsapp: e.target.value })}
                  placeholder="+56 9 9615 9042"
                />
              </label>
              <label className="lse-field">
                <span>Instagram oficial</span>
                <input
                  value={texts.instagram}
                  onChange={(e) => setTexts({ ...texts, instagram: e.target.value })}
                  placeholder="https://www.instagram.com/escueladeboxeo.laserena/"
                />
              </label>
              <label className="lse-field is-full">
                <span>Dirección / Sede visible en la web</span>
                <input
                  value={texts.address}
                  onChange={(e) => setTexts({ ...texts, address: e.target.value })}
                  placeholder="Espacio Eukaliptus, Sector La Florida · La Serena"
                />
              </label>
              <label className="lse-field is-full">
                <span>Bajada de la portada (Hero)</span>
                <textarea
                  rows={2}
                  value={texts.heroSubtitle}
                  onChange={(e) => setTexts({ ...texts, heroSubtitle: e.target.value })}
                />
              </label>
              <label className="lse-field is-full">
                <span>Reseña de Ámbar Herrera (párrafo 1)</span>
                <textarea
                  rows={3}
                  value={texts.founderBio1}
                  onChange={(e) => setTexts({ ...texts, founderBio1: e.target.value })}
                />
              </label>
              <label className="lse-field is-full">
                <span>Reseña de Ámbar Herrera (párrafo 2)</span>
                <textarea
                  rows={3}
                  value={texts.founderBio2}
                  onChange={(e) => setTexts({ ...texts, founderBio2: e.target.value })}
                />
              </label>
              <label className="lse-field is-full">
                <span>Frase destacada</span>
                <textarea
                  rows={2}
                  value={texts.founderQuote}
                  onChange={(e) => setTexts({ ...texts, founderQuote: e.target.value })}
                />
              </label>
            </div>
            <div className="lse-form-actions">
              <button
                type="button"
                className="lse-btn-primary"
                disabled={savingTexts}
                onClick={handleSaveTexts}
              >
                <Save size={15} /> {savingTexts ? 'Guardando…' : 'Guardar textos y contacto'}
              </button>
            </div>
          </div>
        )}

        {tab === 'galeria' && (
          <div className="lse-sections">
            <div className="lse-card-box">
              <div className="lse-card-box-head">
                <div>
                  <h3>Galería</h3>
                </div>
                <label className={`lse-btn-primary${uploadingGallery ? ' is-busy' : ''}`}>
                  <Camera size={14} /> {uploadingGallery ? 'Subiendo…' : 'Subir foto'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingGallery}
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleAddGalleryPhoto(f);
                    }}
                  />
                </label>
              </div>
              {gallery.length === 0 ? (
                <p className="lse-empty">Sin fotos.</p>
              ) : (
                <div className="lse-gallery-grid">
                  {gallery.map((item, idx) => (
                    <div key={`${item.img}-${idx}`} className="lse-gallery-item">
                      <img src={item.img} alt={`Foto galería ${idx + 1}`} loading="lazy" />
                      <button
                        type="button"
                        className="lse-gallery-del"
                        onClick={() => handleRemoveGalleryPhoto(idx)}
                        aria-label="Eliminar foto"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lse-card-box">
              <div className="lse-card-box-head">
                <div>
                  <h3>Equipamiento</h3>
                </div>
                <label className="lse-switch">
                  <input
                    type="checkbox"
                    checked={products.enabled}
                    onChange={(e) =>
                      void onSaveProducts({
                        ...products,
                        whatsapp: products.whatsapp || texts.whatsapp || LASERENA_DEFAULT_TEXTS.whatsapp,
                        enabled: e.target.checked,
                      })
                    }
                  />
                  <span>{products.enabled ? 'Visible en la web' : 'Oculto'}</span>
                </label>
              </div>

              <div className="lse-field-grid">
                <label className="lse-field">
                  <span>Nombre del artículo</span>
                  <input
                    value={prodDraft.name}
                    onChange={(e) => setProdDraft({ ...prodDraft, name: e.target.value })}
                    placeholder="Ej: Guantes de Boxeo 12 oz"
                  />
                </label>
                <label className="lse-field">
                  <span>Precio (opcional)</span>
                  <input
                    value={prodDraft.price}
                    onChange={(e) => setProdDraft({ ...prodDraft, price: e.target.value })}
                    placeholder="Ej: $25.000"
                  />
                </label>
                <label className="lse-field is-full">
                  <span>Descripción breve</span>
                  <input
                    value={prodDraft.description}
                    onChange={(e) => setProdDraft({ ...prodDraft, description: e.target.value })}
                    placeholder="Tallas disponibles, colores o entrega en la escuela..."
                  />
                </label>
                <div className="lse-prod-upload is-full">
                  {prodDraft.img && <img src={prodDraft.img} alt="Vista previa" className="lse-prod-thumb" />}
                  <label className={`lse-btn-ghost${uploadingProdImg ? ' is-busy' : ''}`}>
                    <Camera size={14} /> {uploadingProdImg ? 'Subiendo foto…' : prodDraft.img ? 'Cambiar foto' : 'Subir foto del artículo'}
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
                          setProdDraft((prev) => ({ ...prev, img: url }));
                        } catch (err: any) {
                          setFeedback({ ok: false, msg: err?.message || 'No se pudo subir la foto.' });
                        } finally {
                          setUploadingProdImg(false);
                        }
                      }}
                    />
                  </label>
                  <button type="button" className="lse-btn-primary" onClick={handleAddProduct}>
                    <Plus size={14} /> Agregar artículo
                  </button>
                </div>
              </div>

              {products.items.length > 0 && (
                <div className="lse-prod-grid">
                  {products.items.map((item) => (
                    <div key={item.id} className="lse-prod-card">
                      <img src={item.img} alt={item.name} loading="lazy" />
                      <div className="lse-prod-body">
                        <strong>{item.name}</strong>
                        {item.price && <em>{item.price}</em>}
                        {item.description && <p>{item.description}</p>}
                      </div>
                      <button
                        type="button"
                        className="lse-gallery-del"
                        onClick={() => {
                          if (!window.confirm(`¿Eliminar "${item.name}"?`)) return;
                          void onSaveProducts({
                            ...products,
                            items: products.items.filter((p) => p.id !== item.id),
                          });
                        }}
                        aria-label={`Eliminar ${item.name}`}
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
      </div>
    </section>
  );
}
