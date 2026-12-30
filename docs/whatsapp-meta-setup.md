# Configuración WhatsApp Cloud API (Meta) — DP Academias

Guía rápida para activar los recordatorios automáticos de mensualidad por WhatsApp usando **1 solo número oficial de DP Academias** (chip prepago nuevo) en Meta Cloud API directa.

---

## 1. Requisitos del chip prepago
- Chip prepago nuevo (Entel, WOM, Movistar o Claro) que **NO tenga WhatsApp ni WhatsApp Business instalado en ningún celular**.
- Solo se necesita recibir 1 SMS o llamada de verificación al registrarlo en Meta.

## 2. Alta en Meta Developers (5 minutos)
1. Ir a [developers.facebook.com](https://developers.facebook.com) → tu app de **DP Sistemas / DP Academias** → agregar producto **WhatsApp**.
2. En **WhatsApp → Configuración de API → Agregar número de teléfono**:
   - Nombre visible: **`DP Academias`**
   - Ingresar el número del chip prepago (`+56 9 XXXX XXXX`) y validar con el código SMS.
   - Copiar el **`Phone Number ID`** (identificador del número de teléfono).
3. En **Meta Business Suite → Usuarios del sistema**:
   - Crear (o usar) un Usuario del Sistema con rol Admin, asignarle la app con permisos `whatsapp_business_messaging` y `whatsapp_business_management`, y generar un **Token permanente**.
   - Agregar una tarjeta en **Facturación de WhatsApp** (costo Chile categoría `UTILITY`: ~\$20–\$45 CLP por mensaje).

## 3. Crear la plantilla oficial en Meta (categoría `UTILITY`)
En **WhatsApp Manager → Plantillas de mensajes → Crear plantilla**:
- **Categoría:** `Utilidad` (`UTILITY`)
- **Nombre:** `dp_recordatorio_mensualidad`
- **Idioma:** `Español` (`es`)
- **Cuerpo (copiar tal cual):**

```text
Hola {{1}}, te escribimos desde {{2}} para recordarte tu {{3}} ({{4}}), con vencimiento el {{5}}. Puedes revisarlo o pagarlo ingresando a tu portal o app: {{6}}
```

- **Ejemplos de variables para aprobación de Meta:**
  - `{{1}}`: `Camila`
  - `{{2}}`: `Escuela de Boxeo La Serena`
  - `{{3}}`: `Plan Mensual Full`
  - `{{4}}`: `$42.000`
  - `{{5}}`: `05 feb 2027`
  - `{{6}}`: `https://escueladeboxeolaserena.cl/acceso`

## 4. Variables de entorno en Render (`dp-academias`)
Agregar en **Render → Environment**:
- `WHATSAPP_API_TOKEN` = *(Token permanente del Usuario del Sistema)*
- `WHATSAPP_PHONE_NUMBER_ID` = *(ID numérico del número)*
- *(Opcionales, ya tienen estos valores por defecto)*:
  - `WHATSAPP_TEMPLATE_NAME` = `dp_recordatorio_mensualidad`
  - `WHATSAPP_TEMPLATE_LANG` = `es`

## 5. Probar y activar
1. Entrar a **Finanzas → Automatización** en el panel de cualquier academia.
2. Verificar que el estado muestre **API conectada**.
3. Usar **Enviar prueba** hacia tu propio WhatsApp para confirmar la recepción real.
4. Dejar activo el switch **Recordatorio WhatsApp (1 por ciclo)** en las academias que quieran el envío automático diario (corre a las **09:30 hora de Chile**, con candado en base de datos para garantizar **máximo 1 mensaje por alumno por ciclo**).
