import seed from "@/data/capcut-recettes.json";
import { json } from "@/lib/capcut/fetchPage";

export const runtime = "nodejs";

// Bibliothèque de recettes DU SITE (pas le stockage d'un seul ordinateur) :
// - lecture : le fichier src/data/capcut-recettes.json du dépôt du site ;
// - écriture : si LABO_GITHUB_TOKEN est configuré sur Vercel, la recette est
//   committée dans le dépôt du site -> redéploiement automatique -> la
//   bibliothèque du site se met à jour pour tout le monde, depuis n'importe
//   quel ordinateur. Sans ce jeton, refus honnête (501), aucun faux succès.
const REPO = process.env.LABO_GITHUB_REPO || "deathminecraftyt-a11y/labo-ai";
const PATH = "src/data/capcut-recettes.json";

export async function GET() {
  return json({
    recettes: seed,
    total: (seed as unknown[]).length,
    ecriture_site_configuree: Boolean(process.env.LABO_GITHUB_TOKEN),
  });
}

export async function POST(request: Request) {
  const token = process.env.LABO_GITHUB_TOKEN;
  if (!token)
    return json(
      {
        error:
          "Stockage du site non configuré : ajoute LABO_GITHUB_TOKEN (jeton GitHub limité au dépôt labo-ai) dans Vercel > labo-ai > Settings > Environment Variables. La recette reste en attente dans ton navigateur.",
      },
      501,
    );
  let recette: Record<string, unknown>;
  try {
    recette = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "JSON invalide." }, 400);
  }
  const source = typeof recette.source === "string" ? recette.source.slice(0, 300) : "";
  if (!source || recette.schema !== "persona-recette-template/v1")
    return json({ error: "Recette invalide (schema/source)." }, 400);
  if (JSON.stringify(recette).length > 60000)
    return json({ error: "Recette trop lourde." }, 413);

  const headers = {
    authorization: `Bearer ${token}`,
    accept: "application/vnd.github+json",
    "content-type": "application/json",
  };
  const api = `https://api.github.com/repos/${REPO}/contents/${PATH}`;
  const current = await fetch(api, { headers });
  if (!current.ok) return json({ error: `GitHub a répondu ${current.status}.` }, 502);
  const file = (await current.json()) as { sha: string; content: string };
  const existing = JSON.parse(Buffer.from(file.content, "base64").toString("utf8")) as Record<string, unknown>[];
  if (existing.some((r) => r.source === source))
    return json({ ok: true, deja_presente: true, total: existing.length });
  const updated = [...existing, { ...recette, source, ajoutee_le: new Date().toISOString().slice(0, 10) }];
  const put = await fetch(api, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message: `CapCut: recette template ${source.slice(0, 80)}`,
      content: Buffer.from(JSON.stringify(updated)).toString("base64"),
      sha: file.sha,
    }),
  });
  if (!put.ok) return json({ error: `Écriture GitHub refusée (${put.status}).` }, 502);
  return json({ ok: true, total: updated.length, note: "Site en cours de mise à jour automatique (redéploiement)." });
}
