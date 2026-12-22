import { isCapCutPageUrl } from "./extract";

// Lecture serveur d'une page publique CapCut (aucun compte, aucun cookie).
// Échec honnête si CapCut refuse : le client affiche l'erreur, rien n'est inventé.
export async function fetchCapCutPage(url: string): Promise<string> {
  if (!isCapCutPageUrl(url)) throw new Error("URL non autorisée : capcut.com en https seulement.");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; LaboAI-by-Quantum/1.0; analyse templates publics)",
        accept: "text/html",
      },
      redirect: "follow",
    });
    if (!r.ok) throw new Error(`CapCut a répondu ${r.status} pour cette page publique.`);
    const text = await r.text();
    if (text.length > 3_000_000) throw new Error("Page trop lourde.");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });
