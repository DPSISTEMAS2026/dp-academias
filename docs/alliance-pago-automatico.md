# Alliance Providencia — Especificación de Pago Automático, Planes 2026 e Integración Klap

> **Estado:** Fase 1 (Arquitectura aislada + Catálogo de planes 2026 + UI/UX interactiva de Pago Automático sin pasarela conectada).  
> **Alcance:** Exclusivo para el tenant `allianceprovidencia` (ID `6`). **Cero impacto** en Mercado Pago ni en los flujos de `dpdemo`, `northsidefightclub`, `ranasjiujitsu` o `boxingclubnavarrete`.

---

## 1. Principio de Aislamiento Multi-Academia

Para proteger a los clientes actuales y permitir que Alliance Providencia opere con **Klap** (suscripciones, POS en mesón y reportes de abonos) sin acoplar el código base a una sola pasarela:

1. **Aislamiento en Frontend (`client/src/academies/allianceprovidencia/`):**
   - `alliancePlans.ts`: catálogo oficial de los 18 planes 2026 (Adultos y Kids & Juveniles), reglas de permanencia, vigencias y cálculo de métricas recurrentes (MRR).
   - `AllianceAutoPayPanel.tsx` + `AllianceAutoPayPanel.css`: módulo de **Finanzas** exclusivo para `slug === 'allianceprovidencia'` (reemplaza el `PaymentsPanel` estándar que muestra Mercado Pago).
   - `AllianceStudentBillingModal.tsx`: modal de **Mi Plan y Pago Automático** exclusivo para alumnos y fichas de Alliance (reemplaza el modal de Mercado Pago).
2. **Aislamiento en Backend (Fase 2 — Patrón Adaptador):**
   - Cada academia define su proveedor de pagos (`mercadopago` | `klap` | `manual`) en configuración propia por `academia_id`.
   - El motor de suscripciones invoca una interfaz agnóstica (`PaymentGatewayAdapter`):
     - `createEnrollmentSession(student, plan)` → devuelve URL de enrolamiento PCI-DSS.
     - `confirmEnrollment(token)` → retorna `gateway_customer_id` + `card_token` + `brand` + `last4` + `exp`.
     - `chargeRecurring(subscription, amountClp, idempotencyKey)` → ejecuta cobro programado.
     - `verifyWebhook(req)` → valida firma y procesa eventos idempotentes.
   - Las credenciales de Klap (`KLAP_API_KEY`, `KLAP_MERCHANT_ID`, `KLAP_WEBHOOK_SECRET`, `KLAP_ENV`) viven aisladas por academia y nunca se exponen al cliente.

---

## 2. Catálogo Oficial de Planes 2026 (Alliance Providencia)

Todos los planes incluyen acceso diario ilimitado a clases según categoría (Adultos o Kids & Juveniles) bajo metodología oficial Alliance.

### 2.1. Adultos (CLP)
| Key interna | Familia | Plan | Cobro | Ciclos / Vigencia | Total referencia |
| :--- | :--- | :--- | :---: | :--- | :---: |
| `alliance_adult_auto_annual` | Débito Automático *(Rec.)* | Anual | **\$70.000 /mes** | 12 cargos mensuales automáticos | \$840.000 |
| `alliance_adult_auto_semiannual` | Débito Automático | Semestral | **\$72.500 /mes** | 6 cargos mensuales automáticos | \$435.000 |
| `alliance_adult_monthly` | Sin Permanencia | Mensual | **\$75.000 /mes** | Renovación mes a mes (auto o manual) | \$75.000 |
| `alliance_adult_upfront_annual` | Pago Único | Anual | **\$810.000** | 12 meses pagados por adelantado | \$67.500/mes eq. |
| `alliance_adult_upfront_semiannual` | Pago Único | Semestral | **\$426.000** | 6 meses pagados por adelantado | \$71.000/mes eq. |
| `alliance_adult_upfront_quarterly` | Pago Único | Trimestral | **\$216.000** | 3 meses pagados por adelantado | \$72.000/mes eq. |
| `alliance_adult_pass_biweekly` | Pases | Bi-semanal | **\$37.500** | 14 días corridos | — |
| `alliance_adult_pass_weekly` | Pases | Semanal | **\$18.750** | 7 días corridos | — |
| `alliance_adult_pass_daily` | Pases | Clase diaria | **\$10.000** | 1 clase (1 día) | — |

