function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function resolveAbsoluteUrl(siteUrl, maybeRelative) {
    const raw = String(maybeRelative || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    const base = String(siteUrl || '').replace(/\/+$/, '');
    if (!base) return '';
    return `${base}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function cleanDisplayHost(url) {
    return String(url || '')
        .replace(/^https?:\/\//i, '')
        .replace(/\/+$/, '');
}

function normalizeAccentColor(color) {
    const raw = String(color || '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : '#111827';
}

function buildEmailShell({
    brand,
    preheader,
    eyebrow,
    title,
    bodyHtml,
    footerNote,
}) {
    const academyName = escapeHtml(brand?.name || 'DP Academias');
    const accent = normalizeAccentColor(brand?.color);
    const siteUrl = String(brand?.siteUrl || 'https://academias.dpsistemas.cl').replace(/\/+$/, '');
    const displayHost = escapeHtml(cleanDisplayHost(siteUrl));
    const logoUrl = resolveAbsoluteUrl(siteUrl, brand?.logoUrl);
    const safePreheader = escapeHtml(preheader || '');
    const safeEyebrow = escapeHtml(eyebrow || 'Portal Oficial de Alumnos');
    const safeTitle = escapeHtml(title || '');
    const safeFooterNote = footerNote
        ? escapeHtml(footerNote)
        : '¿Necesitas ayuda con tu acceso o tu plan? Responde directamente a este correo y nuestro equipo te asistirá.';

    const logoBlock = logoUrl
        ? `<td width="56" valign="middle" style="padding-right:16px;">
                <img src="${escapeHtml(logoUrl)}" alt="${academyName}" width="48" height="48" style="display:block;width:48px;height:48px;border-radius:10px;object-fit:contain;background-color:#ffffff;padding:4px;border:1px solid rgba(255,255,255,0.14);" />
           </td>`
        : '';

    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>${safeTitle} — ${academyName}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;-webkit-font-smoothing:antialiased;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:#f3f4f6;">
    ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f3f4f6;width:100%;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
          <!-- Barra superior de acento -->
          <tr>
            <td style="height:4px;line-height:4px;font-size:4px;background-color:${accent};">&nbsp;</td>
          </tr>

          <!-- Cabecera institucional -->
          <tr>
            <td style="background-color:#111317;padding:28px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  ${logoBlock}
                  <td valign="middle">
                    <div style="font-size:18px;line-height:1.25;font-weight:700;color:#ffffff;letter-spacing:-0.01em;">
                      ${academyName}
                    </div>
                    <div style="font-size:11px;line-height:1.4;font-weight:600;color:#9ca3af;text-transform:uppercase;letter-spacing:0.12em;margin-top:4px;">
                      ${safeEyebrow} &middot; DP Academias
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Contenido principal -->
          <tr>
            <td style="padding:32px 32px 28px 32px;">
              <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;font-weight:700;color:#111827;letter-spacing:-0.02em;">
                ${safeTitle}
              </h1>
              ${bodyHtml}
            </td>
          </tr>

          <!-- Pie corporativo -->
          <tr>
            <td style="background-color:#f9fafb;border-top:1px solid #e5e7eb;padding:24px 32px;">
              <p style="margin:0 0 14px 0;font-size:13px;line-height:1.6;color:#4b5563;">
                ${safeFooterNote}
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #e5e7eb;">
                <tr>
                  <td style="padding-top:14px;font-size:12px;line-height:1.6;color:#6b7280;">
                    <strong style="color:#111827;">${academyName}</strong> &middot;
                    <a href="${escapeHtml(siteUrl)}" style="color:#374151;text-decoration:none;">${displayHost}</a><br />
                    Plataforma de gestión operada con tecnología de <a href="https://academias.dpsistemas.cl" style="color:#4b5563;text-decoration:underline;">DP Academias</a>.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildFeatureRow(num, title, description, accent, isLast) {
    const border = isLast ? '' : 'border-bottom:1px solid #f3f4f6;';
    return `<tr>
      <td width="34" valign="top" style="padding:11px 0;${border}">
        <span style="display:inline-block;font-size:11px;font-weight:700;color:${accent};font-family:Consolas,'SFMono-Regular',Menlo,monospace;letter-spacing:0.04em;padding-top:2px;">${num}</span>
      </td>
      <td valign="top" style="padding:11px 0;${border}">
        <div style="font-size:14px;line-height:1.45;font-weight:600;color:#111827;">${escapeHtml(title)}</div>
        <div style="font-size:13px;line-height:1.55;color:#4b5563;margin-top:2px;">${escapeHtml(description)}</div>
      </td>
    </tr>`;
}

export function buildWelcomeCredentialsEmail({ brand, student, showStudentId = false }) {
    const accent = normalizeAccentColor(brand?.color);
    const academyName = escapeHtml(brand?.name || 'DP Academias');
    const siteUrl = String(brand?.siteUrl || 'https://academias.dpsistemas.cl').replace(/\/+$/, '');
    const loginUrl = String(brand?.loginUrl || `${siteUrl}/acceso`);
    const displayHost = escapeHtml(cleanDisplayHost(siteUrl));
    const displayLogin = escapeHtml(cleanDisplayHost(loginUrl));
    const fullName = String(student?.name || '').trim();
    const firstName = escapeHtml(fullName.split(/\s+/)[0] || 'Alumno');
    const email = escapeHtml(student?.email || '');
    const password = escapeHtml(student?.password || '');
    const studentId = escapeHtml(student?.id || '');

    const studentIdRow = showStudentId && studentId
        ? `<tr>
            <td style="padding:10px 0;border-top:1px solid #e5e7eb;font-size:13px;color:#6b7280;width:130px;">ID de alumno</td>
            <td style="padding:10px 0;border-top:1px solid #e5e7eb;font-size:13px;font-weight:600;color:#111827;">
              <span style="display:inline-block;font-family:Consolas,'SFMono-Regular',Menlo,monospace;background-color:#ffffff;border:1px solid #d1d5db;border-radius:6px;padding:3px 9px;color:#111827;">${studentId}</span>
            </td>
          </tr>`
        : '';

    const bodyHtml = `
      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#374151;">
        Hola <strong style="color:#111827;">${firstName}</strong>,
      </p>
      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#374151;">
        Te damos la bienvenida a <strong style="color:#111827;">DP Academias</strong>, la nueva plataforma digital oficial de <strong style="color:#111827;">${academyName}</strong>.
      </p>
      <p style="margin:0 0 24px 0;font-size:15px;line-height:1.65;color:#374151;">
        Tu perfil personal de alumno ya se encuentra habilitado. Desde ahora podrás gestionar tus reservas de clases, consultar tus pagos y acceder al contenido oficial de la academia en un solo lugar.
      </p>

      <!-- Tarjeta de credenciales -->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;margin:0 0 26px 0;">
        <tr>
          <td style="padding:22px 24px;">
            <div style="font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:0.12em;margin:0 0 14px 0;">
              Tus credenciales de acceso
            </div>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
              <tr>
                <td style="padding:9px 0;font-size:13px;color:#6b7280;width:130px;">Portal web</td>
                <td style="padding:9px 0;font-size:13px;font-weight:600;color:#111827;">
                  <a href="${escapeHtml(loginUrl)}" style="color:#111827;text-decoration:underline;">${displayLogin}</a>
                </td>
              </tr>
              <tr>
                <td style="padding:10px 0;border-top:1px solid #e5e7eb;font-size:13px;color:#6b7280;width:130px;">Correo de acceso</td>
                <td style="padding:10px 0;border-top:1px solid #e5e7eb;font-size:13px;font-weight:600;color:#111827;">${email}</td>
              </tr>
              <tr>
                <td style="padding:10px 0;border-top:1px solid #e5e7eb;font-size:13px;color:#6b7280;width:130px;">Contraseña</td>
                <td style="padding:10px 0;border-top:1px solid #e5e7eb;">
                  <span style="display:inline-block;font-family:Consolas,'SFMono-Regular',Menlo,monospace;font-size:14px;font-weight:700;letter-spacing:0.04em;background-color:#ffffff;border:1px solid #d1d5db;border-radius:6px;padding:4px 10px;color:#111827;">${password}</span>
                </td>
              </tr>
              ${studentIdRow}
            </table>

            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:20px;">
              <tr>
                <td align="center" style="border-radius:8px;background-color:${accent};">
                  <a href="${escapeHtml(loginUrl)}" style="display:block;padding:14px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;letter-spacing:0.01em;text-align:center;">
                    Ingresar a mi perfil de alumno
                  </a>
                </td>
              </tr>
            </table>
            <p style="margin:12px 0 0 0;font-size:12px;line-height:1.5;color:#6b7280;text-align:center;">
              Por seguridad, te recomendamos cambiar tu contraseña en <strong>Mi Perfil</strong> al ingresar por primera vez.
            </p>
          </td>
        </tr>
      </table>

      <!-- Qué encontrarás en tu perfil -->
      <div style="font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:0.12em;margin:0 0 8px 0;">
        Qué encontrarás en tu perfil
      </div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 26px 0;">
        ${buildFeatureRow('01', 'Reservas de clases', 'Agenda tus días y horarios de entrenamiento directamente desde el portal y libera tu cupo si no puedes asistir.', accent, false)}
        ${buildFeatureRow('02', 'Mensualidad y pagos online', 'Revisa tu estado al día, historial de pagos y gestiona tu mensualidad de forma segura con Mercado Pago.', accent, false)}
        ${buildFeatureRow('03', 'Biblioteca técnica y videos', 'Accede a clases grabadas, rutinas y material exclusivo habilitado para tu plan.', accent, false)}
        ${buildFeatureRow('04', 'Avisos y calendario oficial', 'Mantente al día con comunicados, eventos y horarios actualizados de la academia.', accent, true)}
      </table>

      <!-- App oficial DP Academias -->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-left:3px solid #111317;border-radius:8px;">
        <tr>
          <td style="padding:18px 20px;">
            <div style="font-size:14px;line-height:1.4;font-weight:700;color:#111827;margin:0 0 6px 0;">
              Aplicación móvil oficial · DP Academias
            </div>
            <p style="margin:0 0 12px 0;font-size:13px;line-height:1.55;color:#4b5563;">
              También puedes ingresar desde tu teléfono usando la aplicación oficial de <strong style="color:#111827;">DP Academias</strong>, seleccionando <strong style="color:#111827;">${academyName}</strong> al abrirla:
            </p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
              <tr>
                <td style="padding:0 0 10px 0;font-size:13px;line-height:1.55;color:#374151;">
                  <strong style="color:#111827;">Android (Google Play Store):</strong> descarga la app oficial directamente desde la tienda:<br />
                  <a href="https://play.google.com/store/apps/details?id=cl.dpsistemas.academias&amp;hl=es_419" style="display:inline-block;margin-top:8px;padding:9px 16px;background-color:#111317;color:#ffffff;font-size:12px;font-weight:600;text-decoration:none;border-radius:6px;letter-spacing:0.01em;">Descargar DP Academias en Google Play</a>
                </td>
              </tr>
              <tr>
                <td style="padding:0;font-size:13px;line-height:1.55;color:#374151;">
                  <strong style="color:#111827;">iPhone (iOS):</strong> <em>próximamente en App Store</em>. Mientras tanto, ingresa desde Safari en <a href="${escapeHtml(loginUrl)}" style="color:#111827;text-decoration:underline;">${displayLogin}</a> (puedes tocar <strong>Compartir &rarr; &ldquo;Agregar a inicio&rdquo;</strong> para dejarla como acceso directo).
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `;

    return {
        subject: `Bienvenido(a) al portal oficial de ${brand?.name || 'DP Academias'} — Tus datos de acceso`,
        html: buildEmailShell({
            brand,
            preheader: `Tu perfil de alumno en ${brand?.name || 'DP Academias'} ya está activo. Revisa tus datos de acceso e instala la app en tu teléfono.`,
            eyebrow: 'Portal Oficial de Alumnos',
            title: 'Bienvenido(a) a tu perfil de alumno',
            bodyHtml,
        }),
    };
}

export function buildPasswordRecoveryEmail({ brand, email, students }) {
    const accent = normalizeAccentColor(brand?.color);
    const academyName = escapeHtml(brand?.name || 'DP Academias');
    const siteUrl = String(brand?.siteUrl || 'https://academias.dpsistemas.cl').replace(/\/+$/, '');
    const loginUrl = String(brand?.loginUrl || `${siteUrl}/acceso`);
    const displayLogin = escapeHtml(cleanDisplayHost(loginUrl));
    const list = Array.isArray(students) ? students : [];
    const firstName = escapeHtml(String(list[0]?.name || '').trim().split(/\s+/)[0] || 'Alumno');
    const safeEmail = escapeHtml(email || '');

    const rows = list.map((s) => `
      <tr>
        <td style="padding:11px 12px;border-top:1px solid #e5e7eb;font-size:13px;font-weight:600;color:#111827;">${escapeHtml(s.name)}</td>
        <td style="padding:11px 12px;border-top:1px solid #e5e7eb;text-align:right;">
          <span style="display:inline-block;font-family:Consolas,'SFMono-Regular',Menlo,monospace;font-size:14px;font-weight:700;letter-spacing:0.04em;background-color:#ffffff;border:1px solid #d1d5db;border-radius:6px;padding:4px 10px;color:#111827;">${escapeHtml(s.password)}</span>
        </td>
      </tr>
    `).join('');

    const bodyHtml = `
      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#374151;">
        Hola <strong style="color:#111827;">${firstName}</strong>,
      </p>
      <p style="margin:0 0 22px 0;font-size:15px;line-height:1.65;color:#374151;">
        Recibimos una solicitud para recuperar tus credenciales de acceso al portal oficial de <strong style="color:#111827;">${academyName}</strong>.
      </p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;margin:0 0 22px 0;">
        <tr>
          <td style="padding:20px 22px;">
            <div style="font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:0.12em;margin:0 0 12px 0;">
              Datos de acceso registrados
            </div>
            <p style="margin:0 0 12px 0;font-size:13px;color:#4b5563;">
              Correo: <strong style="color:#111827;">${safeEmail}</strong> &middot; Portal: <a href="${escapeHtml(loginUrl)}" style="color:#111827;text-decoration:underline;">${displayLogin}</a>
            </p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#ffffff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
              <tr>
                <th align="left" style="padding:9px 12px;font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:0.08em;background-color:#f9fafb;">Alumno</th>
                <th align="right" style="padding:9px 12px;font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:0.08em;background-color:#f9fafb;">Contraseña</th>
              </tr>
              ${rows}
            </table>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:18px;">
              <tr>
                <td align="center" style="border-radius:8px;background-color:${accent};">
                  <a href="${escapeHtml(loginUrl)}" style="display:block;padding:13px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;text-align:center;">
                    Ingresar al portal de alumnos
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
        Por tu seguridad, te recomendamos actualizar tu contraseña desde la sección <strong>Mi Perfil</strong> una vez que ingreses. Si no solicitaste este correo, puedes ignorarlo con tranquilidad.
      </p>
    `;

    return {
        subject: `Recuperación de acceso — ${brand?.name || 'DP Academias'}`,
        html: buildEmailShell({
            brand,
            preheader: `Tus credenciales de acceso para el portal de ${brand?.name || 'DP Academias'}.`,
            eyebrow: 'Seguridad y Acceso',
            title: 'Recuperación de contraseña',
            bodyHtml,
        }),
    };
}
