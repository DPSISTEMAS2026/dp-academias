# Estado Actual — DP Academias

> **Última actualización:** 29 de diciembre de 2026  
> **Rama en producción (`origin/main`):** `1fee8bf`  
> **Cómo usar este archivo:** Al abrir un chat nuevo sobre una tarea en curso, pídele al agente que lea este archivo. Antes de cerrar un chat largo, pídele que lo actualice con lo hecho y lo pendiente.

---

## 1. En Producción (desplegado y estable)

- **Landing `academias.dpsistemas.cl` (`ProductLanding.tsx/.css`, commits `eaf3f53` → `1fee8bf`):**
  - Hero panorámico de 7 slides con bucle infinito real (sin rebote ni rebobinado).
  - Sección `#plataforma` con 5ª pestaña **App móvil** y franja visible de Play Store / App Store.
  - Sección `#compromiso` reconstruida en identidad clara auténtica de DP Sistemas (*"Conocemos lo que es emprender."*) con formulario compacto a WhatsApp. Sección `#acceso` eliminada.
  - Mascotas eliminadas completamente de landing, `FounderPlanSection.tsx`, `DemoGuide` y avatares fallback (`brand.ts`, `App.tsx`, `StudentFile.tsx`).
- **Infraestructura (auditada el 23 dic 2026):**
  - **Supabase Free:** ~13 MB / 500 MB (2.6%), 14/60 conexiones, 100% cache hit. *Plan:* subir a Supabase Pro (\$25/mes) cuando cierre Alliance Providencia (para backups diarios y PITR).
  - **Render Starter (`dp-academias-api`):** <0.5% CPU, ~91–126 MB / 512 MB RAM, 175 MB / 100 GB ancho de banda 30d.

---

## 2. Trabajo Local Pendiente de Revisión / Push (NO pushear sin aprobación)

### A. Escuela de Boxeo La Serena (`academia_id = 9`, `sede_id = 12`, `escueladeboxeolaserena.cl`)
Fundadora: **Ámbar Herrera** (Exseleccionada Nacional, Campeona Nacional 2018) · **Espacio Eukaliptus, Sector La Florida, La Serena** · IG `@escueladeboxeo.laserena` · WhatsApp `+56996159042`.

