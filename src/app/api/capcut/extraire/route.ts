import { extractTitle, extractVideoUrls } from "@/lib/capcut/extract";
import { fetchCapCutPage, json } from "@/lib/capcut/fetchPage";

export const runtime = "nodejs";

// Depuis un lien de template public : titre + vidéo d'aperçu à analyser.
export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get("url") || "";
  try {
    const html = await fetchCapCutPage(url);
    const videos = extractVideoUrls(html);
    if (!videos.length)
      return json({ error: "Aucune vidéo d'aperçu publique trouvée sur ce template." }, 404);
    return json({ url, titre: extractTitle(html), videos });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Extraction impossible." }, 502);
  }
}
