"use client";
import { useEffect, useRef, useState } from "react";

// Page CapCut du Labo : le programme vit DANS le site.
// 1) Le serveur du site découvre les templates publics CapCut et extrait
//    leur vidéo d'aperçu. 2) L'analyse (coupes/clips/hook) tourne dans le
//    navigateur de l'ordinateur qui appuie sur le bouton — n'importe lequel.
// 3) Chaque recette est envoyée à la bibliothèque du site (dépôt du site,
//    redéploiement automatique). Rien ne reste seulement sur un ordinateur.
// Limite honnête : le compte CapCut connecté ne peut pas être lu par le site
// (sécurité du navigateur) ; seuls les templates publics sont automatiques.
// Pour un template privé, dépose son fichier vidéo ici.

type Item = { id: string; label: string; url?: string; file?: File; status: string; detail?: string };
type Recette = Record<string, unknown> & {
  source?: string;
  stats?: { nb_clips?: number; [k: string]: number | undefined };
};

const PENDING = "labo-capcut-recettes-en-attente-v1";
const round = (n: number) => Math.round(n * 1000) / 1000;

async function analyserVideo(src: string, source: string): Promise<Recette> {
  const video = document.createElement("video");
  video.muted = true; video.playsInline = true; video.crossOrigin = "anonymous";
  video.src = src;
  await new Promise<void>((ok, ko) => {
    video.onloadedmetadata = () => ok();
    video.onerror = () => ko(new Error("Vidéo illisible (lien expiré ou bloqué)."));
    setTimeout(() => ko(new Error("Chargement vidéo trop lent.")), 30000);
  });
  const duree = video.duration;
  if (!isFinite(duree) || duree <= 0) throw new Error("Durée vidéo inconnue.");
  const canvas = document.createElement("canvas");
  canvas.width = 64; canvas.height = 36;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const pas = Math.max(0.08, Math.min(0.2, duree / 300));
  let prev: Uint8ClampedArray | null = null;
  const coupes: number[] = [];
  for (let t = 0; t < duree; t += pas) {
    await new Promise<void>((ok) => {
      video.onseeked = () => ok();
      video.currentTime = Math.min(t, duree - 0.01);
      setTimeout(ok, 1500);
    });
    ctx.drawImage(video, 0, 0, 64, 36);
    let data: Uint8ClampedArray;
    try {
      data = ctx.getImageData(0, 0, 64, 36).data;
    } catch {
      throw new Error("Le CDN CapCut bloque la lecture des images (CORS). Télécharge la vidéo et dépose le fichier ici.");
    }
    if (prev) {
      let diff = 0;
      for (let i = 0; i < data.length; i += 16)
        diff += Math.abs(data[i] - prev[i]) + Math.abs(data[i + 1] - prev[i + 1]) + Math.abs(data[i + 2] - prev[i + 2]);
      const score = diff / ((data.length / 16) * 3 * 255);
      if (score > 0.18 && t > 0.05 && (coupes.length === 0 || t - coupes[coupes.length - 1] > 0.2))
        coupes.push(round(t));
    }
    prev = data;
  }
  const bornes = [0, ...coupes, round(duree)];
  const clips = bornes.slice(0, -1).map((d, i) => ({
    debut_s: d, fin_s: bornes[i + 1], duree_s: round(bornes[i + 1] - d),
  }));
  const durees = clips.map((c) => c.duree_s);
  return {
    schema: "persona-recette-template/v1",
    source,
    type: "template-capcut",
    statut: "a_valider_par_nlox",
    video: { duree_s: round(duree), largeur: video.videoWidth, hauteur: video.videoHeight },
    coupes_s: coupes,
    clips,
    stats: {
      nb_clips: clips.length,
      duree_clip_moyenne_s: round(durees.reduce((a, b) => a + b, 0) / Math.max(1, durees.length)),
      duree_clip_min_s: Math.min(...durees),
      duree_clip_max_s: Math.max(...durees),
      hook_2s_nb_clips: clips.filter((c) => c.debut_s < 2).length,
    },
    analyse_par: "analyseur navigateur du site Labo (différence d'images, seuil 0.18)",
    execution: "YourCut via Quantum MCP (coupes, beats, shake, textes, export)",
  };
}

