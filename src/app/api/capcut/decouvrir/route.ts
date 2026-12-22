import { extractTemplateLinks } from "@/lib/capcut/extract";
import { fetchCapCutPage, json } from "@/lib/capcut/fetchPage";

export const runtime = "nodejs";

// Le programme du site va chercher les templates connus dans la section
// publique Template de CapCut, puis le navigateur les analyse un par un.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const source = searchParams.get("source") || "https://www.capcut.com/template";
  try {
    const html = await fetchCapCutPage(source);
    const templates = extractTemplateLinks(html, 20);
    return json({ source, templates, total: templates.length });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Découverte impossible." }, 502);
  }
}