- **Ya listo en local (`http://localhost:5173/?preview=laserena`) y en Supabase:**
  - Registro de academia y sede creado en Supabase con 5 planes reales en `SYSTEM_FEES`: Plan Mensual Full (\$42.000), Boxeo Online (\$34.990 lanzamiento), Boxeo Femenino (\$35.000), Plan Clientas Antiguas (\$35.000) y Pase Diario (\$5.000).
  - Hero (`#inicio`) con render nítido `2560×1440` fiel al ring real de Espacio Eukaliptus (`client/public/academies/escueladeboxeolaserena/hero-ring.jpg`, luces LED hexagonales blancas, cuerdas rojo–negro–rojo, sin gente) y título centrado en 2 líneas (`ESCUELA DE BOXEO` / `LA SERENA`).
  - Secciones debajo del Hero rediseñadas con estética editorial propia de club de boxeo (`LaSerenaSite.tsx/.css`) y bloque **Modalidades en el Ring** en marco unificado con fotos reales asignadas.
  - **Vista móvil (`390×844`) auditada y corregida sin afectar escritorio (`1440×900`):**
    - Corregido bug de especificidad en las 5 pestañas de **Modalidades en el Ring** (ya no se superponen ni desbordan, y el borde rojo activo funciona en *Combate*).
    - Corregido botón de WhatsApp aplastado en **Ubicación** (botones apilados `1fr` con íconos sin compresión y pies de foto cortos sin truncado).
    - Compactado el flujo móvil (**−907 px**, de `5546 px` a `4639 px`, `0` overflow horizontal): navbar en 1 fila (`57px`), hero con encuadre equilibrado (`640px` + `object-position: center 44%`), `scroll-margin-top: 60px` en todas las secciones, foto de Ámbar primero y centrada (`center 54%`) con bio desplegable («Leer reseña completa» solo en móvil), `h1`/`h2` blindados contra los `!important` de `index.css`, y botones/reglas de tarifas alineados.
  - **Sin registro público abierto en la web:** todos los botones de la landing van a WhatsApp (`+56 9 9615 9042`) con mensaje contextualizado por plan/clase, y el login oculta el auto-registro libre.
  - **Bloque de reglas (`MATRÍCULA / VENCIMIENTO / MEDIOS DE PAGO`) quitado** de la sección de tarifas en `LaSerenaSite.tsx`.
  - **Suscripciones mensuales automáticas (Mercado Pago PAT / Preapproval) de punta a punta:**
    - Tabla `public.student_subscriptions` creada en Supabase (con RLS e índices por academia/sede/alumno) y `patEnabled: true` activado en `SYSTEM_AUTOMATION` de sede 12.
    - Backend (`server/index.js`): `POST /api/mp/create-subscription` (admin y alumno, respetando `mp_pass_fee`, persistiendo en Supabase), `GET /api/mp/subscriptions`, `POST /api/mp/subscriptions/:preapprovalId/sync`, `PATCH /api/mp/subscriptions/:preapprovalId` (`pause`/`resume`/`cancel`), vigencia de 30 días para La Serena (1 día `Pase Diario`), y webhook `/api/webhooks` extendido a `subscription_preapproval`, `subscription_authorized_payment` y cobros recurrentes `pat:*`.
    - Frontend admin (`PaymentsPanel.tsx/.css`): planes reales de La Serena en pestaña **Planes**, nueva pestaña **Suscripciones** aislada a La Serena (KPIs, generador de enlaces con copiar y envío por WhatsApp, sincronización manual, pausar/reactivar/cancelar, badge `PAT activo/pendiente` en Cobros).
    - Frontend portal alumno (`App.tsx`): opción **Activar suscripción mensual automática** dentro del modal *Pagar Mensualidad* (para planes mensuales), badge de suscripción activa en la tarjeta de Mensualidad y sincronización automática al volver con `?pat=ok`.
  - **Base de datos de alumnos migrada desde CrossHero a Supabase (`academia_id = 9, sede_id = 12`):**
    - **159 alumnos únicos importados** (cruzando `LaSerena_Alumnos_Activos_e_Inactivos_2026-12-28.csv` + `Clientes (1).xlsx`, excluyendo a Ámbar admin y deduplicando `María Pinto` y `Ana María Cuello Legua`): **36 activos Al día** (`30` Plan Mensual Full \$42.000 incluidos 7 Promo 3x2 vigentes hasta feb 2027, `3` Plan Clientas Antiguas \$35.000, `2` Boxeo Femenino \$35.000 y `1` Tomás García Herrera \$35.000 vigente hasta 15 ene 2027) + **123 inactivos/históricos conservados** con teléfonos, correos, RUN, historial y fechas.
    - Separados 3 registros de menores con apoderado (`Martín Anacona`, `Martín Orellana`, `Carlo`).
    - Soporte de vigencia exacta `ficha.validUntil` en `expireOldPayments` (`server/index.js`) y en columna *Vence* de `PaymentsPanel.tsx`, además de clasificación limpia de inactivos sin historial en `studentStatus.ts`.
  - **Invitaciones individuales de registro (un solo uso, vigencia 7 días):** tabla `student_signup_invites` en Supabase, endpoints `/api/admin/signup-invites` y validación estricta en `/api/public/enrollment-info` + `/api/public/students/register` (`server/index.js`), bloqueo en `/registro` sin token válido (`StudentSignup.tsx`), y modal **"Invitar alumno"** en el panel admin de Ámbar (`LaSerenaInviteModal.tsx` + `App.tsx`) con envío directo por WhatsApp, correo o copiar link y revocación.
  - **Aislamiento de disciplina multi-academia (`client/src/data/academyDiscipline.ts`):** auditoría y limpieza completa de textos/filtros/columnas de Jiu-Jitsu, IBJJF y cinturones en academias de otras disciplinas (**Boxeo:** `escueladeboxeolaserena` y `boxingclubnavarrete` sin `Grados`, sin `Cinturón`, sin `Categoría IBJJF`, con columnas `Plan` y `Vigencia / Teléfono` en Alumnos, pestaña `Planes` en Resumen, Biblioteca y Eventos adaptados a Boxeo; **Judo:** `kodomosensei` mantiene cinturones de Judo `6º Kyu–Dan` pero sin `Categoría IBJJF` en Alumnos/Portal/Eventos y con disciplinas de Judo en Biblioteca).
  - **Modo oscuro cerámica negro mate global, contraste de filtros y tabla fija (`index.css`, `App.tsx`, `LaSerenaInviteModal.tsx`, `AllianceAutoPayPanel.css`, `AlliancePosPanel.css`):** rediseño transversal de todos los paneles de gestión, portal alumno, sidebar oscuro y pantalla `/acceso` a **cerámica negro mate** neutro (`#101011` fondo con luz cenital difusa, tarjetas con gradiente satinado `#212123 → #181819 → #141415` + micro-textura cerámica + bisel suave), **blanco cerámica** (`#f0efe9`) y **rojos mate reales** (`#c74646` / `#b83c3f` / `#a63438 → #8b282c`), contraste reforzado en pestañas/filtros/selectores/buscador, cobertura dark-mode completa en Asistencia (`att-*`), Suscripciones y modales, y tabla de **Alumnos** con `table-layout: fixed` + `<colgroup>` para que las columnas nunca salten al cambiar de filtro.
  - **Regla de reservas de clases para La Serena (`client/src/data/bookingWindow.ts`, `App.tsx`, `types/index.ts`):** los alumnos pueden reservar desde **3 días antes (72 h)** y hasta **30 minutos antes** del inicio de cada clase (con fecha exacta `classDate: YYYY-MM-DD`, cruces de semana soportados, orden cronológico real en *Próximas clases de Boxeo* y botón explícito **Cancelar reserva** con confirmación hasta 30 min antes que libera el cupo automáticamente).
  - **Cuentas de Ámbar Herrera (`escueladeboxeo.laserena@gmail.com`) verificadas y completas:** cuenta administradora (`admins.id = 38`, `superadmin`, `can_manage_mp = true`) lista para conectar Mercado Pago en 1 clic desde *Finanzas → Automatización*, y cuenta de alumna (`students.id = 9_ambar_herrera`, `academia_id = 9`, `sede_id = 12`) creada con contraseña independiente para probar el Portal Alumno.
  - **Cumpleaños semanal en Resumen (`DashboardPanel.tsx`) + cron adaptado (`server/index.js`):** activada la tarjeta **Cumpleaños · Esta semana** (igual que Ranas) para La Serena mostrando Plan + edad (sin cinturones), y cron diario ajustado para no decir *"en el Dojo"* en academias de Boxeo.
  - **Publicación de videos desde celular/PC, YouTube, control de acceso y desbloqueo secuencial (`LibraryPanel.tsx`, `StudentLibrary.tsx`, `videoMedia.ts`, `App.tsx`, `server/r2.js`, `server/index.js`):** Biblioteca soporta **YouTube** (PC, móvil, Shorts, Live, Ocultos) y **Subir video** (MP4/MOV/WebM hasta 50 MB vía streaming → Cloudflare R2 en `POST /api/media/upload-video` con progreso y limpieza automática en R2). Migración `videos_access_and_sequential_unlock` aplicada en Supabase (`allowed_plans`, `allowed_students`, `unlock_after_video_id`, `sort_order`): el admin elige quién ve cada material (Todos, por plan ej. *Boxeo Online*, o alumnos específicos — editable luego con `PUT /api/videos/:id`), define prerrequisito para desbloquear el siguiente video al completar el anterior (auto-completado al llegar al 90%/fin en `<video>` o al marcar completado en reproductor) y revisa avance por video y por alumno. Textos obvios/instruccionales eliminados en Biblioteca, Editor de Sitio Web, Horarios y `LaSerenaSite.tsx`.
  - **Auditoría limpia de Boxeo (cero referencias a Demo/Dojo/BJJ) + Editor real del Sitio Web (`LaSerenaSiteEditor.tsx/.css`, `LaSerenaSite.tsx/.css`, `App.tsx`, `StudentFile.tsx`, `SchedulePanel.tsx`, `server/index.js`):** eliminados los residuos de Demo/BJJ/Dojo/Open Mat/Kids (`classSlots` y `liveNews` ya no parten con datos Demo, chips de `StudentFile` muestran `Boxeo` sin cinturón, `SchedulePanel` sugiere clases de boxeo y entrenadora real en vez de `Jiu Jitsu`/`Entrenador 1`, `Ajustes` muestra los 5 planes reales de La Serena sin pestaña `Kids`, y avisos de pago dicen *escuela* en vez de *Dojo*). Nuevo editor dedicado en **Sitio Web** para cambiar desde celular o PC cualquiera de las **9 fotos** de la web (Portada, Ámbar, 5 Modalidades, Comunidad y Disciplina), textos/contacto, galería adicional y equipamiento opcional, conectados en vivo a `LaSerenaSite.tsx` vía `/api/site-config`, `/api/gallery` y `/api/products`.
  - Portal alumno en `App.tsx` sin cinturones/grados ni IBJJF.
  - **Publicado en Netlify:** `https://escueladeboxeolaserena.netlify.app` (siteId `207beb4b-8131-46f9-b2a6-32636f0997bb`, `VITE_API_URL=https://dp-academias.onrender.com`, actualizado con los 159 alumnos, 24 bloques de horario, modo oscuro cerámica mate, tabla fija y regla de reservas 3d→30m).
  - *(Nota local: los endpoints nuevos de `/api/admin/signup-invites`, `/api/mp/subscriptions*` y `/api/media/upload-video` viven en `server/index.js` local y quedarán activos en producción al pushear a Render. Las reservas con `classDate` y YouTube en Biblioteca ya funcionan contra Render prod).*
