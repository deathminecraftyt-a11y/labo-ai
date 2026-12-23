"use client";
import { useEffect, useRef, useState } from "react";

// Page unique de Persona dans le site : Persona VOIT vraiment chaque vidéo.
// 1) Le serveur du site découvre les templates publics CapCut et extrait
//    leur vidéo d'aperçu, servie par le relais du site (/api/capcut/video)
//    pour que le navigateur puisse la lire et l'analyser (CORS/iOS).
// 2) La vidéo joue EN DIRECT dans l'écran Persona ci-dessous, visible par
//    Nlox, pendant que l'analyse mesure image par image : coupes, mouvement,
//    flashs, rythme. Ce n'est pas une redirection vers CapCut.
// 3) Chaque recette part dans la bibliothèque du site (mise à jour auto).
// Limite honnête : le compte CapCut connecté ne peut pas être lu par le site
// (sécurité du navigateur) ; seuls les templates publics sont automatiques.

type Item = { id: string; label: string; url?: string; file?: File; status: string; detail?: string };
type Recette = Record<string, unknown> & {
  source?: string;
  stats?: { nb_clips?: number; [k: string]: number | undefined };
};
type Live = { titre: string; t: number; duree: number; coupes: number; mouvement: number; flashs: number; vignettes: string[] };

const PENDING = "labo-capcut-recettes-en-attente-v1";
const round = (n: number) => Math.round(n * 1000) / 1000;
const CATEGORIES = ["Format/hook", "Clips/placement", "Texte", "Animations", "Transitions", "Effets/shakes", "Musique/beats", "SFX", "Synchronisation", "Personnages", "Reproductibilité YourCut"];

