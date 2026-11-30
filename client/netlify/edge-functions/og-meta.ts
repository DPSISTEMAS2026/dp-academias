// Dynamic per-academy Open Graph & HTML metadata at the Netlify Edge.
// Ensures WhatsApp, Instagram, Facebook, and browsers see each academy's own
// title, description, favicon, and logo — never DP Sistemas' marketing tags.

const DP_MARKETING_HOSTS = new Set([
  "academias.dpsistemas.cl",
  "localhost",
  "127.0.0.1",
]);

function escAttr(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function replaceMeta(html: string, attrName: "name" | "property", key: string, content: string): string {
  const escaped = escAttr(content);
  const re = new RegExp(`<meta\\s+${attrName}="${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"\\s+content="[^"]*"\\s*/?>`, "i");
  const tag = `<meta ${attrName}="${key}" content="${escaped}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `  ${tag}\n  </head>`);
}

export default async function handler(
  request: Request,
  context: { next: () => Promise<Response> }
) {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase().replace(/^www\./, "");

  // Marketing host keeps DP Sistemas metadata untouched
  if (!host || DP_MARKETING_HOSTS.has(host)) {
    return;
  }

  const response = await context.next();
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) {
    return response;
  }

  const apiBase = (
    (globalThis as { Netlify?: { env?: { get?: (k: string) => string | undefined } } }).Netlify?.env?.get?.("VITE_API_URL")
    || "https://dp-academias.onrender.com"
  ).replace(/\/+$/, "");

  let academy: {
    id?: number;
    slug?: string;
    name?: string;
    logoUrl?: string;
    color?: string;
    siteMode?: string;
    tagline?: string;
  } | null = null;

  try {
    const apiRes = await fetch(`${apiBase}/api/public/academy`, {
      headers: { "X-Academy-Host": host },
      signal: AbortSignal.timeout(4000),
    });
    if (apiRes.ok) {
      const data = await apiRes.json();
      if (data && data.id && data.name) {
        academy = data;
      }
    }
  } catch {
    // Fallback below if API timed out
  }

  if (!academy || !academy.name) {
    return response;
  }

  const path = url.pathname.replace(/\/+$/, "") || "/";
  const isSignup = path === "/registro" || path === "/inscripcion";
  const isAuth = path === "/acceso";

  const name = academy.name;
  const tagline = academy.tagline ? String(academy.tagline).trim() : "";
  const pageTitle = isSignup
    ? `Registro de alumnos | ${name}`
    : isAuth
      ? `Acceso | ${name}`
      : tagline
        ? `${name} | ${tagline}`
        : name;

  const pageDesc = isSignup
    ? `Formulario de inscripción inicial de alumnos y familias de ${name}.`
    : academy.siteMode === "coming_soon"
      ? `${tagline ? `${tagline} · ` : ""}Estamos configurando tu academia. Completa tu formulario de registro aquí.`
      : `${tagline ? `${tagline} · ` : ""}Sitio oficial y portal de alumnos de ${name}.`;

  const rawLogo = academy.logoUrl || "";
  const ogImage = rawLogo
    ? (rawLogo.startsWith("http") ? rawLogo : `${url.origin}${rawLogo.startsWith("/") ? "" : "/"}${rawLogo}`)
    : `${url.origin}/icon-512.png`;

  const themeColor = academy.color || "#111111";
  const canonicalUrl = `${url.origin}${url.pathname}`;

  let html = await response.text();

  // Remove DP Sistemas JSON-LD structured data on academy domains
  html = html.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");

  // Title & canonical & favicon
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escHtml(pageTitle)}</title>`);
  html = html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escAttr(canonicalUrl)}" />`);
  if (rawLogo) {
    html = html.replace(/<link\s+rel="icon"[^>]*\/?>/i, `<link rel="icon" href="${escAttr(ogImage)}" />`);
  }

  // Standard & Open Graph & Twitter tags
  html = replaceMeta(html, "name", "theme-color", themeColor);
  html = replaceMeta(html, "name", "description", pageDesc);
  html = replaceMeta(html, "name", "author", name);
  html = replaceMeta(html, "name", "keywords", `${name}${tagline ? `, ${tagline}` : ""}`);

  html = replaceMeta(html, "property", "og:url", canonicalUrl);
  html = replaceMeta(html, "property", "og:title", pageTitle);
  html = replaceMeta(html, "property", "og:description", pageDesc);
  html = replaceMeta(html, "property", "og:image", ogImage);
  html = replaceMeta(html, "property", "og:site_name", name);

  html = replaceMeta(html, "name", "twitter:title", pageTitle);
  html = replaceMeta(html, "name", "twitter:description", pageDesc);
  html = replaceMeta(html, "name", "twitter:image", ogImage);

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.set("cache-control", "public, max-age=60, stale-while-revalidate=300");

  return new Response(html, {
    status: response.status,
    headers,
  });
}

export const config = {
  path: "/*",
  excludedPath: [
    "/assets/*",
    "/academies/*",
    "/landing/*",
    "/*.png",
    "/*.jpg",
    "/*.jpeg",
    "/*.svg",
    "/*.ico",
    "/*.webp",
    "/*.js",
    "/*.css",
    "/*.webmanifest",
    "/*.xml",
    "/*.txt",
  ],
};
