# Estado Actual — DP Academias

> **Última actualización:** 2 de enero de 2027  
> **Rama en producción (`origin/main`):** `630618a`  
> **Cómo usar este archivo:** Al abrir un chat nuevo sobre una tarea en curso, pídele al agente que lea este archivo. Antes de cerrar un chat largo, pídele que lo actualice con lo hecho y lo pendiente.

---

## 1. En Producción (desplegado y verificado — commit `630618a`)

- **Backend API (`https://dp-academias.onrender.com`, servicio `srv-da2isl8n74is7383g8k0`):** LIVE en `630618a`.
- **Hub Frontend (`https://academias.dpsistemas.cl`, Netlify `dpacademias`):** LIVE en `630618a` (`assets/index--SVtwyie.js`, auto-deploy Git `main`).
- **Todos los sitios custom en Netlify (6/6 enlazados a GitHub `DPSISTEMAS2026/dp-academias` rama `main`, LIVE en `630618a` con `VITE_API_URL=https://dp-academias.onrender.com`):**
  - `escueladeboxeolaserena.cl`, `kodomosensei.cl`, `boxingclubnavarrete.cl`, `ranasjiujitsu.cl` *(re-enlazado desde `DOJO-DEMO` + `VITE_API_URL` agregado el 2 ene 2027)* y `northsidefightclub.cl` *(enlazado a GitHub el 2 ene 2027)*.
- **Infraestructura:**
  - **WhatsApp Cloud API (Meta · ACTIVO EN PRODUCCIÓN):** número `+56 9 6319 6978` (`DP Academias`, WABA `1563787082323358`, límite `2000/24h`). Plantilla `dp_recordatorio_mensualidad` (`es`, `UTILITY`) **Activa**; 2.ª plantilla `dp_mensualidad_vencida` (`ID 1713219980171999`, `es`, `UTILITY`) enviada a revisión (backend hace fallback automático a `dp_recordatorio_mensualidad` mientras aprueba).
    - **Motor multi-academia blindado (`server/index.js`):** cron automático diario `09:30 Chile` en las 6 academias DP (`3, 4, 5, 7, 8, 9`, ciclo `30_days_from_first_payment`), excluyendo por código `dpdemo (1)`, `allianceprovidencia (6)`, admins, `@dpsistemas.cl`, `DP Soporte`, profesores, becados, inactivos y cuentas sin 1.º pago. Envía hasta 2 avisos por ciclo (`:pre3` a 1–3 días de vencer y `:overdue` al vencer solo si sigue impago), con formateo humano de planes y link determinista desde BD.
    - **Control de costos centralizado:** eliminados todos los botones manuales de envío/prueba en perfiles admin de academias (`PaymentsPanel.tsx` + candado `403` en backend); control manual y monitoreo de costos/envíos restringido exclusivamente a **`/interno` → pestaña `WhatsApp`** (`InternalClicks.tsx`).
    - **Prueba real en vivo:** perfil temporal `ranas_prueba_wa_diego` (`+56965524190`, vence `05 ene 2027`) creado en Ranas Jiu-Jitsu para verificar llegada del cron mañana 3 ene 09:30 y vencimiento el 5 ene (borrar tras confirmar).
  - **Portal Alumno — Pagos adelantados (1–3 meses), Historial y Suscripción PAT (`App.tsx`, `PaymentsPanel.tsx`, `server/index.js`):**
    - Nueva tarjeta **`Pagos y Suscripción`** en la pestaña **`Perfil`** del alumno (vigencia exacta, meses cubiertos, botones directos, gestión Pausar/Reactivar/Cancelar PAT e historial completo).
    - Tarjeta `Mensualidad` cliqueable incluso estando al día; modal minimalista con selector **1 / 2 / 3 meses** (extiende `validUntil` sin perder días pagados) y pestaña **Pago automático (PAT)** (habilitado multi-academia vía `patEnabled`, enviando `start_date = validUntil` cuando ya está al día para evitar cobro doble).
  - **Supabase Free (`ydbefwfqkimznydpybss`):** ~13 MB / 500 MB, 100% cache hit. *Plan:* subir a Supabase Pro (\$25/mes) cuando cierre Alliance Providencia (backups diarios y PITR).
  - **Render Starter (`dp-academias-api`):** <0.5% CPU, ~91–126 MB / 512 MB RAM.
  - **Cloudflare R2:** ~2.32 MB usados de techo duro 8 GB gratis (`POST /api/media/upload-video` con streaming a archivo temporal y tope de 50 MB por video / 500 MB por academia).

