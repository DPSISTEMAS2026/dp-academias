export type AcademyDisciplineKind = 'bjj' | 'mma_bjj' | 'boxing' | 'judo';

export type AcademyDisciplineProfile = {
  kind: AcademyDisciplineKind;
  usesBelts: boolean;
  usesIBJJF: boolean;
  defaultDiscipline: string;
  disciplineOptions: string[];
  videoPlaceholder: string;
  productHint: string;
};

export function getAcademyDiscipline(academySlug?: string | null): AcademyDisciplineProfile {
  const slug = String(academySlug || '').trim().toLowerCase();

  if (slug === 'boxingclubnavarrete' || slug === 'escueladeboxeolaserena' || slug.includes('boxeo') || slug.includes('boxing')) {
    return {
      kind: 'boxing',
      usesBelts: false,
      usesIBJJF: false,
      defaultDiscipline: 'Boxeo',
      disciplineOptions: ['Boxeo', 'Cardio Boxing', 'Boxeo Femenino', 'Preparación Física', 'Sparring / Combate'],
      videoPlaceholder: 'Guardia básica y jab-cross',
      productHint: 'guantes, vendas, poleras o equipamiento',
    };
  }

  if (slug.includes('kodomo') || slug.includes('judo')) {
    return {
      kind: 'judo',
      usesBelts: true,
      usesIBJJF: false,
      defaultDiscipline: 'Judo',
      disciplineOptions: ['Judo', 'Ukemi / Caídas', 'Nage-Waza', 'Ne-Waza', 'Preparación Física'],
      videoPlaceholder: 'O-goshi y ukemi básico',
      productHint: 'judogis, cinturones, poleras o equipamiento',
    };
  }

  if (slug === 'northsidefightclub') {
    return {
      kind: 'mma_bjj',
      usesBelts: true,
      usesIBJJF: true,
      defaultDiscipline: 'BJJ / MMA',
      disciplineOptions: ['BJJ', 'MMA', 'Kickboxing', 'Preparación Física'],
      videoPlaceholder: 'Armbar desde guardia',
      productHint: 'rashguards, kimonos, guantes, poleras o equipamiento',
    };
  }

  return {
    kind: 'bjj',
    usesBelts: true,
    usesIBJJF: true,
    defaultDiscipline: 'Jiu-Jitsu',
    disciplineOptions: ['Jiu-Jitsu', 'No-Gi', 'Preparación Física', 'Defensa Personal'],
    videoPlaceholder: 'Armbar desde guardia',
    productHint: 'rashguards, kimonos, poleras o equipamiento',
  };
}