- **Pendiente para cerrar La Serena:**
  1. **Crear correo transaccional en Brevo** y enviar a Ámbar las instrucciones de creación/validación de Mercado Pago (credenciales y links del panel se envían por canal separado).
  2. Conectar cuenta Mercado Pago de Ámbar en `sedes.id = 12` (OAuth 1-clic) y confirmar `mp_pass_fee` (comisión al alumno o absorbida) + modalidad de boletas SII (comprobante MP válido como boleta vs proveedor DTE).
  3. Configurar URL global de Webhook en Mercado Pago Developers (`https://dp-academias.onrender.com/api/webhooks`) con tópicos `payment`, `subscription_preapproval` y `subscription_authorized_payment` para renovaciones automáticas.
  4. Completar 3 teléfonos faltantes de alumnas activas (`Edith Rojas Orquera`, `Karina Silva`, `Katherine Valderrama Contreras`) y confirmar tarifa de renovación de `Tomás García Herrera` (hoy \$35.000 vigente hasta 15 ene 2027).
  5. Cuando Diego apruebe: commit + push y configurar dominio `escueladeboxeolaserena.cl` en Netlify.

### B. Alliance Providencia (`academia_id = 6`, `sede_id = 9`)
- **Ya listo en local (verificado `TSC_EXIT=0`, `node --check` OK y revisado en Chrome sin errores):**
  - `AllianceAutoPayPanel.tsx/.css`: panel de Finanzas y PAT minimalista aislado a Alliance (estado live MP, 3 KPIs, tabla limpia + drawer con PAT real MP, Checkout Pro y pago manual).
  - `AlliancePosPanel.tsx/.css`: módulo de Caja / POS para recepción (pases, planes, tienda, ítems libres, walk-in o alumno, 4 medios de pago, libro diario).
  - Sidebar aislado en `App.tsx` con solo 7 módulos (`Resumen`, `Caja / POS`, `Finanzas y PAT`, `Alumnos`, `Horarios`, `Grados`, `Ajustes`).
  - Endpoints backend en `server/index.js`: `POST /api/mp/create-subscription` (MP `/preapproval`) y `POST /api/mp/pos-checkout` (MP Checkout Pro POS).
  - Credenciales de Mercado Pago de prueba de DP Sistemas conectadas directamente en `sedes.id = 9` en Supabase.
