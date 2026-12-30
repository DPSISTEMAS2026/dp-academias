import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, ChevronDown, ChevronLeft, ChevronUp, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { academyLogoSrc, appPath } from './brand';
import { readPublicCache } from './publicCache';
import { saveMobileAcademy, type PublicAcademy } from './tenant';
import { isLocalhostRuntime, resolveLocalPublicPromotion } from './localPromoPreview';
import type { Belt, PlanFees, Student } from './types';
import './StudentSignup.css';

type FamilyDraft = {
  key: string;
  name: string;
  birthDate: string;
  relation: string;
  gender: 'MALE' | 'FEMALE' | '';
  weight: string;
  belt: Belt;
  discipline: string;
  allergies: string;
};

type StrictDisciplineOption = {
  id: 'BJJ' | 'MMA';
  label: string;
  subtitle: string;
  schedule: { day: string; time: string; detail: string }[];
};

const NORTHSIDE_DISCIPLINES: StrictDisciplineOption[] = [
  {
    id: 'BJJ',
    label: 'Brazilian Jiu-Jitsu (BJJ)',
    subtitle: 'Plan mensual BJJ',
    schedule: [
      { day: 'Lunes', time: '20:30 hrs', detail: 'BJJ con Kimono' },
      { day: 'Martes', time: '19:00 hrs', detail: 'BJJ' },
      { day: 'Miércoles', time: '20:30 hrs', detail: 'BJJ con Kimono' },
      { day: 'Jueves', time: '19:00 hrs', detail: 'BJJ NoGi' },
      { day: 'Viernes', time: '20:00 hrs', detail: 'Solo Luchas BJJ' },
      { day: 'Sábado', time: '10:00 hrs', detail: 'Solo Luchas' },
    ],
  },
  {
    id: 'MMA',
    label: 'MMA',
    subtitle: 'Plan mensual MMA',
    schedule: [
      { day: 'Lunes', time: '19:00 hrs', detail: 'MMA' },
      { day: 'Martes', time: '20:30 hrs', detail: 'MMA' },
      { day: 'Miércoles', time: '19:00 hrs', detail: 'MMA' },
      { day: 'Jueves', time: '20:30 hrs', detail: 'MMA' },
      { day: 'Sábado', time: '10:00 hrs', detail: 'Solo Luchas' },
    ],
  },
];

function createEmptyFamily(defaultDiscipline = ''): FamilyDraft {
  return {
    key: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    birthDate: '',
    relation: 'Hijo/a',
    gender: '',
    weight: '',
    belt: 'WHITE',
    discipline: defaultDiscipline,
    allergies: '',
  };
}

type GroupQuotaInfo = {
  code: 'A' | 'B';
  name: string;
  ages: string;
  capacity: number;
  used: number;
  available: number;
  full: boolean;
  preRegistered?: number;
};

type InviteMeta = {
  valid: boolean;
  status: 'valid' | 'missing' | 'invalid' | 'used' | 'expired' | 'revoked';
  inviteeName?: string;
  inviteeEmail?: string;
  inviteePhone?: string;
  planName?: string;
  billingStartDate?: string;
  expiresAt?: string | null;
};

type PromotionMeta = {
  valid: boolean;
  status: 'valid' | 'missing' | 'invalid' | 'paused' | 'scheduled' | 'expired' | 'exhausted';
  id?: number;
  code?: string;
  title?: string;
  description?: string;
  promoType?: 'multimonth' | 'discount';
  planName?: string;
  payMonths?: number | null;
  benefitMonths?: number | null;
  fixedTotalPrice?: number | null;
  discountMode?: 'percent' | 'fixed' | null;
  discountValue?: number | null;
  durationMonths?: number | null;
  categoryLabel?: string;
  startsAt?: string | null;
  endsAt?: string | null;
  maxUses?: number | null;
  usesCount?: number;
  remainingUses?: number | null;
  pricing?: {
    kind: 'multimonth' | 'discount';
    payMonths?: number;
    benefitMonths?: number;
    regularMonthlyFee: number;
    totalCharge?: number;
    regularTotal?: number;
    discountedMonthly?: number;
    savings: number;
    effectiveMonthly?: number;
  };
};

type EnrollmentInfo = {
  academy: PublicAcademy;
  sedes: { id: number; name: string; address?: string }[];
  fees: PlanFees;
  inviteOnly?: boolean;
  invite?: InviteMeta;
  promotion?: PromotionMeta;
  groupQuotas?: {
    A?: GroupQuotaInfo;
    B?: GroupQuotaInfo;
  };
};

type Props = {
  apiUrl: string;
  onSuccessLogin?: (data: { token: string; student: Student; academy: PublicAcademy }) => void;
  onGoLogin: () => void;
};

const LA_SERENA_PLAN_OPTIONS: { id: string; label: string; desc: string; unit: string; badge?: string }[] = [
  {
    id: 'Plan Mensual Full',
    label: 'Plan Mensual Full',
    desc: 'Sin restricciones · Boxeo, Training, Cardio Boxing, Femenino y Combate',
    unit: ' / mes',
    badge: 'Sin restricciones',
  },
  {
    id: 'Boxeo Online',
    label: 'Boxeo Online',
    desc: 'Modalidad online · Precio de lanzamiento',
    unit: ' / mes',
    badge: 'Lanzamiento',
  },
  {
    id: 'Boxeo Femenino',
    label: 'Boxeo Femenino',
    desc: 'Exclusivo clases de Boxeo Femenino · Martes y Jueves 18:00 hrs',
    unit: ' / mes',
  },
  {
    id: 'Plan Clientas Antiguas',
    label: 'Plan Clientas Antiguas',
    desc: 'Exclusivo clases AM (09:00 a 11:00 hrs)',
    unit: ' / mes',
  },
  {
    id: 'Pase Diario',
    label: 'Pase Diario',
    desc: 'Válido por 1 clase a elección · Sin clase de prueba gratuita',
    unit: ' / clase',
  },
];

const PLAN_OPTIONS: { id: string; label: string }[] = [
  { id: '2', label: '2 clases por semana' },
  { id: '3', label: '3 clases por semana' },
  { id: '4', label: '4 clases por semana' },
  { id: 'Ilimitado', label: 'Plan Ilimitado' },
];

const BELT_OPTIONS: { id: Belt; label: string }[] = [
  { id: 'WHITE', label: 'Blanco (Principiante)' },
  { id: 'GRAY', label: 'Gris (Infantil)' },
  { id: 'BLUE', label: 'Azul' },
  { id: 'PURPLE', label: 'Morado' },
  { id: 'BROWN', label: 'Marrón' },
  { id: 'BLACK', label: 'Negro' },
];