### A. Escuela de Boxeo La Serena (`academia_id = 9`, `sede_id = 12`, `escueladeboxeolaserena.cl`)
Fundadora: **Ámbar Herrera** (Exseleccionada Nacional, Campeona Nacional 2018) · **Espacio Eukaliptus, Sector La Florida, La Serena** · IG `@escueladeboxeo.laserena` · WhatsApp `+56996159042`.

- **Sitio web y gestión en producción (`0a2c7b1` + Netlify `6b34089f05d1813ed141360e`):**
  - Landing editorial propia de club de boxeo (`LaSerenaSite.tsx/.css`), hero ring `2560×1440`, vista móvil `390×844` compactada, botones de consulta a WhatsApp (sin auto-registro abierto).
  - **Editor dedicado en Sitio Web (`LaSerenaSiteEditor.tsx/.css`):** permite controlar en 1 toque **qué planes y secciones se muestran u ocultan en la web** (`hiddenPlans` con `Plan Clientas Antiguas` oculto por defecto + `hiddenSections`), cambiar desde celular o PC las **9 fotos** del sitio (Portada, Ámbar Herrera, 5 Modalidades en el Ring y 2 de Comunidad/Disciplina), textos/contacto, galería adicional y equipamiento opcional, conectados en vivo a `LaSerenaSite.tsx` vía `/api/site-config`, `/api/public/fees`, `/api/gallery` y `/api/products`.
  - **Perfil de Boxeo 100% limpio (sin fugas de Demo/Dojo/BJJ/Kids/Open Mat):** `academyDiscipline.ts`, `StudentFile.tsx` (chips muestran *Boxeo* sin cinturón), `SchedulePanel.tsx` (sugerencias de boxeo y entrenadora real), `Ajustes` (solo los 5 planes reales de La Serena + Claves y avisos), `classSlots`/`liveNews` sin fallback de Demo, y textos obvios/sugerentes eliminados.
  - **Cumpleaños semanal en Resumen (`DashboardPanel.tsx`) + cron diario adaptado (`server/index.js`):** tarjeta **Cumpleaños · Esta semana** (igual que Ranas, mostrando Plan + edad sin cinturones) y saludo diario adaptado a Boxeo (*"entrenando"* en vez de *"en el Dojo"*).
  - **Biblioteca de videos completa (`LibraryPanel.tsx`, `StudentLibrary.tsx`, `videoMedia.ts`, `App.tsx`, `server/r2.js`, `server/index.js`):**
    - Soporta **YouTube** (PC, móvil, Shorts, Live, Ocultos) y **subida directa desde celular/PC** (MP4/MOV/WebM hasta 50 MB directo a Cloudflare R2 con barra de progreso y limpieza automática en R2 al borrar).
    - Migración `videos_access_and_sequential_unlock` aplicada en Supabase (`allowed_plans`, `allowed_students`, `unlock_after_video_id`, `sort_order`).
    - Control de acceso granular (**Todos**, **por plan** ej. *Boxeo Online*, o **alumnos específicos**, editable con `PUT /api/videos/:id`), **desbloqueo secuencial** por prerrequisito (auto-completado al llegar al 90%/fin en `<video>` o al marcar completado en reproductor) y seguimiento **Por video** y **Por alumno**.
  - **Suscripciones automáticas Mercado Pago PAT (`student_subscriptions` + `PaymentsPanel.tsx` + portal alumno):** creadas y activas en backend y frontend.
  - **Módulo de Promociones y Convenios (`academy_promotions` + `promotion_redemptions` en Supabase, `PromotionsPanel.tsx/.css`, `StudentSignup.tsx`, `StudentFile.tsx`, `PaymentsPanel.tsx`, `App.tsx`, `server/index.js`):**
    - Soporta **packs multi-mes (ej. 3x2 · Paga 2, Entrena 3)** y **descuentos/convenios (% o monto fijo)** con enlaces de registro controlados (`/registro?promo=CODIGO`), cupos, vigencia y aplicación a alumnos existentes.
    - Al confirmarse el pago (Mercado Pago o manual) de un pack multi-mes, calcula automáticamente `ficha.validUntil` (+N meses) y vuelve luego a la tarifa mensual regular.
    - Campaña real `Promo 3x2` (`3X2BOXEO`) ya creada en Supabase con los **6 alumnos activos** de CrossHero vinculados (`Narumi Tashiro`, `Valentina Rubio`, `Roman Clavería`, `Karina Silva`, `Michael Donoso Nuñez`, `Sebastián Gutiérrez`) y visibles con badge + fecha de vigencia en Alumnos, Ficha, Finanzas, Portal del alumno y Promociones → Inscritos. *(Confirmar con Ámbar si `Martín Orellana` también era 3x2 hasta `2027-02-02`; `normalizeFicha` y `PUT /api/students/:id` ya quedaron blindados para no perder `validUntil` al editar fichas).*
    - **Coherencia cross-módulo conectada:** Biblioteca permite dar acceso por plan y por promoción/convenio activo (`promo:CODE`); Sitio Web La Serena lee precios reales desde `/api/public/fees`; Comunicaciones hereda el color de marca y segmenta por audiencia (`Todos`, `Al día`, `Por plan`, `Por promoción`); Resumen desglosa promociones activas y muestra vencimientos de los próximos 7 días; Nuevo Alumno permite aplicar promociones activas; Ajustes elimina el botón roto y oculta el slider de día fijo cuando el ciclo es cada 30 días.
  - **Invitaciones individuales de registro (`student_signup_invites` + `LaSerenaInviteModal.tsx`):** un solo uso, vigencia 7 días, WhatsApp/correo/copiar link.
  - **Regla de reservas de clases (`bookingWindow.ts`, `plans.ts`, `App.tsx`, `server/index.js`):** ventana 3 días antes → 30 min antes con cancelación que libera cupo; validación en frontend y backend por plan (`Plan Mensual Full` ilimitado, `Plan Clientas Antiguas` solo AM `<13:00`, `Boxeo Femenino` solo bloques femeninos, `Boxeo Online` 0 presenciales / solo biblioteca, `Pase Diario` 1 clase) y bloqueo automático si el último pago supera 30 días (respetando becados `$0` y vigencias exactas `validUntil` como Promo 3x2).
  - **Base de alumnos y cuentas en Supabase (`academia_id = 9, sede_id = 12`):**
    - 159 alumnos migrados desde CrossHero (36 activos Al día + 123 inactivos históricos, 15 con fecha de nacimiento cargada).
    - **Cuentas de Ámbar Herrera (`escueladeboxeo.laserena@gmail.com`) verificadas y operativas:** administradora (`admins.id = 38`, `superadmin`, `can_manage_mp = true`, login 200 OK verificado contra prod) y alumna (`students.id = 9_ambar_herrera`, becada vigente hasta 2030, contraseña independiente actualizada). *(Credenciales nunca se guardan en Markdown).*