export default function CapCutLab() {
  const [queue, setQueue] = useState<Item[]>([]);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [library, setLibrary] = useState<Recette[]>([]);
  const [siteWrite, setSiteWrite] = useState<boolean | null>(null);
  const [links, setLinks] = useState("");
  const [live, setLive] = useState<Live | null>(null);
  const stop = useRef(false);
  const screen = useRef<HTMLVideoElement>(null);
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

  // Persona regarde la vidéo en direct dans son écran et mesure chaque image.
  const regarderVideo = async (src: string, source: string): Promise<Recette> => {
    const video = screen.current;
    if (!video) throw new Error("Écran Persona introuvable.");
    video.muted = true; video.playsInline = true; video.loop = false;
    video.src = src;
    await new Promise<void>((ok, ko) => {
      const timer = setTimeout(() => ko(new Error("Chargement vidéo trop lent.")), 30000);
      video.onloadedmetadata = () => { clearTimeout(timer); ok(); };
      video.onerror = () => { clearTimeout(timer); ko(new Error("Vidéo illisible (lien expiré ou bloqué).")); };
    });
    const duree = video.duration;
    if (!isFinite(duree) || duree <= 0) throw new Error("Durée vidéo inconnue.");
    const canvas = document.createElement("canvas");
    canvas.width = 64; canvas.height = 36;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const thumb = document.createElement("canvas");
    thumb.width = 90; thumb.height = 160;
    const tctx = thumb.getContext("2d")!;
    let prev: Uint8ClampedArray | null = null;
    let prevLum = 0;
    const coupes: number[] = [];
    const mouvements: { t: number; score: number }[] = [];
    const flashs: number[] = [];
    const vignettes: string[] = [];
    let lastSample = -1;
    let lastThumb = -1;
    let maxLum = 0;
    let ecranNoir = false;
    setLive({ titre: source, t: 0, duree, coupes: 0, mouvement: 0, flashs: 0, vignettes: [] });
    await video.play().catch(() => { throw new Error("Lecture bloquée par le navigateur : appuie encore sur Améliorer."); });
    await new Promise<void>((resolve) => {
      const tick = () => {
        if (video.currentTime > 2.5 && maxLum < 0.01) { ecranNoir = true; resolve(); return; }
        if (stop.current || video.ended || video.currentTime >= duree - 0.03) { resolve(); return; }
        const t = video.currentTime;
        if (t - lastSample >= 0.1 && video.readyState >= 2) {
          lastSample = t;
          ctx.drawImage(video, 0, 0, 64, 36);
          let data: Uint8ClampedArray | null = null;
          try { data = ctx.getImageData(0, 0, 64, 36).data; } catch { data = null; }
          if (data) {
            let lum = 0;
            for (let i = 0; i < data.length; i += 16) lum += data[i] + data[i + 1] + data[i + 2];
            lum /= (data.length / 16) * 3 * 255;
            maxLum = Math.max(maxLum, lum);
            if (prev) {
              let diff = 0;
              for (let i = 0; i < data.length; i += 16)
                diff += Math.abs(data[i] - prev[i]) + Math.abs(data[i + 1] - prev[i + 1]) + Math.abs(data[i + 2] - prev[i + 2]);
              const score = diff / ((data.length / 16) * 3 * 255);
              mouvements.push({ t: round(t), score: round(score) });
              if (score > 0.18 && t > 0.05 && (coupes.length === 0 || t - coupes[coupes.length - 1] > 0.2)) coupes.push(round(t));
              if (lum - prevLum > 0.25) flashs.push(round(t));
              if (t - lastThumb >= Math.max(0.8, duree / 12)) {
                lastThumb = t;
                tctx.drawImage(video, 0, 0, 90, 160);
                try { vignettes.push(thumb.toDataURL("image/jpeg", 0.6)); } catch { /* vignette optionnelle */ }
              }
              setLive({ titre: source, t, duree, coupes: coupes.length, mouvement: score, flashs: flashs.length, vignettes: [...vignettes] });
            }
            prev = data; prevLum = lum;
          }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      setTimeout(resolve, (duree + 5) * 1000);
    });
    video.pause();
    if (stop.current) throw new Error("Arrêté par toi.");
    if (ecranNoir) throw new Error("Vidéo noire dans ce navigateur (codec HEVC non lu) : essai de la variante suivante.");
    const bornes = [0, ...coupes, round(duree)];
    const clips = bornes.slice(0, -1).map((d, i) => ({ debut_s: d, fin_s: bornes[i + 1], duree_s: round(bornes[i + 1] - d) }));
    const durees = clips.map((c) => c.duree_s);
    const moy = mouvements.length ? mouvements.reduce((a, m) => a + m.score, 0) / mouvements.length : 0;
    return {
      schema: "persona-recette-template/v1",
      source, type: "template-capcut", statut: "a_valider_par_nlox",
      skill_analyse_obligatoire: "style-analyse-complete-montage",
      categories_analysees: CATEGORIES,
      video: { duree_s: round(duree), largeur: video.videoWidth, hauteur: video.videoHeight },
      coupes_s: coupes, clips, flashs_s: flashs,
      mouvement: { moyen: round(moy), pics: [...mouvements].sort((a, b) => b.score - a.score).slice(0, 10) },
      stats: {
        nb_clips: clips.length,
        duree_clip_moyenne_s: round(durees.reduce((a, b) => a + b, 0) / Math.max(1, durees.length)),
        duree_clip_min_s: Math.min(...durees), duree_clip_max_s: Math.max(...durees),
        hook_2s_nb_clips: clips.filter((c) => c.debut_s < 2).length,
      },
      analyse_par: "Persona regarde la vidéo en direct dans la page du site (mesures image par image)",
      execution: "YourCut via Quantum MCP (coupes, beats, shake, textes, export)",
    };
  };

  const processItem = async (item: Item) => {
    patch(item.id, { status: "Persona regarde…" });
    const candidates: { src: string; label: string }[] = [];
    if (item.file) candidates.push({ src: URL.createObjectURL(item.file), label: item.label });
    else if (item.url && /\.(mp4|webm)(\?|$)/i.test(item.url)) candidates.push({ src: item.url, label: item.label });
    else if (item.url) {
      const r = await fetch(`/api/capcut/extraire?url=${encodeURIComponent(item.url)}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `Extraction ${r.status}`);
      for (const v of d.videos as string[])
        candidates.push({ src: `/api/capcut/video?url=${encodeURIComponent(v)}`, label: d.titre || item.url });
    }
    if (!candidates.length) throw new Error("Aucune vidéo à analyser.");
    let lastError: Error | null = null;
    for (const c of candidates) {
      try {
        const recette = await regarderVideo(c.src, c.label);
        patch(item.id, { status: "terminé", detail: `${recette.stats?.nb_clips} clips vus et mesurés` });
        await saveRecette(recette);
        return;
      } catch (e) { lastError = e instanceof Error ? e : new Error(String(e)); if (stop.current) throw lastError; }
    }
    throw lastError || new Error("Analyse impossible.");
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
        items = (d.templates as string[]).map((u) => ({ id: crypto.randomUUID(), label: u, url: u, status: "en attente" }));
        if (!items.length)
          throw new Error("Aucun template public trouvé automatiquement. Colle des liens de templates ou dépose des vidéos ci-dessous, puis réappuie.");
        setQueue(items);
        say(`${items.length} templates trouvés. Persona les regarde un par un dans son écran, passage automatique au suivant.`);
      }
      for (const item of items) {
        if (stop.current) { say("Arrêté par toi. Réappuie pour reprendre."); break; }
        try { await processItem(item); }
        catch (e) {
          patch(item.id, { status: "erreur", detail: e instanceof Error ? e.message : String(e) });
          say(`Échec ${item.label} : ${e instanceof Error ? e.message : e}`);
        }
        await new Promise((r) => setTimeout(r, 800));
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
        <h1 className="text-2xl font-bold">CapCut Templates — Persona regarde et apprend</h1>
        <p className="text-sm opacity-80 max-w-3xl">
          Voici la page unique de Persona : chaque template joue <b>en direct dans son écran</b> ci-dessous,
          Persona le regarde image par image (coupes, mouvement, flashs, rythme) et range la recette dans
          la bibliothèque du site. Tu vois exactement ce qu'il voit.
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={improve} disabled={running} className={btn + " bg-[#1D4ED8] text-white disabled:opacity-50"}>
            {running ? "Persona regarde…" : "▶ Améliorer l'IA automatiquement"}
          </button>
          {running && <button onClick={() => { stop.current = true; }} className={btn + " border"}>Arrêter</button>}
        </div>
        <p className="text-xs opacity-70 max-w-3xl">
          Templates publics automatiques. Ton compte CapCut reste dans CapCut (un site ne peut pas lire ta
          session) : pour un template de ton compte, dépose sa vidéo ci-dessous, Persona la regardera pareil.
          {siteWrite === false && " ⚠ Écriture bibliothèque pas encore configurée : recettes en attente dans ce navigateur."}
          {siteWrite === true && " ✓ Bibliothèque du site branchée : chaque recette met le site à jour."}
        </p>
      </header>

      <section className="border-2 border-[#1D4ED8] rounded-2xl p-4 space-y-3" aria-label="Écran Persona">
        <h2 className="font-semibold">👁 Écran de Persona — ce qu'il voit en direct</h2>
        <div className="flex flex-col sm:flex-row gap-4">
          <video ref={screen} muted playsInline controls className="w-full sm:w-[270px] aspect-[9/16] max-h-[480px] bg-black rounded-xl object-contain" />
          <div className="flex-1 space-y-2 text-sm">
            {live ? (
              <>
                <p className="break-all"><b>Template :</b> {live.titre}</p>
                <p><b>Temps :</b> {live.t.toFixed(1)} / {live.duree.toFixed(1)} s · <b>Coupes vues :</b> {live.coupes} · <b>Flashs :</b> {live.flashs}</p>
                <div>
                  <p className="text-xs opacity-70">Mouvement mesuré maintenant</p>
                  <div className="h-3 rounded bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div className="h-full bg-[#1D4ED8] transition-all" style={{ width: `${Math.min(100, live.mouvement * 300)}%` }} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {live.vignettes.map((v, i) => <img key={i} src={v} alt="" className="w-10 h-[71px] object-cover rounded" />)}
                </div>
              </>
            ) : (
              <p className="opacity-70">Écran prêt. Appuie sur « Améliorer l'IA automatiquement » : le premier template apparaîtra ici et Persona le regardera jusqu'au bout, puis passera au suivant tout seul.</p>
            )}
            <div>
              <p className="text-xs opacity-70 mb-1">Persona analyse toujours tout (skill obligatoire) :</p>
              <div className="flex flex-wrap gap-1">
                {CATEGORIES.map((c) => <span key={c} className="text-xs border rounded-full px-2 py-1">{c}</span>)}
              </div>
            </div>
          </div>
        </div>
      </section>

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
          <p className="text-xs opacity-70">Persona la regarde dans son écran, vidéo jamais envoyée : seule la recette part au site.</p>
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