### 2.2. Kids & Juveniles (CLP)
| Key interna | Familia | Plan | Cobro | Ciclos / Vigencia | Total referencia |
| :--- | :--- | :--- | :---: | :--- | :---: |
| `alliance_kids_auto_annual` | Débito Automático *(Rec.)* | Anual Kids & Juv. | **\$63.000 /mes** | 12 cargos mensuales automáticos | \$756.000 |
| `alliance_kids_auto_semiannual` | Débito Automático | Semestral Kids & Juv. | **\$65.250 /mes** | 6 cargos mensuales automáticos | \$391.500 *(web: \$391.000)* |
| `alliance_kids_monthly` | Sin Permanencia | Mensual Kids & Juv. | **\$67.500 /mes** | Renovación mes a mes | \$67.500 |
| `alliance_kids_upfront_annual` | Pago Único | Anual Kids & Juv. | **\$729.000** | 12 meses pagados por adelantado | \$60.750/mes eq. |
| `alliance_kids_upfront_semiannual` | Pago Único | Semestral Kids & Juv. | **\$383.000** | 6 meses pagados por adelantado | \$63.833/mes eq. |
| `alliance_kids_upfront_quarterly` | Pago Único | Trimestral Kids & Juv. | **\$194.400** | 3 meses pagados por adelantado | \$64.800/mes eq. |
| `alliance_kids_pass_biweekly` | Pases | Bi-semanal Kids & Juv. | **\$33.750** | 14 días corridos | — |
| `alliance_kids_pass_weekly` | Pases | Semanal Kids & Juv. | **\$16.875** | 7 días corridos | — |
| `alliance_kids_pass_daily` | Pases | Clase diaria Kids & Juv. | **\$10.000** | 1 clase (1 día) | — |

---

## 3. Ciclo de Vida y Máquina de Estados (Pago Automático)

```mermaid
stateDiagram-v2
    [*] --> pending_enrollment: Alumno elige plan Débito Automático
    pending_enrollment --> active: Tarjeta enrolada (token Klap OK) + Cuota 1 cobrada
    active --> active: Cargo mensual aprobado (Cuota N -> N+1)
    active --> past_due: Cargo rechazado (fondos / tarjeta expirada)
    past_due --> active: Reintento exitoso (D+2 o D+5) o cambio de tarjeta
    past_due --> paused: Agota 3 reintentos sin pago
    active --> paused: Pausa administrativa (lesión / viaje)
    paused --> active: Reactivación de suscripción
    active --> completed: Cumple ciclo pactado (6/6 o 12/12) sin renovación
    active --> cancelled: Baja solicitada
    past_due --> cancelled: Baja por morosidad
```

### Reglas operativas de cobro automático
1. **Día de cobro:** configurable por academia (por defecto día `5` de cada mes) o anclado al día de inscripción del alumno.
2. **Aviso preventivo:** notificación automática por WhatsApp / correo `3 días` antes del cargo indicando monto y últimos 4 dígitos de la tarjeta.
3. **Política de reintentos (Dunning):**
   - Intento 1: Día de cobro (`D+0`).
   - Intento 2: `48 horas` después (`D+2`) + aviso automático al alumno con link de actualización de tarjeta.
   - Intento 3: `5 días` después (`D+5`) + alerta al administrador en Finanzas.
   - Si falla el intento 3: estado cambia a `past_due` / `paused` y el alumno pasa a `Pendiente` (`isPaid = false`).
4. **Cumplimiento de permanencia:**
   - En planes **Anual (12 cuotas)** y **Semestral (6 cuotas)** se muestra progreso visual (`Cuota 3 de 12`).
   - Al llegar al último ciclo, configurable entre **renovación automática al mismo valor** o **paso a confirmación**.
5. **Seguridad PCI-DSS:**
   - **Nunca** se almacena el número completo de tarjeta (PAN) ni el CVV en DP Academias ni en Supabase.
   - Solo se almacena el `card_token` entregado por Klap + metadatos de despliegue (`brand`, `last4`, `exp_month`, `exp_year`).

---

## 4. Flujos UI/UX (Fase 1 implementada)

### 4.1. Panel Administrador (`Finanzas` en `AllianceAutoPayPanel`)
- **Pestaña 1 — Suscripciones (Pago Automático):**
  - **KPIs:** Ingreso recurrente mensual proyectado (MRR), Suscripciones activas, Enrolamientos pendientes y Reintentos / Mora.
  - **Filtros rápidos:** Todos, Débito Activo, Pendiente enrolar, Reintento/Mora, Pausadas, Adultos / Kids.
  - **Por cada alumno:** badge de segmento, plan exacto, barra de cuotas (`3 / 12`), tarjeta inscrita (`Visa •••• 4242` o `Sin tarjeta`), fecha y monto del próximo cobro, y acciones:
    - **Enrolar / Link WhatsApp:** abre flujo de inscripción de tarjeta (simulado en Fase 1) o genera mensaje directo por WhatsApp con enlace al portal.
    - **Simular cobro del mes:** ejecuta un ciclo (avanza cuota, deja al alumno `Al Día` y registra el movimiento en su historial vía API).
    - **Simular rechazo:** muestra el estado `Reintento pago` con contador de intentos.
    - **Cambiar plan / Pausar / Reactivar.**
- **Pestaña 2 — Planes 2026:**
  - Selector **Adultos** / **Kids & Juveniles**.
  - Edición de valores de los 9 planes por segmento agrupados por modalidad (*Débito Automático*, *Sin Permanencia*, *Pago Único*, *Pases*).
  - Panel de **Reglas del Motor de Cobro Automático** (día de cobro, reintentos, aviso previo, proveedor aislado `Klap`).
- **Pestaña 3 — Cobros y Roadmap Fase 2:**
  - Control mensual de pagos (pagados vs pendientes + anotar pago manual en 1 clic).
  - Tarjetas de preparación para **Fase 2A (Klap API Suscripciones)**, **Fase 2B (POS Mesón conectado)** y **Fase 2C (Conciliación Bancaria)**.