const JUDO_BELT_OPTIONS: { id: Belt; label: string }[] = [
  { id: 'WHITE', label: 'Blanco (6º Kyu · Principiante)' },
  { id: 'YELLOW', label: 'Amarillo (5º Kyu)' },
  { id: 'ORANGE', label: 'Naranjo (4º Kyu)' },
  { id: 'GREEN', label: 'Verde (3º Kyu)' },
  { id: 'BLUE', label: 'Azul (2º Kyu)' },
  { id: 'BROWN', label: 'Marrón / Café (1º Kyu)' },
  { id: 'BLACK', label: 'Negro (Dan)' },
];

const clp = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });

function calcAge(iso: string): number | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  const now = new Date();
  let age = now.getFullYear() - y;
  const md = now.getMonth() + 1 - m;
  if (md < 0 || (md === 0 && now.getDate() < d)) age -= 1;
  return age;
}

export default function StudentSignup({ apiUrl, onSuccessLogin, onGoLogin }: Props) {
  const searchParams = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search)
    : null;
  const slugParam = searchParams?.get('slug') || searchParams?.get('preview') || '';
  const previewParam = searchParams?.get('preview') || '';
  const planParam = searchParams?.get('plan') || '';
  const inviteParam = (searchParams?.get('invite') || '').trim();
  const promoParam = (searchParams?.get('promo') || '').trim();
  const siteHomeHref = previewParam
    ? appPath(`/?preview=${encodeURIComponent(previewParam)}`)
    : appPath('/');

  const [info, setInfo] = useState<EnrollmentInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | ''>('');
  const [weight, setWeight] = useState('');
  const [discipline, setDiscipline] = useState('Jiu Jitsu');
  const [belt, setBelt] = useState<Belt>('WHITE');
  const [sedeId, setSedeId] = useState<string>('');
  const [plan, setPlan] = useState<string>('2');

  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [emergencyRelation, setEmergencyRelation] = useState('');
  const [allergies, setAllergies] = useState('');

  const [tutorName, setTutorName] = useState('');
  const [tutorPhone, setTutorPhone] = useState('');
  const [tutorEmail, setTutorEmail] = useState('');
  const [tutorRelation, setTutorRelation] = useState('');

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [familyOpen, setFamilyOpen] = useState(false);
  const [familyMembers, setFamilyMembers] = useState<FamilyDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [familyToken, setFamilyToken] = useState('');
  const [registeredStudents, setRegisteredStudents] = useState<Student[]>([]);
  const [doneData, setDoneData] = useState<{ token: string; student: Student; emailSent: boolean; linkedFamily?: boolean } | null>(null);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (slugParam) qs.set('slug', slugParam);
    if (inviteParam) qs.set('invite', inviteParam);
    if (promoParam) qs.set('promo', promoParam);
    const url = `${apiUrl}/api/public/enrollment-info${qs.toString() ? `?${qs.toString()}` : ''}`;
    fetch(url)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'No se pudo cargar la ficha de inscripción.');
        return data as EnrollmentInfo;
      })
      .then((data) => {
        const resolved = { ...data };
        if (promoParam && !resolved.promotion && isLocalhostRuntime()) {
          const localPromo = resolveLocalPublicPromotion(resolved.academy?.slug || slugParam, promoParam, resolved.fees);
          if (localPromo) {
            resolved.promotion = localPromo;
          }
        }
        setInfo(resolved);
        if (resolved.invite?.valid) {
          if (resolved.invite.inviteeName) setName((prev) => prev || resolved.invite!.inviteeName!);
          if (resolved.invite.inviteeEmail) setEmail((prev) => prev || resolved.invite!.inviteeEmail!);
          if (resolved.invite.inviteePhone) setPhone((prev) => prev || resolved.invite!.inviteePhone!);
          if (resolved.invite.planName) setPlan(resolved.invite.planName);
        }
        if (resolved.promotion?.valid && resolved.promotion.planName) {
          setPlan(resolved.promotion.planName);
        }
        if (data.academy?.name) {
          document.title = `Inscripción · ${data.academy.name}`;
        }
        if (data.academy?.logoUrl) {
          const favHref = academyLogoSrc(data.academy, apiUrl);
          if (favHref) {
            let iconEl = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
            if (!iconEl) {
              iconEl = document.createElement('link');
              iconEl.rel = 'icon';
              document.head.appendChild(iconEl);
            }
            iconEl.setAttribute('href', favHref);
            iconEl.removeAttribute('type');
            let appleEl = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
            if (!appleEl) {
              appleEl = document.createElement('link');
              appleEl.rel = 'apple-touch-icon';
              document.head.appendChild(appleEl);
            }
            appleEl.setAttribute('href', favHref);
          }
        }
        if (data.sedes?.length) {
          setSedeId(String(data.sedes[0].id));
        }
        setLoadError('');
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Error cargando inscripción.'))
      .finally(() => setLoading(false));
  }, [apiUrl, slugParam, inviteParam, promoParam]);

  const age = useMemo(() => calcAge(birthDate), [birthDate]);
  const cachedAcademy = useMemo(() => {
    const cached = readPublicCache<PublicAcademy>('academy');
    if (slugParam && cached?.slug?.toLowerCase() !== slugParam.toLowerCase()) return null;
    return cached;
  }, [slugParam]);
  const activeAcademy = info?.academy || cachedAcademy;

  const goAcademyLogin = () => {
    if (info?.academy?.slug) {
      saveMobileAcademy(info.academy);
    }
    onGoLogin();
  };
  const isMinor = age !== null && age < 18;
  const isComingSoon = activeAcademy?.siteMode === 'coming_soon';
  const hasOwnSite = Boolean(activeAcademy?.customDomain);
  const isTrueComingSoon = isComingSoon && hasOwnSite;
  const rawAccent = activeAcademy?.color || '#006970';
  const slugLower = String(activeAcademy?.slug || '').toLowerCase();
  const nameLower = String(activeAcademy?.name || '').toLowerCase();
  const isRanasFilial = slugLower.includes('ranas') && slugLower !== 'ranasjiujitsu';
  const isKodomo = slugLower.includes('kodomo') || slugLower.includes('judo');
  const isLaSerena = slugLower.includes('laserena') || slugLower.includes('boxeolaserena');
  const isDarkBrand = ['#dc2626', '#e11d24', '#c81e2b', '#b91c1c', '#991b1b', '#d91e18', '#09090b', '#000000', '#111111'].includes(rawAccent.toLowerCase())
    || slugLower.includes('northside')
    || slugLower.includes('navarrete')
    || isLaSerena
    || isRanasFilial
    || isKodomo;
  const isStrictNorthside = slugLower.includes('northside');
  const isBoxingAcademy = slugLower.includes('boxing') || slugLower.includes('navarrete') || isLaSerena || nameLower.includes('boxing') || nameLower.includes('boxeo');
  const accent = isLaSerena
    ? '#C81E2B'
    : (isDarkBrand && ['#dc2626', '#d91e18'].includes(rawAccent.toLowerCase()) ? '#B82626' : rawAccent);
  const academyName = activeAcademy?.name || 'la academia';
  const logoSrc = activeAcademy ? academyLogoSrc(activeAcademy, apiUrl) : '';
  const activeBeltOptions = isKodomo ? JUDO_BELT_OPTIONS : BELT_OPTIONS;

  const activePlanOptions = useMemo(() => {
    if (isLaSerena) {
      return LA_SERENA_PLAN_OPTIONS;
    }
    if (isRanasFilial) {
      return [
        { id: '2', label: 'Plan 2x Semana' },
        { id: '3', label: 'Plan 3x Semana' },
        { id: 'Ilimitado', label: 'Plan Full (Ilimitado)' },
      ];
    }
    if (isKodomo) {
      return [
        { id: '2', label: 'Mensualidad (Sin matrícula)' },
        { id: 'verano', label: 'Escuela de Verano (2 meses · 16 clases)' },
        { id: '1', label: 'Clase individual' },
      ];
    }
    return PLAN_OPTIONS;
  }, [isLaSerena, isRanasFilial, isKodomo]);

  useEffect(() => {
    if (isLaSerena) {
      const matched = LA_SERENA_PLAN_OPTIONS.find(
        (p) => p.id.toLowerCase() === planParam.trim().toLowerCase()
      );
      setPlan((prev) => {
        if (matched) return matched.id;
        if (LA_SERENA_PLAN_OPTIONS.some((p) => p.id === prev)) return prev;
        return 'Plan Mensual Full';
      });
    }
  }, [isLaSerena, planParam]);

  const feeGroup = isMinor ? info?.fees?.kids : info?.fees?.adults;
  const planPrices = useMemo(
    () => activePlanOptions.map((o) => feeGroup?.[o.id]).filter((p): p is number => typeof p === 'number' && p > 0),
    [activePlanOptions, feeGroup]
  );
  const isSinglePlan = planPrices.length > 0 && new Set(planPrices).size === 1;
  const singleMonthlyPrice = isSinglePlan ? planPrices[0] : (feeGroup?.['Ilimitado'] || feeGroup?.['2'] || 40000);

  const [selectedDisciplines, setSelectedDisciplines] = useState<('BJJ' | 'MMA')[]>([]);

  const strictDisciplineValue = selectedDisciplines.length === 2
    ? 'BJJ + MMA'
    : (selectedDisciplines[0] || '');
  const bothPromoPrice = 60000;
  const strictMonthlyTotal = selectedDisciplines.length === 2
    ? bothPromoPrice
    : (selectedDisciplines.length === 1 ? singleMonthlyPrice : 0);

  const toggleStrictDiscipline = (id: 'BJJ' | 'MMA') => {
    setSelectedDisciplines((prev) => {
      const next = prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id];
      const ordered: ('BJJ' | 'MMA')[] = [];
      if (next.includes('BJJ')) ordered.push('BJJ');
      if (next.includes('MMA')) ordered.push('MMA');
      return ordered;
    });
  };

  const kodomoGroup = useMemo(() => {
    if (!isKodomo || age === null) return null;
    if (age >= 5 && age <= 8) {
      const q = info?.groupQuotas?.A;
      return {
        groupKey: 'A' as const,
        code: 'Grupo A · Iniciación (5–8 años)',
        schedule: 'Martes y Jueves · 10:00 a 10:50 hrs (50 min)',
        inSummerRange: true,
        quota: q || null,
      };
    }
    if (age >= 9 && age <= 11) {
      const q = info?.groupQuotas?.B;
      return {
        groupKey: 'B' as const,
        code: 'Grupo B · Desarrollo (9–11 años)',
        schedule: 'Martes y Jueves · 11:00 a 12:00 hrs (60 min)',
        inSummerRange: true,
        quota: q || null,
      };
    }
    return {
      groupKey: null,
      code: 'Judo',
      schedule: 'Escuela de Verano Tomé Tatami es de 5 a 11 años (consulta horario con el Sensei)',
      inSummerRange: false,
      quota: null,
    };
  }, [isKodomo, age, info?.groupQuotas]);

  const isKodomoGroupFull = Boolean(isKodomo && plan !== '1' && kodomoGroup?.quota?.full);

  useEffect(() => {
    if (isStrictNorthside) {
      setDiscipline(strictDisciplineValue);
    } else if (isBoxingAcademy) {
      setDiscipline('Boxeo');
    } else if (isKodomo) {
      setDiscipline(kodomoGroup ? `Judo · ${kodomoGroup.code}` : 'Judo');
    }
  }, [isStrictNorthside, strictDisciplineValue, isBoxingAcademy, isKodomo, kodomoGroup]);

  const toggleFamilyDrawer = () => {
    if (!familyOpen) {
      if (familyMembers.length === 0) {
        setFamilyMembers([createEmptyFamily(isStrictNorthside ? (strictDisciplineValue || 'BJJ') : (isBoxingAcademy ? 'Boxeo' : discipline))]);
      }
      setFamilyOpen(true);
    } else {
      setFamilyOpen(false);
    }
  };

  const updateFamilyMember = (key: string, patch: Partial<FamilyDraft>) => {
    setFamilyMembers((prev) => prev.map((fm) => (fm.key === key ? { ...fm, ...patch } : fm)));
  };

  const removeFamilyMember = (key: string) => {
    setFamilyMembers((prev) => {
      const next = prev.filter((fm) => fm.key !== key);
      if (next.length === 0) setFamilyOpen(false);
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (isStrictNorthside && !strictDisciplineValue) {
      setSubmitError('Debes seleccionar al menos una disciplina (BJJ, MMA o ambas) antes de enviar tu registro.');
      return;
    }
    const activeFamily = familyOpen
      ? familyMembers.filter((fm) => fm.name.trim() || fm.birthDate.trim())
      : [];
    if (isStrictNorthside) {
      const missingDisc = activeFamily.find((fm) => !['BJJ', 'MMA', 'BJJ + MMA'].includes(fm.discipline));
      if (missingDisc) {
        setSubmitError(`Debes elegir la disciplina (BJJ, MMA o ambas) para ${missingDisc.name || 'el familiar agregado'}.`);
        return;
      }
    }
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (familyToken) headers.Authorization = `Bearer ${familyToken}`;
      const res = await fetch(`${apiUrl}/api/public/students/register`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          slug: info?.academy?.slug || slugParam || undefined,
          inviteToken: inviteParam || undefined,
          promoCode: info?.promotion?.valid ? (info.promotion.code || promoParam) : undefined,
          name,
          email,
          phone,
          password: password.trim() || undefined,
          birthDate,
          gender: gender || undefined,
          weight: weight ? Number(weight) : undefined,
          discipline: isBoxingAcademy ? 'Boxeo' : discipline,
          belt,
          sedeId: sedeId ? Number(sedeId) : undefined,
          plan: isStrictNorthside ? discipline : (isSinglePlan ? 'Mensualidad' : plan),
          emergencyName,
          emergencyPhone,
          emergencyRelation,
          allergies,
          tutorName,
          tutorPhone,
          tutorEmail,
          tutorRelation,
          termsAccepted,
          familyMembers: activeFamily.map((fm) => ({
            name: fm.name.trim(),
            birthDate: fm.birthDate,
            relation: fm.relation,
            gender: fm.gender || undefined,
            weight: fm.weight ? Number(fm.weight) : undefined,
            belt: fm.belt,
            allergies: fm.allergies,
            discipline: isStrictNorthside ? fm.discipline : (isBoxingAcademy ? 'Boxeo' : discipline),
            plan: isStrictNorthside ? fm.discipline : undefined,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo completar el registro.');
      const createdList: Student[] = Array.isArray(data.students) && data.students.length > 0
        ? data.students
        : [data.student];
      setFamilyToken(data.token || familyToken);
      setRegisteredStudents((prev) => [...prev, ...createdList]);
      setFamilyMembers([]);
      setFamilyOpen(false);
      setDoneData({ token: data.token, student: data.student, emailSent: !!data.emailSent, linkedFamily: !!data.linkedFamily });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Error de conexión al registrar perfil.');
    } finally {
      setSubmitting(false);
    }
  };

  const Nav = (
    <header className={`ss-nav${isDarkBrand ? ' is-dark' : ''}`}>
      <div className="ss-nav-inner">
        <div className="ss-brand">
          <img
            src={logoSrc}
            alt={academyName}
            style={(slugLower.includes('ranas') || isKodomo || isLaSerena)
              ? {
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  background: isLaSerena ? '#ffffff' : 'transparent',
                  border: `2px solid ${isKodomo ? '#D99B26' : (isLaSerena ? '#C81E2B' : '#05A86A')}`,
                }
              : undefined}
          />
          <div>
            <strong>{academyName}</strong>
            <span>{isLaSerena ? 'Espacio Eukaliptus · Sector La Florida, La Serena' : 'Creación de perfil de alumno'}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          {(hasOwnSite || Boolean(previewParam)) && (
            <a href={siteHomeHref} className="ss-btn-ghost">
              <ChevronLeft size={15} /> Sitio
            </a>
          )}
          {!isTrueComingSoon && (
            <button type="button" onClick={goAcademyLogin} className="ss-btn-ghost">
              Ya tengo cuenta
            </button>
          )}
        </div>
      </div>
    </header>
  );

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#040406',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.9rem',
          fontFamily: 'Outfit, system-ui, sans-serif',
          color: 'rgba(255,255,255,0.65)',
        }}
      >
        <span
          className="premium-spinner"
          style={{
            width: '28px',
            height: '28px',
            borderTopColor: isDarkBrand ? accent : '#B82626',
            borderRightColor: 'rgba(255,255,255,0.16)',
          }}
        />
        <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>Cargando formulario…</span>
      </div>
    );
  }

  const selfSignupDisabled = String(info?.academy?.slug || slugParam || '').toLowerCase() === 'ranasjiujitsu';
  if (selfSignupDisabled) {
    return (
      <div className="ss-page" style={{ ['--ss-accent' as string]: accent }}>
        {Nav}
        <main className="ss-shell">
          <div className="ss-card" style={{ textAlign: 'center', maxWidth: 520, margin: '2rem auto' }}>
            <h1 style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>Registro gestionado por el dojo</h1>
            <p style={{ opacity: 0.78, lineHeight: 1.6, marginBottom: '1.5rem' }}>
              En <strong>{academyName || 'Ranas Jiu-Jitsu'}</strong> la creación de perfiles de alumnos la realiza directamente la administración de la academia.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" onClick={onGoLogin} className="ss-btn-primary">
                Ir al acceso de alumnos
              </button>
              <a href={appPath('/')} className="ss-btn-ghost">
                Volver al sitio
              </a>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const activePromo = info?.promotion?.valid ? info.promotion : null;
  const promoBlocked = Boolean(promoParam && info?.promotion && !info.promotion.valid);
  const requiresInvite = Boolean(info?.inviteOnly || isLaSerena);
  const inviteStatusValue = info?.invite?.status || (inviteParam ? 'invalid' : 'missing');
  const inviteBlocked = !activePromo && (promoBlocked || (requiresInvite && (!inviteParam || (info?.invite ? !info.invite.valid : false))));
  if (inviteBlocked) {
    const pStatus = info?.promotion?.status;
    const gateTitle = promoBlocked
      ? (pStatus === 'exhausted'
          ? 'Cupos agotados para esta promoción'
          : pStatus === 'expired'
            ? 'Esta promoción ya finalizó'
            : pStatus === 'paused'
              ? 'Esta promoción está pausada'
              : pStatus === 'scheduled'
                ? 'Esta promoción aún no comienza'
                : 'Enlace de promoción no válido')
      : inviteStatusValue === 'used'
        ? 'Esta invitación ya fue utilizada'
        : inviteStatusValue === 'expired'
          ? 'Esta invitación expiró'
          : inviteStatusValue === 'revoked'
            ? 'Esta invitación fue cancelada'
            : 'Registro solo por invitación individual';
    const gateDesc = promoBlocked
      ? `El beneficio "${info?.promotion?.title || promoParam}" no se encuentra disponible en este momento. Consulta con ${academyName} por las promociones o cupos vigentes.`
      : inviteStatusValue === 'used'
        ? 'Tu ficha ya fue registrada con este enlace. Si ya tienes cuenta, puedes ingresar directamente al portal.'
        : inviteStatusValue === 'expired' || inviteStatusValue === 'revoked'
          ? `Solicita un nuevo enlace de invitación directamente a la administración de ${academyName}.`
          : `En ${academyName} el registro de alumnos se realiza mediante invitación individual o enlace de promoción vigente enviado por la entrenadora.`;
    return (
      <div className="ss-page" style={{ ['--ss-accent' as string]: accent }}>
        {Nav}
        <main className="ss-shell">
          <div className="ss-card" style={{ textAlign: 'center', maxWidth: 540, margin: '2rem auto', padding: '2.2rem 1.75rem' }}>
            <h1 style={{ fontSize: '1.5rem', margin: '0 0 0.75rem', color: '#0f172a' }}>{gateTitle}</h1>
            <p style={{ color: '#475569', lineHeight: 1.6, margin: '0 0 1.5rem' }}>{gateDesc}</p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" onClick={goAcademyLogin} className="ss-btn">
                Ir al portal de alumnos
              </button>
              {isLaSerena && (
                <a
                  href={`https://wa.me/56996159042?text=${encodeURIComponent('Hola Escuela de Boxeo La Serena, necesito una invitación de registro para el portal de alumnos.')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ss-btn-ghost"
                >
                  Solicitar por WhatsApp
                </a>
              )}
              <a href={siteHomeHref} className="ss-btn-ghost">
                Volver al sitio
              </a>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="ss-page" style={{ ['--ss-accent' as string]: accent }}>
        {Nav}
        <main className="ss-shell">
          <div className="ss-card">
            <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.4rem' }}>Formulario no disponible</h1>
            <div className="ss-error" style={{ marginTop: 0 }}>{loadError}</div>
          </div>
        </main>
      </div>
    );
  }

  if (doneData) {
    return (
      <div className="ss-page" style={{ ['--ss-accent' as string]: accent }}>
        {Nav}
        <main className="ss-shell" style={{ maxWidth: 640 }}>
          <div className="ss-card" style={{ textAlign: 'center', padding: '2.5rem 1.8rem' }}>
            <CheckCircle2 size={54} color={accent} style={{ margin: '0 auto 1rem' }} />
            <h1 style={{ margin: '0 0 0.6rem', fontSize: '1.7rem' }}>
              {isTrueComingSoon ? `¡Registro recibido en ${academyName}!` : `¡Perfil creado en ${academyName}!`}
            </h1>
            <p style={{ color: '#475569', lineHeight: 1.55, margin: '0 0 1.4rem' }}>
              Hola <strong>{doneData.student.name}</strong>, tus datos quedaron guardados correctamente en la academia.
              {doneData.emailSent ? ' Te enviamos tus datos de respaldo al correo.' : ''}
              {isTrueComingSoon ? ' Cuando habilitemos el sitio oficial podrás ingresar a tu perfil con este correo.' : ''}
            </p>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: '1rem 1.2rem', textAlign: 'left', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
              <div><strong>ID Alumno:</strong> <code>{doneData.student.id}</code></div>
              <div style={{ marginTop: 4 }}><strong>Correo de acceso:</strong> <code>{doneData.student.email}</code></div>
              <div style={{ marginTop: 4 }}><strong>Plan elegido:</strong> {doneData.student.plan} ({doneData.student.monthlyFee ? `$${clp.format(doneData.student.monthlyFee)} / mes` : 'Por confirmar'})</div>
              {doneData.student.ficha?.pendingPromo && (
                <div style={{ marginTop: 8, padding: '0.65rem 0.85rem', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontWeight: 700, fontSize: '0.84rem', lineHeight: 1.45 }}>
                  Promoción reservada: <strong>{doneData.student.ficha.pendingPromo.title}</strong> · Al pagar <strong>${clp.format(doneData.student.ficha.pendingPromo.totalCharge)}</strong> en tu portal se activan automáticamente <strong>{doneData.student.ficha.pendingPromo.benefitMonths} meses completos</strong>.
                </div>
              )}
              {doneData.student.ficha?.appliedPromo && (
                <div style={{ marginTop: 8, padding: '0.65rem 0.85rem', borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontWeight: 700, fontSize: '0.84rem', lineHeight: 1.45 }}>
                  Convenio aplicado: <strong>{doneData.student.ficha.appliedPromo.title}</strong> · Tu mensualidad quedó en <strong>${clp.format(doneData.student.monthlyFee || 0)} / mes</strong>.
                </div>
              )}
              {doneData.student.isPaid && (
                <div style={{ marginTop: 8, padding: '0.55rem 0.75rem', borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontWeight: 700, fontSize: '0.84rem' }}>
                  Mensualidad de este mes: Al día hasta el 1 de enero de 2027.
                </div>
              )}
              {registeredStudents.length > 1 && (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                  <strong>Perfiles en este grupo familiar ({registeredStudents.length}):</strong>
                  <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                    {registeredStudents.map((st) => (
                      <li key={st.id}>{st.name} (<code>{st.id}</code>)</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ss-btn-ghost"
                onClick={() => {
                  setName('');
                  setBirthDate('');
                  setGender('');
                  setWeight('');
                  setAllergies('');
                  setTermsAccepted(false);
                  setSubmitError('');
                  setDoneData(null);
                }}
              >
                <UserPlus size={15} /> Inscribir otro hijo / familiar
              </button>
              {isTrueComingSoon ? (
                <a href={siteHomeHref} className="ss-btn" style={{ textDecoration: 'none' }}>
                  Volver al inicio
                </a>
              ) : onSuccessLogin && info?.academy ? (
                <button
                  type="button"
                  className="ss-btn"
                  onClick={() => onSuccessLogin({ token: doneData.token, student: doneData.student, academy: info.academy })}
                >
                  Entrar a mi portal →
                </button>
              ) : (
                <button type="button" className="ss-btn" onClick={goAcademyLogin}>
                  Ir al acceso →
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="ss-page" style={{ ['--ss-accent' as string]: accent }}>
      {Nav}
      <main className="ss-shell">
        <div className="ss-hero">
          <div className="ss-kicker">{academyName}</div>
          <h1>{activePromo ? activePromo.title : 'Crea tu perfil de alumno'}</h1>
          {activePromo && (
            <div
              style={{
                marginTop: '0.75rem',
                marginBottom: '0.6rem',
                padding: '0.85rem 1rem',
                borderRadius: 14,
                background: isDarkBrand ? 'rgba(200, 30, 43, 0.14)' : '#ecfdf5',
                border: isDarkBrand ? '1.5px solid rgba(200, 30, 43, 0.45)' : '1.5px solid #6ee7b7',
                color: isDarkBrand ? '#f8fafc' : '#065f46',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 900, letterSpacing: '0.08em', textTransform: 'uppercase', color: isDarkBrand ? '#fca5a5' : '#047857' }}>
                  {activePromo.promoType === 'multimonth'
                    ? `PROMO ${activePromo.benefitMonths}x${activePromo.payMonths}`
                    : (activePromo.categoryLabel || 'CONVENIO')}
                  {activePromo.remainingUses != null ? ` · ${activePromo.remainingUses} cupos` : ''}
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, marginTop: 2 }}>
                  {activePromo.promoType === 'multimonth' && activePromo.pricing
                    ? `Paga $${clp.format(activePromo.pricing.totalCharge || 0)} · Entrena ${activePromo.benefitMonths} meses`
                    : activePromo.discountMode === 'fixed'
                      ? `$${clp.format(activePromo.discountValue || 0)} OFF mensual`
                      : `${activePromo.discountValue || 0}% OFF mensual`}
                </div>
              </div>
              {activePromo.promoType === 'multimonth' && activePromo.pricing && activePromo.pricing.savings > 0 && (
                <span style={{ fontSize: '0.78rem', fontWeight: 900, padding: '0.28rem 0.65rem', borderRadius: 999, background: isDarkBrand ? 'rgba(34, 197, 94, 0.18)' : '#d1fae5', color: isDarkBrand ? '#4ade80' : '#047857' }}>
                  Ahorras ${clp.format(activePromo.pricing.savings)}
                </span>
              )}
            </div>
          )}
          {info?.invite?.valid && (
            <div className="ss-club-note" style={{ marginTop: '0.75rem', marginBottom: '0.75rem' }}>
              <strong>Invitación individual verificada{info.invite.inviteeName ? ` para ${info.invite.inviteeName}` : ''}.</strong>{' '}
              Completa tus datos una sola vez para activar tu acceso al portal de {academyName}.
              {info.invite.billingStartDate ? (
                <>
                  {' '}Inicio de cobro asignado: <strong>{info.invite.billingStartDate.split('-').reverse().join('/')}</strong>.
                </>
              ) : null}
            </div>
          )}
          {!activePromo && (
            <p>
              Completa tus datos una sola vez para quedar registrado en {academyName}, reservar clases, llevar tu asistencia y gestionar tus pagos.
              {' '}Si eres apoderado con más de un hijo en la academia, usa el mismo correo y contraseña para vincular el grupo familiar.
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <section className="ss-card">
            <h2 className="ss-card-title"><span className="ss-step">1</span> Datos personales y acceso</h2>
            <div className="ss-grid">
              <div className="ss-field">
                <label className="ss-label">Nombre completo *</label>
                <input required className="ss-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre y apellido" />
              </div>
              <div className="ss-field">
                <label className="ss-label">Correo electrónico (será tu usuario) *</label>
                <input required type="email" className="ss-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nombre@ejemplo.com" />
              </div>
              <div className="ss-field">
                <label className="ss-label">Teléfono / WhatsApp *</label>
                <input required className="ss-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+56 9 1234 5678" />
              </div>
              <div className="ss-field">
                <label className="ss-label">Crea tu contraseña (mín. 4 caracteres)</label>
                <input type="password" minLength={4} className="ss-input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Si lo dejas vacío se autogenera" />
              </div>
              <div className="ss-field">
                <label className="ss-label">Fecha de nacimiento *</label>
                <input required type="date" className="ss-input" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
                {kodomoGroup && (
                  <div
                    style={{
                      marginTop: '0.45rem',
                      padding: '0.55rem 0.75rem',
                      borderRadius: '10px',
                      background: kodomoGroup.quota?.full
                        ? 'rgba(239, 68, 68, 0.1)'
                        : (kodomoGroup.inSummerRange ? 'rgba(217, 155, 38, 0.14)' : 'rgba(148, 163, 184, 0.14)'),
                      border: `1px solid ${kodomoGroup.quota?.full
                        ? 'rgba(239, 68, 68, 0.45)'
                        : (kodomoGroup.inSummerRange ? 'rgba(217, 155, 38, 0.45)' : 'rgba(148, 163, 184, 0.35)')}`,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: kodomoGroup.quota?.full
                        ? '#b91c1c'
                        : (kodomoGroup.inSummerRange ? '#92610a' : '#475569'),
                    }}
                  >
                    <div>{kodomoGroup.code} ({age} años)</div>
                    <div style={{ fontSize: '0.72rem', opacity: 0.88, marginTop: '2px' }}>{kodomoGroup.schedule}</div>
                    {kodomoGroup.quota && (
                      <div style={{ fontSize: '0.72rem', marginTop: '4px', fontWeight: 800 }}>
                        {kodomoGroup.quota.full
                          ? `Cupos completos (${kodomoGroup.quota.used}/${kodomoGroup.quota.capacity} confirmados). Escríbenos por WhatsApp para lista de espera.`
                          : `${kodomoGroup.quota.available} de ${kodomoGroup.quota.capacity} cupos disponibles · Se reserva en Martes y Jueves al confirmar el pago.`}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="ss-field">
                <label className="ss-label">{isBoxingAcademy || isKodomo ? 'Género' : 'Género (para categorías)'}</label>
                <select className="ss-select" value={gender} onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE' | '')}>
                  <option value="">Seleccionar…</option>
                  <option value="MALE">Masculino</option>
                  <option value="FEMALE">Femenino</option>
                </select>
              </div>
              <div className="ss-field">
                <label className="ss-label">Peso aprox. (kg)</label>
                <input type="number" min={15} max={250} step="0.5" className="ss-input" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Ej: 75" />
              </div>
              {!isStrictNorthside && !isBoxingAcademy && !isKodomo && (
                <div className="ss-field">
                  <label className="ss-label">Disciplina principal</label>
                  <input className="ss-input" value={discipline} onChange={(e) => setDiscipline(e.target.value)} placeholder="Jiu Jitsu, MMA, Kickboxing..." />
                </div>
              )}
              {!isBoxingAcademy && (
                <div className="ss-field">
                  <label className="ss-label">Cinturón / Grado actual</label>
                  <select className="ss-select" value={belt} onChange={(e) => setBelt(e.target.value as Belt)}>
                    {activeBeltOptions.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                  </select>
                </div>
              )}
            </div>
          </section>

          <section className="ss-card">
            <h2 className="ss-card-title">
              <span className="ss-step">2</span>{' '}
              {isStrictNorthside
                ? 'Selecciona tu disciplina y horarios *'
                : (isSinglePlan ? 'Valor de mensualidad' : 'Sede y plan mensual')}
            </h2>
            {(info?.sedes?.length || 0) > 1 && (
              <div className="ss-field" style={{ marginBottom: '1rem' }}>
                <label className="ss-label">Sede donde entrenas *</label>
                <select className="ss-select" value={sedeId} onChange={(e) => setSedeId(e.target.value)}>
                  {info?.sedes.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}{s.address ? ` — ${s.address}` : ''}</option>
                  ))}
                </select>
              </div>
            )}
            {isStrictNorthside ? (
              <>
                <p style={{ margin: '0 0 1rem', fontSize: '0.86rem', color: '#475569', lineHeight: 1.5 }}>
                  Selecciona <strong>BJJ</strong> (<strong>${clp.format(singleMonthlyPrice)} / mes</strong>), <strong>MMA</strong> (<strong>${clp.format(singleMonthlyPrice)} / mes</strong>) o <strong>ambas disciplinas en promoción por ${clp.format(bothPromoPrice)} / mes</strong>.
                </p>
                <div className="ss-disciplines">
                  {NORTHSIDE_DISCIPLINES.map((disc) => {
                    const selected = selectedDisciplines.includes(disc.id);
                    return (
                      <button
                        type="button"
                        key={disc.id}
                        onClick={() => toggleStrictDiscipline(disc.id)}
                        className={`ss-disc-card${selected ? ' is-selected' : ''}`}
                      >
                        <div className="ss-disc-head">
                          <div>
                            <span className="ss-disc-tag">{disc.subtitle}</span>
                            <div className="ss-disc-name">{disc.label}</div>
                          </div>
                          <div className="ss-disc-price">
                            <strong>${clp.format(singleMonthlyPrice)}</strong>
                            <span>/ mes</span>
                          </div>
                        </div>
                        <div className="ss-disc-schedule">
                          <div className="ss-disc-schedule-title">Horarios definidos</div>
                          {disc.schedule.map((row) => (
                            <div key={`${disc.id}-${row.day}`} className="ss-disc-row">
                              <b>{row.day}</b>
                              <span>{row.time} · {row.detail}</span>
                            </div>
                          ))}
                        </div>
                        <div className="ss-disc-check">
                          {selected ? '✓ Seleccionada (toca para quitar)' : 'Tocar para seleccionar'}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {strictMonthlyTotal > 0 && (
                  <div className="ss-single-fee" style={{ marginTop: '1rem' }}>
                    <div>
                      <div className="ss-single-fee-label">Resumen mensual titular</div>
                      <div className="ss-single-fee-title">
                        {selectedDisciplines.length === 2 ? 'Promoción Ambas Disciplinas (BJJ + MMA)' : `Disciplina: ${strictDisciplineValue}`}
                      </div>
                    </div>
                    <div className="ss-single-fee-price">
                      ${clp.format(strictMonthlyTotal)} <small>/ mes</small>
                    </div>
                  </div>
                )}
              </>
            ) : isSinglePlan && singleMonthlyPrice ? (
              <div className="ss-single-fee">
                <div>
                  <div className="ss-single-fee-label">Mensualidad {academyName}</div>
                  <div className="ss-single-fee-title">{isBoxingAcademy ? 'Boxeo · Plan único mensual' : 'Plan único mensual'}</div>
                  <div className="ss-single-fee-note">
                    Valor referencial de la mantención mensual por alumno. No se realiza ningún cobro en este formulario.
                  </div>
                </div>
                <div className="ss-single-fee-price">
                  ${clp.format(singleMonthlyPrice)} <small>/ mes</small>
                </div>
              </div>
            ) : (
              <>
                <div className="ss-plans">
                  {activePlanOptions.map((opt) => {
                    const price = feeGroup?.[opt.id];
                    const lockedByPromo = Boolean(activePromo?.planName && activePromo.planName !== opt.id);
                    const selected = plan === opt.id;
                    const optMeta = opt as { id: string; label: string; desc?: string; unit?: string; badge?: string };
                    const unitLabel = optMeta.unit
                      ? optMeta.unit
                      : (isKodomo
                        ? (opt.id === 'verano' ? ' · 2 meses (16 clases)' : (opt.id === '1' ? ' · por clase' : ' / mes · cada 30 días'))
                        : ' / mes');
                    let promoPriceText: string | null = null;
                    if (activePromo && !lockedByPromo && price) {
                      if (activePromo.promoType === 'multimonth') {
                        const pm = activePromo.payMonths || 2;
                        const bm = activePromo.benefitMonths || 3;
                        const tot = activePromo.fixedTotalPrice && activePromo.fixedTotalPrice > 0 ? activePromo.fixedTotalPrice : Math.round(price * pm);
                        promoPriceText = `$${clp.format(tot)} total · ${bm} meses`;
                      } else {
                        const disc = activePromo.discountMode === 'fixed'
                          ? Math.max(0, Math.round(price - (activePromo.discountValue || 0)))
                          : Math.max(0, Math.round(price * (1 - (activePromo.discountValue || 0) / 100)));
                        promoPriceText = `$${clp.format(disc)}${unitLabel}`;
                      }
                    }
                    return (
                      <button
                        type="button"
                        key={opt.id}
                        disabled={lockedByPromo}
                        onClick={() => !lockedByPromo && setPlan(opt.id)}
                        className={`ss-plan-opt${selected ? ' is-selected' : ''}`}
                        style={lockedByPromo ? { opacity: 0.42, cursor: 'not-allowed' } : undefined}
                      >
                        {activePromo && !lockedByPromo ? (
                          <em className="ss-plan-tag">
                            {activePromo.promoType === 'multimonth'
                              ? `Promo ${activePromo.benefitMonths}x${activePromo.payMonths}`
                              : (activePromo.categoryLabel || 'Convenio')}
                          </em>
                        ) : (
                          optMeta.badge && <em className="ss-plan-tag">{optMeta.badge}</em>
                        )}
                        <strong>{opt.label}</strong>
                        {promoPriceText ? (
                          <span>
                            <s style={{ opacity: 0.55, marginRight: 6 }}>${clp.format(price!)}</s>
                            {promoPriceText}
                          </span>
                        ) : (
                          <span>{price ? `$${clp.format(price)}${unitLabel}` : 'Consultar valor'}</span>
                        )}
                        {optMeta.desc && <small className="ss-plan-desc">{optMeta.desc}</small>}
                      </button>
                    );
                  })}
                </div>
                {isLaSerena && (
                  <div className="ss-club-note">
                    <strong>Condiciones Escuela de Boxeo La Serena:</strong> Sin costo de matrícula · Vigencia de 1 mes a partir de tu fecha de contratación · Pagos online vía Mercado Pago (comisión asumida por el alumno), transferencia bancaria o efectivo en Espacio Eukaliptus, Sector La Florida.
                  </div>
                )}
              </>
            )}
          </section>

          <section className="ss-card">
            <button
              type="button"
              className="ss-family-toggle"
              onClick={toggleFamilyDrawer}
              aria-expanded={familyOpen}
            >
              <div className="ss-family-toggle-left">
                <span className="ss-step"><Users size={14} /></span>
                <div>
                  <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#0f172a' }}>
                    ¿Inscribes también a tus hijos o familiares?
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: 2 }}>
                    Quedarán vinculados a tu mismo correo para gestionar registro y pagos juntos.
                  </div>
                </div>
              </div>
              <span className="ss-family-badge">
                <UserPlus size={14} /> Agregar familiar
                {familyOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </span>
            </button>

            {familyOpen && (
              <div className="ss-family-drawer">
                {familyMembers.map((fm, idx) => {
                  const fmAge = calcAge(fm.birthDate);
                  return (
                    <div key={fm.key} className="ss-family-item">
                      <div className="ss-family-item-head">
                        <strong>
                          Familiar #{idx + 1}
                          {fmAge !== null ? ` · ${fmAge} años` : ''}
                        </strong>
                        <button
                          type="button"
                          className="ss-family-remove"
                          onClick={() => removeFamilyMember(fm.key)}
                        >
                          <Trash2 size={13} /> Quitar
                        </button>
                      </div>
                      <div className="ss-grid">
                        <div className="ss-field">
                          <label className="ss-label">Nombre completo *</label>
                          <input
                            required={familyOpen}
                            className="ss-input"
                            value={fm.name}
                            onChange={(e) => updateFamilyMember(fm.key, { name: e.target.value })}
                            placeholder="Nombre y apellido del familiar"
                          />
                        </div>
                        <div className="ss-field">
                          <label className="ss-label">Fecha de nacimiento *</label>
                          <input
                            required={familyOpen}
                            type="date"
                            className="ss-input"
                            value={fm.birthDate}
                            onChange={(e) => updateFamilyMember(fm.key, { birthDate: e.target.value })}
                          />
                        </div>
                        <div className="ss-field">
                          <label className="ss-label">Parentesco</label>
                          <select
                            className="ss-select"
                            value={fm.relation}
                            onChange={(e) => updateFamilyMember(fm.key, { relation: e.target.value })}
                          >
                            <option value="Hijo/a">Hijo / Hija</option>
                            <option value="Hermano/a">Hermano / Hermana</option>
                            <option value="Pareja">Pareja</option>
                            <option value="Otro familiar">Otro familiar</option>
                          </select>
                        </div>
                        <div className="ss-field">
                          <label className="ss-label">Género</label>
                          <select
                            className="ss-select"
                            value={fm.gender}
                            onChange={(e) => updateFamilyMember(fm.key, { gender: e.target.value as 'MALE' | 'FEMALE' | '' })}
                          >
                            <option value="">Seleccionar…</option>
                            <option value="MALE">Masculino</option>
                            <option value="FEMALE">Femenino</option>
                          </select>
                        </div>
                        <div className="ss-field">
                          <label className="ss-label">Peso aprox. (kg)</label>
                          <input
                            type="number"
                            min={10}
                            max={250}
                            step="0.5"
                            className="ss-input"
                            value={fm.weight}
                            onChange={(e) => updateFamilyMember(fm.key, { weight: e.target.value })}
                            placeholder="Ej: 38"
                          />
                        </div>
                        {isStrictNorthside && (
                          <div className="ss-field">
                            <label className="ss-label">Disciplina *</label>
                            <select
                              required={familyOpen}
                              className="ss-select"
                              value={fm.discipline}
                              onChange={(e) => updateFamilyMember(fm.key, { discipline: e.target.value })}
                            >
                              <option value="">Seleccionar disciplina…</option>
                              <option value="BJJ">BJJ — Brazilian Jiu-Jitsu (${clp.format(singleMonthlyPrice)} / mes)</option>
                              <option value="MMA">MMA (${clp.format(singleMonthlyPrice)} / mes)</option>
                              <option value="BJJ + MMA">Ambas — BJJ + MMA (Promoción ${clp.format(bothPromoPrice)} / mes)</option>
                            </select>
                          </div>
                        )}
                        {!isBoxingAcademy && (
                          <div className="ss-field">
                            <label className="ss-label">Cinturón / Grado actual</label>
                            <select
                              className="ss-select"
                              value={fm.belt}
                              onChange={(e) => updateFamilyMember(fm.key, { belt: e.target.value as Belt })}
                            >
                              {activeBeltOptions.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                            </select>
                          </div>
                        )}
                        <div className="ss-field" style={{ gridColumn: '1 / -1' }}>
                          <label className="ss-label">Alergias / lesiones o condición médica</label>
                          <input
                            className="ss-input"
                            value={fm.allergies}
                            onChange={(e) => updateFamilyMember(fm.key, { allergies: e.target.value })}
                            placeholder="Ninguna / detallar"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {familyMembers.length < 6 && (
                  <button
                    type="button"
                    className="ss-family-add-btn"
                    onClick={() => setFamilyMembers((prev) => [...prev, createEmptyFamily(isStrictNorthside ? (discipline === 'MMA' ? 'MMA' : 'BJJ') : discipline)])}
                  >
                    <Plus size={15} /> Agregar otro familiar
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="ss-card">
            <h2 className="ss-card-title"><span className="ss-step">3</span> Contacto de emergencia y salud</h2>
            <div className="ss-grid">
              <div className="ss-field">
                <label className="ss-label">Contacto de emergencia</label>
                <input className="ss-input" value={emergencyName} onChange={(e) => setEmergencyName(e.target.value)} placeholder="Nombre completo" />
              </div>
              <div className="ss-field">
                <label className="ss-label">Teléfono de emergencia</label>
                <input className="ss-input" value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} placeholder="+56 9 ..." />
              </div>
              <div className="ss-field">
                <label className="ss-label">Parentesco</label>
                <input className="ss-input" value={emergencyRelation} onChange={(e) => setEmergencyRelation(e.target.value)} placeholder="Madre, pareja, amigo..." />
              </div>
              <div className="ss-field">
                <label className="ss-label">Alergias / lesiones o condición médica</label>
                <input className="ss-input" value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="Ninguna / detallar" />
              </div>
            </div>

            {isMinor && (
              <div style={{ marginTop: '1.2rem', paddingTop: '1.1rem', borderTop: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: accent, marginBottom: '0.75rem' }}>
                  Datos obligatorios de apoderado / tutor (alumno menor de 18 años)
                </div>
                <div className="ss-grid">
                  <div className="ss-field">
                    <label className="ss-label">Nombre del apoderado *</label>
                    <input required={isMinor} className="ss-input" value={tutorName} onChange={(e) => setTutorName(e.target.value)} />
                  </div>
                  <div className="ss-field">
                    <label className="ss-label">Teléfono del apoderado *</label>
                    <input required={isMinor} className="ss-input" value={tutorPhone} onChange={(e) => setTutorPhone(e.target.value)} />
                  </div>
                  <div className="ss-field">
                    <label className="ss-label">Correo del apoderado</label>
                    <input type="email" className="ss-input" value={tutorEmail} onChange={(e) => setTutorEmail(e.target.value)} />
                  </div>
                  <div className="ss-field">
                    <label className="ss-label">Relación</label>
                    <input className="ss-input" value={tutorRelation} onChange={(e) => setTutorRelation(e.target.value)} placeholder="Padre / Madre / Tutor" />
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="ss-card">
            <h2 className="ss-card-title"><span className="ss-step">4</span> Liberación de responsabilidad</h2>
            <div className="ss-terms-box">
              {`LIBERACIÓN DE RESPONSABILIDAD — ${academyName.toUpperCase()}

A través de este documento acepto y libero de toda responsabilidad a ${academyName}, a sus representantes, asociados, recinto que albergue actividades y/o sponsors, ante accidentes que generen lesiones y/o enfermedades como resultado de mi participación en entrenamientos, competencias y actividades propias de la organización.

Declaro que:
1. He leído y acepto las condiciones de participación y reglamento de ${academyName}.
2. Entiendo que la práctica deportiva incluye riesgo de lesiones físicas.
3. Informé cualquier condición médica relevante en mi ficha y cuento con cobertura médica.
4. Autorizo primeros auxilios básicos y derivación asistencial en caso de accidente, informando a mi contacto de emergencia o apoderado.`}
            </div>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600, color: '#0f172a' }}>
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                style={{ width: 18, height: 18, marginTop: 2, accentColor: accent }}
              />
              <span>He leído y acepto los términos y liberación de responsabilidad de {academyName}.</span>
            </label>
          </section>

          {isKodomoGroupFull && (
            <div className="ss-error">
              Los cupos confirmados para {kodomoGroup?.code} ya están completos (12/12). Puedes elegir Clase individual o consultar lista de espera por WhatsApp al +56 9 3423 2823.
            </div>
          )}

          {submitError && <div className="ss-error">{submitError}</div>}

          <div style={{ marginTop: '1.25rem' }}>
            <button type="submit" disabled={submitting || isKodomoGroupFull} className="ss-btn" style={{ width: '100%' }}>
              <UserPlus size={18} />
              {submitting ? 'Creando perfil…' : (isKodomoGroupFull ? 'Grupo completo (12/12)' : 'Crear mi perfil de alumno')}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
