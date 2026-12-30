---
description: Mapa maestro, arquitectura multi-academia, infraestructura y reglas de trabajo de DP Academias.
---

# DP Academias — Contexto Maestro del Proyecto

Plataforma multi-academia (web, PWA y móvil Capacitor/Android) operada por **DP Sistemas y Automatizaciones SpA** (Diego Díaz Araya).

- **Hub producción (frontend):** `https://academias.dpsistemas.cl` (Netlify, team `d-diazaraya19`)
- **API producción (backend):** `https://dp-academias.onrender.com` (Render, servicio `srv-da2isl8n74is7383g8k0`)
- **Base de datos:** Supabase PostgreSQL (proyecto `ydbefwfqkimznydpybss`)
- **Repositorio Git:** `DPSISTEMAS2026/dp-academias` (rama `main`)

---

## 1. Documentos de Contexto Bajo Demanda (leer solo cuando aplique)

- **`docs/ESTADO_ACTUAL.md`**: Estado vivo del proyecto, trabajo local sin pushear y pendientes actuales. **Leer al iniciar una sesión nueva para retomar trabajo en curso y actualizarlo al cerrar bloques importantes.**
- **`docs/alliance-pago-automatico.md`**: Especificación de planes 2026, pago automático (PAT/Klap) y arquitectura aislada de Alliance Providencia. Leer solo al trabajar en Alliance.
- **Skill `.agents/skills/ops-academias/SKILL.md`**: Consultas rápidas de mantención (resumen de academias, alumnos nuevos/pendientes, pagos MP y salud de producción) en 1 paso.

---

## 2. Arquitectura y Archivos Clave

```text
dp-academias/
├── client/                         # React 19 + Vite 7 + TypeScript + Capacitor 8
│   ├── src/
│   │   ├── App.tsx                 # Panel principal, login, routing y módulos (~6.8k líneas — leer por rangos)
│   │   ├── ProductLanding.{tsx,css}# Landing comercial de academias.dpsistemas.cl
│   │   ├── StudentSignup.{tsx,css} # Formulario público /registro multi-academia
│   │   ├── StudentFile.{tsx,css}   # Ficha individual de alumno
│   │   ├── PaymentsPanel.{tsx,css} # Finanzas estándar (Mercado Pago + manuales)
│   │   ├── AttendancePanel.{tsx,css}, SchedulePanel.{tsx,css}, GradesPanel.{tsx,css}, EventsPanel.{tsx,css}, LibraryPanel.{tsx,css}
│   │   ├── InternalClicks.tsx      # Panel /interno (métricas y Partner MP)
│   │   ├── tenant.ts / brand.ts / companySite.ts / founderPlan.ts
│   │   └── academies/              # Sitios y módulos 100% aislados por academia (React.lazy)
│   │       ├── index.ts            # Registro slug -> componente custom
│   │       ├── allianceprovidencia/# AllianceAutoPayPanel, AlliancePosPanel, AllianceStudentBillingModal, alliancePlans
│   │       ├── boxingclubnavarrete/# NavarreteSite.{tsx,css}
│   │       ├── escueladeboxeolaserena/ # LaSerenaSite.{tsx,css}
│   │       ├── kodomosensei/       # KodomoSite.{tsx,css}
│   │       ├── northsidefightclub/ # NorthsideSite.{tsx,css}
│   │       └── ranasjiujitsu/      # RanasSite.{tsx,css}
│   └── public/academies/<slug>/    # Assets públicos por academia
├── server/
│   ├── index.js                    # Express API monolítica (~5.7k líneas — leer por rangos)
│   ├── tenantAuth.js               # JWT, sesiones y aislamiento por academia/sede
│   ├── mercadopagoOAuth.js         # OAuth 1-clic de Mercado Pago + Integrator ID DP Sistemas
│   ├── r2.js / instagram.js / ibjjf.js / ensure_*.js
├── apps/ranapp/                    # Proyecto Android dedicado Ranapp (multi-filial Ranas)
├── supabase/                       # SQL base (schema.sql, tenants.sql, academy_media.sql, seed.sql)
├── docs/                           # Documentación viva del proyecto
└── referencias/                    # Fotos, ZIPs y videos de referencia (ignorado en Git)
```

---

## 3. Academias Activas (Supabase `academias` / `sedes`)

| ID | Slug | Academia | Dominio custom | `site_mode` | Sedes (`id:nombre`) | Carpeta custom |
|---:|---|---|---|---|---|---|
| 1 | `dpdemo` | Academia DPDEMO | — | `landing` | `1:Centro, 2:Norte, 3:Sur` | — (demo pública) |
| 3 | `northsidefightclub` | Northside Fight Club | `northsidefightclub.cl` | `custom` | `5:Sede Principal` | `academies/northsidefightclub/` |
| 4 | `ranasjiujitsu` | Ranas Jiu-Jitsu | `ranasjiujitsu.cl` | `custom` | `6:Concepción` | `academies/ranasjiujitsu/` |
| 5 | `boxingclubnavarrete` | Boxing Club Navarrete | — | `custom` | `8:Arica` | `academies/boxingclubnavarrete/` |
| 6 | `allianceprovidencia` | Alliance Providencia | — | `coming_soon` | `9:Sede Providencia` | `academies/allianceprovidencia/` |
| 7 | `ranaschiguayante` | Ranas Jiu-Jitsu Chiguayante | — | `coming_soon` | `10:Sede Valle del Sol` | *(filial Ranas)* |
| 8 | `kodomosensei` | Kodomo Sensei | `kodomosensei.cl` | `custom` | `11:Dojo Gorilla Fitness · Tomé` | `academies/kodomosensei/` |
| 9 | `escueladeboxeolaserena` | Escuela de Boxeo La Serena | `escueladeboxeolaserena.cl` | `custom` | `12:Espacio Eukaliptus · La Florida` | `academies/escueladeboxeolaserena/` |