### B. Alliance Providencia (`academia_id = 6`, `sede_id = 9`)
- Desplegado en `0a2c7b1`: `AllianceAutoPayPanel.tsx/.css`, `AlliancePosPanel.tsx/.css`, sidebar aislado de 7 módulos y endpoints `/api/mp/create-subscription` + `/api/mp/pos-checkout`. Credenciales MP de prueba DP Sistemas conectadas en `sedes.id = 9`. Ver detalle en `docs/alliance-pago-automatico.md`.

### C. Landing Comercial `academias.dpsistemas.cl`
- Desplegada y estable (hero panorámico 7 slides infinito, pestaña App móvil, sección `#compromiso` editorial clara, cero mascotas).
- **Decisión comercial de pricing definida (29 dic 2026):** plan mensual **\$34.990 + IVA**; para plan anual usar mensaje **"Verano gratis: pagas 10 meses (\$349.900 + IVA) y usas los 12 meses"** (evitar doble descuento de 20% sobre 10 meses que bajaba a \$279.920 / −33,3%). Plan B para mensuales que reclamen verano: 50% en enero y febrero (\$384.890 neto/año).

---

## 2. Pendientes Inmediatos (Próximo Bloque)

### A. Dominios NIC Chile, Netlify y Brevo — **COMPLETADO (30 dic 2026)**
1. **NIC Chile + Netlify + GitHub + HTTPS SSL (HECHO):** `escueladeboxeolaserena.cl` (`p03`), `kodomosensei.cl` (`p02`) y `boxingclubnavarrete.cl` (`p09`) pagados (vigentes hasta 30/12/2027), conectados como dominios primarios en Netlify, zonas Netlify DNS propagadas, certificados wildcard **Let's Encrypt HTTPS activos** (`HTTP 200` en los 3), los 3 sitios enlazados a GitHub `main` (deploy `0a2c7b1`, con `VITE_API_URL`) y `academias.custom_domain` actualizado en Supabase (`id = 5, 8, 9`). *(Nota: `camping-escorial.cl` figuraba `dominio_no_pagado` en NIC).*
2. **Brevo + `SYSTEM_SMTP` en Supabase (HECHO):**
   - Los 3 dominios quedaron **Autentificados** en Brevo (4/4 registros DNS en verde: `brevo-code`, `brevo1/brevo2._domainkey` y `_dmarc`).
   - Los 3 remitentes quedaron **Verificados** en Brevo (`contacto@escueladeboxeolaserena.cl`, `contacto@kodomosensei.cl`, `contacto@boxingclubnavarrete.cl`).
   - Las 3 filas `SYSTEM_SMTP` quedaron guardadas en Supabase (`news.id = 33, 34, 35` para `academia_id = 9, 8, 5`, manteniendo `Reply-To` automático desde `academias.contact_email`).
   - Envío masivo oficial de bienvenida + credenciales completado para **38/38 alumnos activos** de Escuela de Boxeo La Serena (incluyendo a Ámbar Herrera) desde `contacto@escueladeboxeolaserena.cl` con enlace `https://escueladeboxeolaserena.cl/acceso` (0 errores).
   - **Plantillas corporativas de correo desplegadas en `main`:** nuevo módulo `server/emailTemplates.js` integrado en `server/index.js` (bienvenida con botón oficial de Google Play Store `cl.dpsistemas.academias`, credenciales masivas con `onlyActive`/`testEmail`, y recuperación de contraseña).
