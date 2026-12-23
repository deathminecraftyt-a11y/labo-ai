import { isAllowedVideoUrl } from "@/lib/capcut/extract";

export const runtime = "nodejs";

// Relais vidéo du site : la vidéo d'aperçu CapCut est servie depuis le site
// lui-même. Sans ça, le navigateur (surtout iOS) bloque la lecture des images
// du CDN (CORS) et l'analyse échoue sur chaque template. Allowlist stricte :
// seuls les CDN vidéo CapCut/TikTok publics passent, rien d'autre.
export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get("url") || "";
  if (!isAllowedVideoUrl(url))
    return Response.json({ error: "URL vidéo non autorisée." }, { status: 400 });
  const range = request.headers.get("range");
  try {
    const r = await fetch(url, {
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; LaboAI-by-Quantum/1.0)",
        ...(range ? { range } : {}),
      },
      redirect: "follow",
    });
    if (!r.ok && r.status !== 206)
      return Response.json({ error: `Le CDN CapCut a répondu ${r.status}.` }, { status: 502 });
    const headers = new Headers();
    for (const h of ["content-type", "content-length", "content-range", "accept-ranges"])
      if (r.headers.get(h)) headers.set(h, r.headers.get(h)!);
    if (!headers.get("content-type")) headers.set("content-type", "video/mp4");
    headers.set("cache-control", "private, max-age=300");
    return new Response(r.body, { status: r.status, headers });
  } catch {
    return Response.json({ error: "Vidéo d'aperçu injoignable." }, { status: 502 });
  }
}
