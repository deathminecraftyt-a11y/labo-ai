// Extraction pure (testable) des liens de templates et des vidéos d'aperçu
// depuis le HTML public de capcut.com. Aucun identifiant, aucun contournement :
// seules les pages publiques sont lues, côté serveur du site.

const CAPCUT_HOSTS = ["capcut.com", "www.capcut.com"];
// Hôtes vidéo acceptés pour l'analyse (aperçus publics CapCut/TikTok CDN).
// Les CDN CapCut sont régionaux : v16-capcut.capcutcdn-us.com, capcutcdn-eu.com…
// (l'ancien allowlist sans suffixe régional rejetait toutes les vraies vidéos).
const VIDEO_HOST_RE =
  /(?:^|[.-])(?:capcut\.com|capcutcdn(?:-[a-z]{2,})?\.com|tiktokcdn(?:-[a-z]{2,})?\.com|tiktokv\.com|byteoversea\.com|ibytedtos\.com)$/;

export function isCapCutPageUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && CAPCUT_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}

export function isAllowedVideoUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && VIDEO_HOST_RE.test(u.hostname);
  } catch {
    return false;
  }
}

const unescapeHtml = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/\\u0026/gi, "&")
    .replace(/\\u002F/gi, "/")
    .replace(/\\\//g, "/")
    .replace(/&quot;/g, '"');

/** Liens de templates connus présents dans une page publique CapCut. */
export function extractTemplateLinks(html: string, max = 20): string[] {
  const found = new Set<string>();
  const re =
    /https:\/\/(?:www\.)?capcut\.com\/(?:template-detail|templates?)(?:\/[A-Za-z0-9\-_%]+)+(?:\?[^\s"'<>\\]*)?/g;
  for (const m of unescapeHtml(html).matchAll(re)) {
    const clean = m[0].split("?")[0];
    // Vrais templates seulement : les pages catégories (/template/social…)
    // ne sont pas des vidéos à analyser.
    if (!clean.includes("/template-detail/")) continue;
    found.add(clean);
    if (found.size >= max) break;
  }
  return [...found];
}

/** URLs de vidéo d'aperçu (og:video, twitter:player:stream, mp4/m3u8 du HTML). */
export function extractVideoUrls(html: string, max = 5): string[] {
  const text = unescapeHtml(html);
  const found: string[] = [];
  const push = (u?: string) => {
    if (u && isAllowedVideoUrl(u) && !found.includes(u) && found.length < max)
      found.push(u);
  };
  for (const m of text.matchAll(
    /<meta[^>]+(?:property|name)=["'](?:og:video(?::url|:secure_url)?|twitter:player:stream)["'][^>]+content=["']([^"']+)["']/gi,
  ))
    push(m[1]);
  for (const m of text.matchAll(
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:video(?::url|:secure_url)?|twitter:player:stream)["']/gi,
  ))
    push(m[1]);
  // <video src="…"> de la page template (aperçu réel, souvent sans .mp4).
  for (const m of text.matchAll(/<video[^>]+src=["']([^"']+)["']/gi)) push(m[1]);
  for (const m of text.matchAll(/https:\/\/[^\s"'<>\\]+?\.(?:mp4|m3u8)(?:\?[^\s"'<>\\]*)?/gi))
    push(m[0]);
  // URLs CDN sans extension : …/video/tos/…/?mime_type=video_mp4&…
  for (const m of text.matchAll(/https:\/\/[^\s"'<>\\]+?mime_type=video_mp4[^\s"'<>\\]*/gi))
    push(m[0]);
  return found;
}

export function extractTitle(html: string): string | null {
  const m =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return m ? unescapeHtml(m[1]).trim().slice(0, 160) : null;
}