export default function CapCutLab() {
  const [queue, setQueue] = useState<Item[]>([]);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [library, setLibrary] = useState<Recette[]>([]);
  const [siteWrite, setSiteWrite] = useState<boolean | null>(null);
  const [links, setLinks] = useState("");
  const stop = useRef(false);
  const say = (m: string) => setLog((l) => [m, ...l].slice(0, 40));
  const patch = (id: string, p: Partial<Item>) =>
    setQueue((q) => q.map((i) => (i.id === id ? { ...i, ...p } : i)));

  const loadLibrary = async () => {
    try {
      const r = await fetch("/api/capcut/recettes");
      const d = await r.json();
      setLibrary(d.recettes || []);
      setSiteWrite(Boolean(d.ecriture_site_configuree));
    } catch { say("Bibliothèque du site illisible pour l'instant."); }
  };
  useEffect(() => { loadLibrary(); }, []);

  const saveRecette = async (recette: Recette) => {
    const r = await fetch("/api/capcut/recettes", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(recette),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { say(`Recette envoyée au site (${d.total} au total). Mise à jour automatique en cours.`); loadLibrary(); return; }
    const pending = JSON.parse(localStorage.getItem(PENDING) || "[]");
    pending.push(recette);
    localStorage.setItem(PENDING, JSON.stringify(pending));
    say(`Site : ${d.error || r.status} Recette gardée en attente dans ce navigateur (${pending.length}).`);
  };

  const processItem = async (item: Item) => {
    patch(item.id, { status: "analyse…" });
    let videoUrl: string | null = null;
    let label = item.label;
    if (item.file) {
      videoUrl = URL.createObjectURL(item.file);
    } else if (item.url && /\.(mp4|webm)(\?|$)/i.test(item.url)) {
      videoUrl = item.url;
    } else if (item.url) {
      const r = await fetch(`/api/capcut/extraire?url=${encodeURIComponent(item.url)}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `Extraction ${r.status}`);
      videoUrl = d.videos[0];
      label = d.titre || item.url;
    }
    if (!videoUrl) throw new Error("Aucune vidéo à analyser.");
    const recette = await analyserVideo(videoUrl, label);
    if (item.file) URL.revokeObjectURL(videoUrl);
    patch(item.id, { status: "terminé", detail: `${recette.stats?.nb_clips} clips détectés` });
    await saveRecette(recette);
  };

  const improve = async () => {
    if (running) return;
    stop.current = false;
    setRunning(true);
    try {
      let items = queue.filter((i) => i.status !== "terminé");
      if (!items.length) {
        say("Le site cherche les templates connus dans la section Template de CapCut…");
        const r = await fetch("/api/capcut/decouvrir");
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `Découverte ${r.status}`);
        items = (d.templates as string[]).map((u) => ({
          id: crypto.randomUUID(), label: u, url: u, status: "en attente",
        }));
        if (!items.length)
          throw new Error("Aucun template public trouvé automatiquement. Colle des liens de templates ou dépose des vidéos ci-dessous, puis réappuie.");
        setQueue(items);
        say(`${items.length} templates trouvés. Analyse un par un, passage automatique au suivant.`);
      }
      for (const item of items) {
        if (stop.current) { say("Arrêté par toi. Réappuie pour reprendre."); break; }
        try { await processItem(item); }
        catch (e) {
          patch(item.id, { status: "erreur", detail: e instanceof Error ? e.message : String(e) });
          say(`Échec ${item.label} : ${e instanceof Error ? e.message : e}`);
        }
        await new Promise((r) => setTimeout(r, 1200));
      }
      say("File terminée. L'IA montage a de nouvelles recettes dans la bibliothèque du site.");
    } catch (e) {
      say(e instanceof Error ? e.message : String(e));
    } finally { setRunning(false); }
  };

  const addLinks = () => {
    const urls = links.split(/\s+/).filter((u) => u.startsWith("https://"));
    if (!urls.length) return;
    setQueue((q) => [...q, ...urls.map((u) => ({ id: crypto.randomUUID(), label: u, url: u, status: "en attente" }))]);
    setLinks("");
    say(`${urls.length} lien(s) ajouté(s) à la file.`);
  };

  const btn = "px-4 py-3 rounded-xl text-sm font-semibold min-h-[48px]";
  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-5 bg-white dark:bg-[#0F1624]">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">CapCut Templates — améliorer l'IA montage</h1>
        <p className="text-sm opacity-80 max-w-3xl">
          Un bouton, depuis n'importe quel ordinateur : le site cherche les templates publics CapCut,
          les montre un par un à l'analyseur (coupes, clips, hook), puis range chaque recette dans la
          bibliothèque du site, qui se met à jour automatiquement. L'IA ne s'améliore plus seulement
          sur un seul ordinateur.
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={improve} disabled={running} className={btn + " bg-[#1D4ED8] text-white disabled:opacity-50"}>
            {running ? "Amélioration en cours…" : "▶ Améliorer l'IA automatiquement"}
          </button>
          {running && (
            <button onClick={() => { stop.current = true; }} className={btn + " border"}>Arrêter</button>
          )}
          <a href="https://www.capcut.com/template" target="_blank" rel="noreferrer" className={btn + " border inline-flex items-center"}>
            Ouvrir CapCut · section Template (connexion)
          </a>
        </div>
        <p className="text-xs opacity-70 max-w-3xl">
          Ton compte CapCut connecté reste dans CapCut : un site ne peut pas lire ta session (sécurité du
          navigateur). L'automatique couvre les templates publics ; pour un template de ton compte,
          télécharge sa vidéo et dépose-la ci-dessous, elle suivra le même chemin.
          {siteWrite === false && " ⚠ Écriture bibliothèque du site pas encore configurée (jeton Vercel manquant) : les recettes attendront dans ce navigateur."}
          {siteWrite === true && " ✓ Bibliothèque du site branchée : chaque recette met le site à jour."}
        </p>
      </header>

      <section className="grid sm:grid-cols-2 gap-4">
        <div className="border rounded-2xl p-4 space-y-2">
          <h2 className="font-semibold">Ajouter des templates connus (liens)</h2>
          <textarea value={links} onChange={(e) => setLinks(e.target.value)} rows={3}
            placeholder="https://www.capcut.com/template-detail/… (un lien par ligne)"
            className="w-full border rounded-xl p-2 text-sm" />
          <button onClick={addLinks} className={btn + " bg-[#1D4ED8] text-white"}>Ajouter à la file</button>
        </div>
        <div className="border rounded-2xl p-4 space-y-2">
          <h2 className="font-semibold">Déposer des vidéos de templates</h2>
          <input type="file" accept="video/*" multiple aria-label="Vidéos de templates"
            onChange={(e) => {
              const files = [...(e.target.files || [])];
              setQueue((q) => [...q, ...files.map((f) => ({ id: crypto.randomUUID(), label: f.name, file: f, status: "en attente" }))]);
              if (files.length) say(`${files.length} vidéo(s) ajoutée(s). Appuie sur Améliorer.`);
            }} className="text-sm" />
          <p className="text-xs opacity-70">Analyse dans ton navigateur, vidéo jamais envoyée : seule la recette part au site.</p>
        </div>
      </section>

      <section className="grid lg:grid-cols-2 gap-4">
        <div className="border rounded-2xl p-4 space-y-2">
          <h2 className="font-semibold">File d'analyse ({queue.length})</h2>
          {queue.length === 0 && <p className="text-sm opacity-60">Vide : appuie sur Améliorer, le site ira chercher les templates.</p>}
          {queue.map((i) => (
            <div key={i.id} className="text-sm border rounded-lg p-2">
              <b>{i.status}</b> · <span className="break-all">{i.label}</span>
              {i.detail && <span className="block text-xs opacity-70">{i.detail}</span>}
            </div>
          ))}
          <h3 className="font-semibold pt-2">Journal</h3>
          {log.map((l, i) => <p key={i} className="text-xs opacity-80">{l}</p>)}
        </div>
        <div className="border rounded-2xl p-4 space-y-2">
          <h2 className="font-semibold">Bibliothèque du site ({library.length} recettes)</h2>
          <p className="text-xs opacity-70">Ce que l'IA montage connaît. Stocké dans le site, visible depuis tout ordinateur.</p>
          {library.map((r, i) => (
            <div key={i} className="text-sm border rounded-lg p-2">
              <span className="break-all">{String(r.source || "recette")}</span>
              <span className="block text-xs opacity-70">{r.stats?.nb_clips ?? "?"} clips · {String(r.statut || "")}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
