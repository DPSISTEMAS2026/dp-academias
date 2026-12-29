---
name: ops-academias
description: >-
  Chequeo rápido de mantención y operación de DP Academias en 1 solo paso.
  Usar cuando el usuario pregunte cómo van las academias, alumnos nuevos o
  pendientes/inactivos, pagos o recaudación de Mercado Pago, búsqueda de un
  alumno o cobro puntual, o estado de producción (Render/Netlify/Supabase).
---

# Ops Rápido — DP Academias

Runbook de diagnóstico rápido en **solo lectura** para responder consultas frecuentes de mantención en **1–2 turnos**.

- **Supabase project_id:** `ydbefwfqkimznydpybss` (herramienta `supabase_mcp:execute_sql`)
- **Render API service_id:** `srv-da2isl8n74is7383g8k0` (`https://dp-academias.onrender.com`)
- **Frontend Netlify:** `https://academias.dpsistemas.cl` (team `d-diazaraya19`)

> **Regla de seguridad:** Ejecutar siempre consultas `SELECT` de solo lectura. **Nunca** ejecutar `INSERT`/`UPDATE`/`DELETE`, mutaciones en producción ni `git push` sin confirmación explícita del usuario.

---

## 1. "¿Cómo van mis academias?" (Resumen general + MP)

Ejecutar esta consulta única en Supabase (`ydbefwfqkimznydpybss`):

```sql
SELECT
  a.id,
  a.slug,
  a.name,
  COUNT(DISTINCT st.id) AS total_alumnos,
  COUNT(DISTINCT st.id) FILTER (WHERE st.ispaid = true) AS al_dia,
  COUNT(DISTINCT st.id) FILTER (WHERE st.ispaid = false AND (NULLIF(st.lastpaymentdate,'') IS NULL OR (st.lastpaymentdate ~ '^\d{4}-\d{2}-\d{2}' AND LEFT(st.lastpaymentdate,10)::date >= CURRENT_DATE - INTERVAL '60 days'))) AS pendientes,
  COUNT(DISTINCT st.id) FILTER (WHERE st.ispaid = false AND st.lastpaymentdate ~ '^\d{4}-\d{2}-\d{2}' AND LEFT(st.lastpaymentdate,10)::date < CURRENT_DATE - INTERVAL '60 days') AS inactivos_60d,
  COUNT(DISTINCT st.id) FILTER (WHERE st.joindate ~ '^\d{4}-\d{2}-\d{2}' AND LEFT(st.joindate,10)::date >= CURRENT_DATE - INTERVAL '7 days') AS nuevos_7d,
  COUNT(DISTINCT st.id) FILTER (WHERE st.joindate ~ '^\d{4}-\d{2}-\d{2}' AND LEFT(st.joindate,10)::date >= CURRENT_DATE - INTERVAL '30 days') AS nuevos_30d,
  BOOL_OR(sd.mp_connected_at IS NOT NULL OR NULLIF(sd.mp_access_token,'') IS NOT NULL) AS mp_conectado,
  MAX(sd.mp_account_email) AS mp_email
FROM academias a
LEFT JOIN sedes sd ON sd.academia_id = a.id
LEFT JOIN students st ON st.academia_id = a.id
WHERE a.slug <> 'dpdemo'
GROUP BY a.id, a.slug, a.name
ORDER BY a.id;
```

---

## 2. Pagos recientes / Recaudación Mercado Pago y manuales

Los pagos se guardan en el arreglo JSONB `students.history` (`date`, `amount`, `method`, `status`, `transaction_id`).

### A. Resumen de recaudación últimos 30 días por academia y método
```sql
SELECT
  a.slug,
  COALESCE(h->>'method', 'Sin método') AS metodo,
  COUNT(*) AS pagos,
  SUM(CASE WHEN (h->>'amount') ~ '^\d+(\.\d+)?$' THEN (h->>'amount')::numeric ELSE 0 END) AS total_clp,
  MAX(h->>'date') AS ultimo_pago
FROM students st
JOIN academias a ON a.id = st.academia_id
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(st.history, '[]'::jsonb)) AS h
WHERE a.slug <> 'dpdemo'
  AND (h->>'date') >= TO_CHAR(CURRENT_DATE - INTERVAL '30 days', 'YYYY-MM-DD')
GROUP BY a.slug, COALESCE(h->>'method', 'Sin método')
ORDER BY a.slug, total_clp DESC;
```

### B. Buscar un pago puntual (por monto, fecha o `transaction_id`)
```sql
SELECT
  a.slug,
  st.name AS alumno,
  st.email,
  h->>'date' AS fecha,
  h->>'amount' AS monto,
  h->>'method' AS metodo,
  h->>'status' AS estado,
  h->>'transaction_id' AS tx_id
FROM students st
JOIN academias a ON a.id = st.academia_id
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(st.history, '[]'::jsonb)) AS h
WHERE (h->>'date') >= TO_CHAR(CURRENT_DATE - INTERVAL '14 days', 'YYYY-MM-DD')
  -- Ajustar filtro según consulta:
  -- AND (h->>'amount') ~ '^\d+(\.\d+)?$' AND ABS((h->>'amount')::numeric - 40000) <= 2000
  -- AND st.name ILIKE '%nombre%'
ORDER BY h->>'date' DESC
LIMIT 25;
```

---

## 3. Buscar un alumno (acceso, morosidad, plan o ficha)

```sql
SELECT
  a.slug,
  st.id,
  st.name,
  st.email,
  st.phone,
  st.plan,
  st.monthlyfee,
  st.ispaid,
  st.lastpaymentdate,
  st.joindate,
  (SELECT jsonb_agg(x) FROM (
     SELECT elem AS x
     FROM jsonb_array_elements(COALESCE(st.history, '[]'::jsonb)) elem
     ORDER BY elem->>'date' DESC
     LIMIT 3
   ) t) AS ultimos_3_pagos
FROM students st
JOIN academias a ON a.id = st.academia_id
WHERE st.name ILIKE '%BUSQUEDA%'
   OR st.email ILIKE '%BUSQUEDA%'
   OR st.phone ILIKE '%BUSQUEDA%'
ORDER BY a.id, st.name
LIMIT 15;
```

---

## 4. Salud de producción (si reportan caída, error 500 o deploy)

Ejecutar en paralelo solo si la consulta menciona errores o despliegues:
1. `render:list_deploys` (`serviceId: "srv-da2isl8n74is7383g8k0"`, `limit: 5`) y `render:list_logs` (últimos errores `level: ["error"]`).
2. `netlify_netlify:netlify-deploy-services-reader` para verificar último deploy de `academias.dpsistemas.cl`.

---

## Formato de respuesta

- Responder en **español conciso** con una tabla limpia (escapando `\$` en montos CLP para evitar errores de renderizado).
- Destacar al final en 2–3 viñetas solo anomalías reales (ej. academia sin MP conectado, caída de ingresos, pago duplicado o error en logs).