3. *(Opcional)* Pre-cargar `SYSTEM_SITE_CONFIG` inicial para `academia_id = 9` en Supabase si se requiere registro base igual que Northside.

### B. Cierre Operativo Escuela de Boxeo La Serena
1. **Cuenta Empresa Mercado Pago de Ámbar:** está creando su **Cuenta Empresa** (tenía personal; se le guió para NO cancelar la cuenta personal sino liberar correo o usar uno distinto y registrar RUT empresa). Apenas esté validada:
   - Cambiar la contraseña temporal de admin de Ámbar por una definitiva.
   - Conectar su cuenta MP en 1 clic desde **Finanzas → Automatización → Conectar Mercado Pago** (`sedes.id = 12`).
   - Confirmar `mp_pass_fee` y modalidad de boletas SII.
2. Configurar URL global de Webhook en Mercado Pago Developers (`https://dp-academias.onrender.com/api/webhooks`) con tópicos `payment`, `subscription_preapproval` y `subscription_authorized_payment`.
3. Completar 3 teléfonos faltantes de alumnas activas (`Edith Rojas Orquera`, `Karina Silva`, `Katherine Valderrama Contreras`) y confirmar tarifa de renovación de `Tomás García Herrera` (hoy \$35.000 vigente hasta 15 ene 2027).