### 4.2. Portal del Alumno (`AllianceStudentBillingModal`)
- Cero referencias a Mercado Pago. Identidad visual negro obsidiana (`#0B0B0B`) + dorado Alliance (`#C9A14E`).
- Muestra **Mi Plan Actual**, barra de cuotas (`Cuota 3 de 12`), tarjeta inscrita (`Visa •••• 4242`) y próximo cobro.
- Permite **Inscribir o Actualizar Tarjeta** (pantalla demostrativa claramente marcada como vista previa del checkout seguro de Klap), **Cambiar de Plan 2026** (mostrando el ahorro del Débito Automático Anual/Semestral) y ver el **Historial de Cargos Automáticos**.

---

## 5. Modelo de Datos Propuesto (Fase 2 — Supabase PostgreSQL)

Cuando se active la pasarela real Klap, se crearán tablas aisladas por `academia_id` con RLS estricto:

```sql
-- 1. Configuración aislada de pasarela por academia
create table public.academy_payment_configs (
  academia_id bigint primary key references public.academias(id) on delete cascade,
  provider text not null default 'mercadopago' check (provider in ('mercadopago', 'klap', 'manual')),
  environment text not null default 'sandbox' check (environment in ('sandbox', 'production')),
  billing_day smallint not null default 5 check (billing_day between 1 and 28),
  max_retries smallint not null default 3,
  retry_interval_hours smallint not null default 48,
  pre_charge_notice_days smallint not null default 3,
  auto_renew_commitment boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Suscripciones recurrentes por alumno
create table public.student_subscriptions (
  id uuid primary key default gen_random_uuid(),
  academia_id bigint not null references public.academias(id) on delete cascade,
  student_id text not null references public.students(id) on delete cascade,
  provider text not null default 'klap',
  plan_key text not null,
  segment text not null check (segment in ('adults', 'kids')),
  amount_clp integer not null,
  status text not null check (status in ('pending_enrollment', 'active', 'past_due', 'paused', 'completed', 'cancelled')),
  cycles_total integer, -- 12 anual, 6 semestral, null sin permanencia
  cycles_completed integer not null default 0,
  billing_day smallint not null default 5,
  next_charge_date date,
  retry_count smallint not null default 0,
  gateway_customer_id text,
  gateway_card_token text,
  card_brand text,
  card_last4 text,
  card_exp text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Bitácora idempotente de intentos de cobro
create table public.subscription_charges (
  id uuid primary key default gen_random_uuid(),
  academia_id bigint not null references public.academias(id) on delete cascade,
  subscription_id uuid not null references public.student_subscriptions(id) on delete cascade,
  student_id text not null,
  cycle_number integer not null,
  idempotency_key text not null unique,
  amount_clp integer not null,
  status text not null check (status in ('pending', 'approved', 'rejected', 'refunded')),
  gateway_order_id text,
  gateway_auth_code text,
  decline_reason text,
  charged_at timestamptz not null default now()
);
```

---

## 6. Secuencia de Integración Futura con Klap API (Fase 2)

```mermaid
sequenceDiagram
    participant A as Alumno (Portal / Link)
    participant DP as Backend DP Academias
    participant K as Klap API (Checkout / Tarjetas)
    participant DB as Supabase

    A->>DP: Solicita enrolar tarjeta en Plan Débito Automático
    DP->>K: Crea orden de enrolamiento / validación de tarjeta
    K-->>DP: URL segura de enrolamiento (PCI-DSS)
    DP-->>A: Redirige a formulario seguro de Klap
    A->>K: Ingresa tarjeta (débito o crédito)
    K->>DP: Webhook enrolamiento OK (card_token, brand, last4)
    DP->>DB: Guarda token en student_subscriptions (status = active)
    Note over DP,K: Todos los meses el Cron de DP dispara cargos vencidos
    DP->>K: POST cobro recurrente (card_token, amount_clp, idempotency_key)
    K-->>DP: Webhook pago aprobado / rechazado
    DP->>DB: Inserta subscription_charges + actualiza students.ispaid y cycles_completed
```

### Checklist para solicitar a Alliance Providencia / Klap antes de Fase 2
1. Confirmación de cuenta comercio **Klap E-commerce** habilitada para **tokenización / pagos recurrentes** (no solo POS presencial).
2. Credenciales **Sandbox** (`ApiKey`, `MerchantCode`, secreto de Webhook) desde `developers.klap.cl` o ejecutivo comercial de Klap.
3. Confirmar si las comisiones Klap las absorbe la academia (valor final exacto publicado en `allianceprovidencia.com`: `\$70.000`, `\$72.500`, etc.) — en Alliance los precios publicados suelen ser **precio final sin recargo extra al alumno**.
4. Confirmar el flujo de **POS Integrado** vs **POS Klap autónomo** para diseñar la Fase 2B (Cobro en Mesón).
5. Confirmar banco(s) de recaudación para el formato de cartola de la Fase 2C (Conciliación Bancaria).
