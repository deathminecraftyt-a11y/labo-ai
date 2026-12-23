import { extractTitle, extractVideoUrls } from "@/lib/capcut/extract";
import { fetchCapCutPage, json } from "@/lib/capcut/fetchPage";

export const runtime = "nodejs";

// Codec lu dans les premiers octets du MP4 (avc1 = H.264 lisible partout,
// hvc1/hev1 = HEVC que beaucoup de navigateurs affichent en noir).
async function codecRank(url: string): Promise<number> {
  try {
    const r = await fetch(url, { headers: { range: "bytes=0-262143" } });
    const buf = Buffer.from(await r.arrayBuffer()).toString("latin1");
    if (buf.includes("avc1")) return 0;
    if (buf.includes("hvc1") || buf.includes("hev1")) return 2;
    return 1;
  } catch { return 1; }
}

// Depuis un lien de template public : titre + vidéos d'aperçu à analyser,
// H.264 d'abord pour éviter l'écran noir HEVC.
export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get("url") || "";
  try {
    const html = await fetchCapCutPage(url);
    const found = extractVideoUrls(html);
    if (!found.length)
      return json({ error: "Aucune vidéo d'aperçu publique trouvée sur ce template." }, 404);
    const ranked = await Promise.all(found.map(async (v) => ({ v, rank: await codecRank(v) })));
    ranked.sort((a, b) => a.rank - b.rank);
    return json({ url, titre: extractTitle(html), videos: ranked.map((r) => r.v) });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Extraction impossible." }, 502);
  }
}