- **Pendiente:**
  - Revisión final con cliente / aprobación de Diego para hacer commit + push.
  - Ver especificación completa de planes y Fase 2 (Klap) en `docs/alliance-pago-automatico.md`.

### C. Higiene del repositorio (local sin commitear)
- `.gitignore` actualizado con `/referencias/` y archivos pesados/fotos ordenados en `referencias/<academia>/`.
- **Cuidado al hacer commit:** existen cambios preexistentes no relacionados en `client/android/` y archivos sueltos en la raíz (`WhatsApp Image 2026-12-27 at 4.45.50 PM.jpeg`, `logo sin fondo -12.png`) que **no deben incluirse** en commits de código.

---

## 3. Reglas de Higiene de Chats (para mantener Antigravity rápido)

- **1 chat por frente de trabajo** (ej. *"La Serena"*, *"Alliance"*, *"Landing DP"*). Evitar chats de varios días o >30 mensajes.
- **Al trabajar con fotos/renders:** hacerlo en un chat separado o ejecutar `/compact` apenas terminen los ajustes visuales para no arrastrar imágenes en los turnos de código.
- **Al terminar un bloque:** pedir *"Actualiza `docs/ESTADO_ACTUAL.md` con lo hecho y lo pendiente"* antes de abrir un chat nuevo.