### C. Alliance Providencia & Higiene Local
- Revisión final de Alliance Providencia con cliente.
- **No commitear nunca:** siguen existiendo archivos modificados locales no relacionados en `client/android/`, carpeta `apps/` y archivos sueltos en la raíz (`WhatsApp Image 2026-12-27 at 4.45.50 PM.jpeg`, `logo sin fondo -12.png`).

### D. Conexión Web ↔ Panel Sitio Web en TODAS las academias custom + Fecha «Comenzar a cobrar desde» & Pulido Móvil
- **Regla permanente en `GEMINI.md`:** quedó fijado como paso final obligatorio en toda página web custom (manteniendo 100% único el diseño visual de cada academia).
- **Backend `/api/site-config` (`server/index.js`):** ahora persiste y devuelve `hiddenSections`, `hiddenPlans` y el diccionario flexible `texts` (antes `hiddenPlans`/`hiddenSections` se descartaban al guardar, incluyendo La Serena).
- **Editor modular por manifiesto (`client/src/academies/siteManifests.ts` + `client/src/AcademySiteEditor.tsx`):** cada academia declara exclusivamente sus secciones, fotos, textos/contacto, planes y módulos reales (cero pestañas muertas) y se integra en `App.tsx`.
- **Sitios conectados (conservando 100% su diseño visual y fallbacks):**
  - `KodomoSite.tsx`, `NavarreteSite.tsx`, `RanasSite.tsx`, `NorthsideSite.tsx`, `LaSerenaSite.tsx`.
- **Fecha «Comenzar a cobrar desde» (`ficha.billingStartDate` + `student_signup_invites.billing_start_date`):**
  - Migración `add_billing_start_date_to_signup_invites` aplicada en Supabase.
  - Disponible en **Nuevo Alumno**, **Invitación individual** (`/registro?invite=...`) y editable en **Ficha del alumno → Pagos**.
  - Estado `SCHEDULED` en Alumnos, Finanzas, Resumen (próximos 7 días) y Portal del alumno; respetada por reservas de clases (La Serena), recordatorios automáticos WhatsApp y suscripción PAT Mercado Pago (`auto_recurring.start_date`).
- **Pulido móvil / Android:** modales **Nuevo alumno**, **Ficha del alumno** e **Invitación individual** unificados como bottom-sheet limpio con cabecera/pie fijos, inputs de `42px` sin textos cortados, Sede oculta cuando hay 1 sola sede, bloque colapsable de Promoción/Descuento y tabla/KPIs compactos en Finanzas.

---

## 3. Reglas de Higiene de Chats (para mantener Antigravity rápido)

- **1 chat por frente de trabajo** (ej. *"La Serena"*, *"Alliance"*, *"Landing DP"*). Evitar chats de varios días o >30 mensajes.
- **Al trabajar con fotos/renders:** hacerlo en un chat separado o ejecutar `/compact` apenas terminen los ajustes visuales para no arrastrar imágenes en los turnos de código.
- **Al terminar un bloque:** pedir *"Actualiza `docs/ESTADO_ACTUAL.md` con lo hecho y lo pendiente"* antes de abrir un chat nuevo.