---

## 4. Comandos y Entorno Local (Windows PowerShell 5.1)

- **Shell:** PowerShell 5.1. No usar `&&` ni `||`; usar `;` y verificar `$LASTEXITCODE`. Usar `npm.cmd` y `npx.cmd` (la ejecución de `.ps1` está restringida).
- **Verificación frontend:**
  ```powershell
  cmd /c "cd /d e:\DPACADEMIAS\dp-academias\client && npx tsc --noEmit"
  cmd /c "cd /d e:\DPACADEMIAS\dp-academias\client && npm run build"
  ```
- **Verificación backend:**
  ```powershell
  node --check e:\DPACADEMIAS\dp-academias\server\index.js
  ```
- **Preview local (Vite contra API prod):**
  `VITE_API_URL=https://dp-academias.onrender.com` en `client/` → `http://localhost:5173/` (ej. `/?preview=laserena`, `/acceso`).
- **Commits Git:** usar identidad del proyecto:
  `git -c user.name="DP Sistemas" -c user.email="contacto@dpsistemas.cl" commit -m "..."`

---

## 5. Reglas Críticas de Trabajo y Diseño

1. **Idioma:** Responder siempre en español claro y conciso.
2. **Git y producción:**
   - **NUNCA ejecutar `git push`** sin aprobación explícita del usuario.
   - **NUNCA incluir cambios sucios de `client/android/`** ni archivos sueltos temporales en commits, salvo solicitud expresa.
   - No guardar contraseñas, tokens ni credenciales en archivos Markdown o en el repo.
3. **Aislamiento multi-tenant estricto:** Cada academia tiene sitio, rutas `/registro`, login, planes, horarios, grados/disciplina y tokens de Mercado Pago completamente aislados. Un cambio para una academia jamás debe romper ni filtrar branding a otra.
4. **Paso final obligatorio en toda página web custom (Conexión Web ↔ Panel):**
   - Cada academia mantiene **100% su diseño visual, estructura, tipografía y personalidad propia** (jamás igualar páginas entre academias).
   - Sin embargo, **ningún sitio web custom se considera terminado** hasta cerrar el último paso de integración con el módulo **Sitio Web** del panel de gestión:
     1. Declarar su manifiesto propio en `client/src/academies/siteManifests.ts` (o su editor dedicado si requiere lógica especial) con **solo las secciones, fotos clave, textos/contacto, planes y módulos reales** de *ese* diseño (cero pestañas muertas o campos desconectados).
     2. Conectar el componente `<Academia>Site.tsx` a `/api/site-config` (`hiddenSections`, `hiddenPlans`, `photos`, `texts`, contacto), `/api/public/fees` y `/api/schedule` (enviando siempre `X-Academy-Slug`), conservando todos los fallbacks originales del diseño.
     3. Verificar que cada ajuste en el panel **Sitio Web** (ocultar/mostrar secciones o planes, cambiar fotos, editar textos/contacto, galería/noticias/productos) se refleje en vivo en el sitio público.
5. **Identidad visual (prohibido boilerplate SaaS genérico):**
   - Para **DP Sistemas (`academias.dpsistemas.cl`)**: identidad editorial clara (`#f6f1e8`, `#ffffff`, `#161616`, `#006970`). **Prohibido** usar tarjetas dark SaaS genéricas, brillos neón, puntos pulsantes o layouts repetitivos.
   - **Cero mascotas** en landing, planes o demo (fueron eliminadas por decisión de negocio).
   - Para **cada academia**: respetar su paleta y personalidad propia sin repetir plantillas ni tipografías entre academias. Revisar siempre escritorio y móvil (`390×844`) evitando scroll infinito.
6. **Trampas técnicas ya conocidas (ahorra depuración):**
   - **`client/src/index.css` (líneas ~485–491):** define `h1, h2, h3 { color: var(--text-main); }` (`#0f172a`). En secciones oscuras de sitios custom, declarar siempre selectores con mayor especificidad (ej. `.prefijo .dark h1, .prefijo .dark h2 { color: #ffffff; }`).
   - **Tabla `students` en Supabase:** antes de insertar por SQL, revisar columnas reales (`id, name, email, password, phone, belt, plan, monthlyfee, ispaid, joindate, sede_id, academia_id, history`). No asumir columnas como `stripes` o `acceptedterms`.
   - **Mercado Pago Self-OAuth:** Mercado Pago bloquea OAuth cuando el dueño de la app (`Client ID 8458332493740724`) intenta conectarse con su propia cuenta. Los dueños externos de academias sí usan OAuth 1-clic normalmente.
7. **Rendimiento de chats y archivos grandes:**
   - En `App.tsx` (~6.8k líneas) y `server/index.js` (~5.7k líneas), localizar primero las líneas con búsqueda puntual antes de usar `read_file` por rangos acotados.
   - **Imágenes:** evitar cargar múltiples imágenes de alta resolución dentro de un chat largo de programación; si se revisan varias fotos, usar `MediaResolution: low` cuando baste y recomendar `/compact` o un chat aparte al terminar la iteración visual.
   - Al cerrar un bloque importante de trabajo, actualizar **`docs/ESTADO_ACTUAL.md`** para que el siguiente chat parta limpio con todo el contexto.
