"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import CapCutLab from "./CapCutLab";

type Entry = { id: string; ts: number; task: string; agent: string; variant: "A" | "B"; status: "envoyée (démo)" | "réussie" | "erreur"; durationMs?: number; tools?: string; rating?: 1 | -1; comment?: string };
const KEY = "lab-journal-v1", POS = "lab-chat-pos-v1", CONSENT = "lab-consent-v1";

const CATALOGUE: {domaine:string; ia:{nom:string; statut:string}[]}[] = [
 {domaine:"Modélisation 3D",ia:[{nom:"TRELLIS.2",statut:"à vérifier"},{nom:"Hunyuan3D 2.x",statut:"connu"}]},
 {domaine:"Raisonnement général",ia:[{nom:"Kimi K3.1 Pro",statut:"à vérifier"},{nom:"DeepSeek V4.1 Flash",statut:"à vérifier"}]},
 {domaine:"Mathématiques & logique",ia:[{nom:"Qwen3.6 (27B)",statut:"à vérifier"},{nom:"Phi-4-reasoning",statut:"connu"}]},
 {domaine:"Physique, chimie & sciences",ia:[{nom:"MiniMax-M3",statut:"à vérifier"},{nom:"GLM-4.1V-9B-Thinking",statut:"à vérifier"}]},
 {domaine:"Raisonnement spatial",ia:[{nom:"InstantMesh",statut:"connu"},{nom:"SPAR3D",statut:"connu"}]},
 {domaine:"Images",ia:[{nom:"FLUX",statut:"connu"},{nom:"Qwen Image",statut:"connu"}]},
 {domaine:"Vidéos",ia:[{nom:"Wan",statut:"connu"},{nom:"HunyuanVideo",statut:"connu"}]},
 {domaine:"Montage vidéo",ia:[{nom:"Kdenlive",statut:"connu"},{nom:"HyperFrames",statut:"connu"}]},
 {domaine:"Contrôle agentique & navigateur",ia:[{nom:"UI-TARS",statut:"connu"},{nom:"Browser Use",statut:"connu"}]},
 {domaine:"Programmation",ia:[{nom:"Devstral Small 2 (24B)",statut:"à vérifier"},{nom:"GLM-5.2",statut:"à vérifier"}]},
 {domaine:"Audio & voix",ia:[{nom:"Whisper",statut:"connu"},{nom:"Kokoro-82M",statut:"connu"}]},
 {domaine:"Musique",ia:[{nom:"ACE-Step",statut:"connu"},{nom:"AudioCraft / MusicGen",statut:"connu"}]},
 {domaine:"Robotique",ia:[{nom:"OpenVLA",statut:"connu"},{nom:"LeRobot",statut:"connu"}]},
 {domaine:"Biologie & protéines",ia:[{nom:"Boltz-1",statut:"connu"},{nom:"ESM3",statut:"connu"}]},
 {domaine:"Météo & documents",ia:[{nom:"GraphCast",statut:"connu"},{nom:"Docling",statut:"connu"}]},
];
const TEMPLATES = [
 {nom:"Bureau recherche",desc:"Monde 1 Bureau, IA de raisonnement et navigateur, tâches d'enquête.",ia:["Phi-4-reasoning","Browser Use","Docling"],taches:["Enquêter sur une question et citer ses sources","Résumer un document en plan d'action"]},
 {nom:"Laboratoire sciences",desc:"Bureau transformé en labo : sciences, protéines, météo.",ia:["Boltz-1","ESM3","GraphCast"],taches:["Formuler une hypothèse et un protocole de test","Comparer deux prédictions et expliquer l'écart"]},
 {nom:"Studio création",desc:"Images, vidéo, musique et montage prêts à observer.",ia:["FLUX","Wan","ACE-Step","Kdenlive"],taches:["Créer un concept visuel et décrire chaque choix","Monter un plan de vidéo de 30 secondes"]},
 {nom:"Ville simulation",desc:"Agents qui vivent et décident dans le monde, raisonnement visible.",ia:["UI-TARS","Browser Use","Whisper"],taches:["Organiser une journée complète dans la ville","Réagir à un événement imprévu et expliquer"]},
 {nom:"Atelier code",desc:"Programmation et agents de code sous observation.",ia:["Devstral Small 2 (24B)","GLM-5.2","Browser Use"],taches:["Corriger un bug en expliquant la cause racine","Concevoir une fonctionnalité et ses tests"]},
 {nom:"Salle robotique & 3D",desc:"Robotique, reconstruction 3D et raisonnement spatial.",ia:["OpenVLA","LeRobot","InstantMesh","TRELLIS.2"],taches:["Planifier un déplacement sans collision","Reconstruire un objet 3D et vérifier le résultat"]},
];
const MODELS = ["Nano", "Zénith 4.2", "K3 Pro", "Ultra", "Astra"];

export default function LabShell() {
  const [tab, setTab] = useState("Espaces");
  const [chooseWorld, setChooseWorld] = useState(false);
  const [world, setWorld] = useState(1);
  const [menuOpen, setMenuOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [consent, setConsent] = useState(false);
  const [variant, setVariant] = useState<"A" | "B">("A");
  const [promptA, setPromptA] = useState("Prompt A : tâche directe.");
  const [promptB, setPromptB] = useState("Prompt B : planifier, vérifier, puis agir.");
  const [task, setTask] = useState("");
  const [selectedIa, setSelectedIa] = useState<string[]>(["Phi-4-reasoning","Browser Use"]);
  const [templateName, setTemplateName] = useState("");
  const [reasoning, setReasoning] = useState<string[]>([]);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    try { localStorage.setItem("hermes3d:onboarding:completed", "1"); setEntries(JSON.parse(localStorage.getItem(KEY) || "[]")); setConsent(localStorage.getItem(CONSENT) === "1"); const p = localStorage.getItem(POS); if (p) setPos(JSON.parse(p)); } catch {}
  }, []);
  const save = (e: Entry[]) => { setEntries(e); localStorage.setItem(KEY, JSON.stringify(e)); };
  const metrics = useMemo(() => {
    const done = entries.filter((e) => e.status !== "envoyée (démo)");
    const ok = entries.filter((e) => e.status === "réussie").length;
    const rated = entries.filter((e) => e.rating);
    return { total: entries.length, success: done.length ? Math.round((ok / done.length) * 100) : 0, errors: entries.filter((e) => e.status === "erreur").length, avgMs: done.length ? Math.round(done.reduce((s, e) => s + (e.durationMs || 0), 0) / done.length) : 0, approval: rated.length ? Math.round((rated.filter((e) => e.rating === 1).length / rated.length) * 100) : 0, tools: entries.filter((e) => e.tools).length };
  }, [entries]);

  const sendTask = () => {
    if (!task.trim()) return;
    const e: Entry = { id: crypto.randomUUID(), ts: Date.now(), task: task.trim(), agent: selectedIa[0] || "Agent démo", variant, status: "envoyée (démo)", tools: "MCP/Internet : non branchés (démo)" };
    save([e, ...entries]); setTask(""); setReasoning([`Simulation du raisonnement (${selectedIa.join(", ") || "aucune IA choisie"}) — aucune vraie IA branchée.`, "1. Comprendre la tâche et ses contraintes.", "2. Planifier les étapes et les outils nécessaires.", "3. Agir dans le monde, observer le résultat.", "4. Vérifier, corriger, puis expliquer la décision."]);
  };
  const patch = (id: string, p: Partial<Entry>) => save(entries.map((e) => (e.id === id ? { ...e, ...p } : e)));
  const exportJsonl = () => {
    if (!consent) { alert("Active d'abord le consentement : aucune donnée ne part sans accord."); return; }
    const lines = entries.map((e) => JSON.stringify({ ...e, prompt: e.variant === "A" ? promptA : promptB })).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines], { type: "application/jsonl" })); a.download = "feedback-agents.jsonl"; a.click();
  };
  const onPointerDown = (ev: React.PointerEvent) => { const r = (ev.currentTarget as HTMLElement).parentElement!.getBoundingClientRect(); drag.current = { dx: ev.clientX - r.left, dy: ev.clientY - r.top }; (ev.target as HTMLElement).setPointerCapture(ev.pointerId); };
  const onPointerMove = (ev: React.PointerEvent) => { if (!drag.current) return; const x = Math.max(0, Math.min(innerWidth - 280, ev.clientX - drag.current.dx)); const y = Math.max(0, Math.min(innerHeight - 90, ev.clientY - drag.current.dy)); setPos({ x, y }); };
  const onPointerUp = () => { if (pos) localStorage.setItem(POS, JSON.stringify(pos)); drag.current = null; };

  const btn = "w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-blue-50 dark:hover:bg-white/10 min-h-[40px]";
  return (
    <div className="flex h-full w-full">
      <button onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu contrôle" className="sm:hidden fixed top-2 left-2 z-[60] rounded-full bg-[#1D4ED8] text-white w-11 h-11">☰</button>
      <aside className={`${menuOpen ? "flex" : "hidden"} sm:flex flex-col w-[78vw] sm:w-[300px] shrink-0 border-r overflow-y-auto p-3 space-y-2 bg-white dark:bg-[#0F1624] absolute sm:static z-50 h-full`}>
        <button onClick={() => setChooseWorld(true)} className={btn + " bg-[#1D4ED8] text-white font-semibold"}>+ New Space</button>
        {chooseWorld && (
          <div className="border rounded-2xl p-3 space-y-3 bg-blue-50 dark:bg-white/10 max-h-[75vh] overflow-y-auto" role="dialog" aria-label="Choisir un monde, un template et des IA">
            <p className="font-semibold text-sm">Choisir un monde</p>
            <button onClick={() => { setWorld(1); }} className={btn + " bg-white dark:bg-white/15 font-semibold"}>Monde 1 — Bureau{world === 1 ? " (actif)" : ""}</button>
            <button disabled className={btn + " opacity-50"}>Monde 2 — à venir</button>
            <button disabled className={btn + " opacity-50"}>Monde 3 — à venir</button>
            <p className="font-semibold text-sm pt-1">Templates prêts à l'emploi (monde + IA déjà placées)</p>
            {TEMPLATES.map((t) => (
              <div key={t.nom} className="border rounded-xl p-2 bg-white dark:bg-white/10 space-y-1">
                <p className="font-semibold text-sm">{t.nom}</p><p className="text-xs opacity-70">{t.desc}</p>
                <p className="text-xs">IA : {t.ia.join(", ")}</p><p className="text-xs opacity-70">Départ : {t.taches.join(" · ")}</p>
                <button onClick={() => { setWorld(1); setSelectedIa(t.ia); setTemplateName(t.nom); setTask(t.taches[0]); setChooseWorld(false); }} className={btn + " bg-[#1D4ED8] text-white"}>Utiliser ce template</button>
              </div>
            ))}
            <p className="font-semibold text-sm pt-1">Choisir les IA (30, par domaine)</p>
            <p className="text-xs opacity-70">Simulation du raisonnement seulement : aucune vraie IA branchée pour l'instant. « À vérifier » = nom/licence à revérifier avant branchement.</p>
            {CATALOGUE.map((g) => (
              <div key={g.domaine} className="space-y-1"><p className="text-xs font-bold uppercase opacity-60">{g.domaine}</p>
              {g.ia.map((ia) => (
                <label key={ia.nom} className="flex gap-2 items-center text-sm min-h-[36px]"><input type="checkbox" checked={selectedIa.includes(ia.nom)} onChange={(e) => setSelectedIa(e.target.checked ? [...selectedIa, ia.nom] : selectedIa.filter((x) => x !== ia.nom))} />{ia.nom}<span className="text-[11px] border rounded-full px-2 py-0.5">{ia.statut}</span></label>
              ))}</div>
            ))}
            <button onClick={() => setChooseWorld(false)} className={btn + " bg-[#1D4ED8] text-white font-semibold"}>Entrer dans le monde ({selectedIa.length} IA choisies)</button>
            <button onClick={() => setChooseWorld(false)} className={btn}>Annuler</button>
          </div>
        )}
        {["Espaces", "CapCut Templates", "Library", "Modèles", "Connecteurs", "Amélioration", "Paramètres", "Documentation"].map((t) => (
          <button key={t} onClick={() => setTab(t)} className={btn + (tab === t ? " bg-blue-100 dark:bg-white/15 font-semibold" : "")}>{t}</button>
        ))}
        {tab === "Modèles" && MODELS.map((m) => <div key={m} className="px-3 py-2 text-sm border rounded-lg">{m}<span className="block text-xs opacity-60">Normal · Ultra · Max</span></div>)}
        {tab === "Library" && <p className="text-sm px-2 opacity-70">Agents, tâches et ressources des expériences. Agents actuels : démonstration honnête.</p>}
        {tab === "Espaces" && (
          <div className="space-y-2 text-sm">
            <p className="px-2 opacity-70">Choisis un monde. Donne une tâche via la mini barre flottante déplaçable.</p>
            <button className={btn + " bg-blue-100 dark:bg-white/15 font-semibold"}>Monde 1 — Bureau (actif)</button>
            <button disabled className={btn + " opacity-50"}>Monde 2 — à venir</button>
            <button disabled className={btn + " opacity-50"}>Monde 3 — à venir</button>
          </div>
        )}
        {tab === "Connecteurs" && (
          <div className="text-sm px-2 space-y-2">
            <p><b>Quantum MCP</b> — non branché aux agents démo. Voir docs/MCP-QUANTUM.md.</p>
            <p><b>Plazmi</b> (mode supplémentaire, via plazmi-connect MIT) — monde insulaire où un agent a une maison et un jardin. État : <b>non connecté</b>, aucun faux succès. Connexion réelle : compte plazmi.gg, MCP <code>https://plazmi.gg/plugin/mcp</code> (OAuth, sans clé) ou <code>https://plazmi.gg/mcp</code> avec clé Plazmi. Voir docs/PLAZMI.md.</p>
            <a className="underline text-[#1D4ED8]" href="https://plazmi.gg" target="_blank" rel="noreferrer">Ouvrir plazmi.gg</a>
          </div>
        )}
        {tab === "Documentation" && <p className="text-sm px-2 opacity-70">Boucle : observer → noter → exporter → évaluer → améliorer prompt/modèle → retester. Voir docs/AMELIORATION-CONTINUE.md.</p>}
        {tab === "Paramètres" && <p className="text-sm px-2 opacity-70">Thème selon l'appareil. Aucune donnée envoyée sans accord.</p>}
        {tab === "Amélioration" && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2">
              {[["Expériences", metrics.total], ["Réussite %", metrics.success], ["Erreurs", metrics.errors], ["Temps moy. ms", metrics.avgMs], ["Approbation %", metrics.approval], ["Usages outils notés", metrics.tools]].map(([k, v]) => (
                <div key={k as string} className="border rounded-lg p-2"><b className="block text-lg">{v}</b>{k}</div>
              ))}
            </div>
            <label className="flex gap-2 items-start"><input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); localStorage.setItem(CONSENT, e.target.checked ? "1" : "0"); }} /> J'autorise l'export local de mon feedback pour évaluation/entraînement futur. Rien n'est envoyé automatiquement.</label>
            <div className="flex gap-2"><button onClick={() => setVariant("A")} className={btn + (variant === "A" ? " bg-blue-100" : "")}>Variante A</button><button onClick={() => setVariant("B")} className={btn + (variant === "B" ? " bg-blue-100" : "")}>Variante B</button></div>
            <textarea value={promptA} onChange={(e) => setPromptA(e.target.value)} className="w-full border rounded-lg p-2" aria-label="Prompt A" />
            <textarea value={promptB} onChange={(e) => setPromptB(e.target.value)} className="w-full border rounded-lg p-2" aria-label="Prompt B" />
            <button onClick={exportJsonl} className={btn + " bg-[#1D4ED8] text-white"}>Exporter le feedback (JSONL)</button>
            <h3 className="font-semibold">Journal d'expériences</h3>
            {entries.length === 0 && <p className="opacity-60">Aucune tâche pour l'instant.</p>}
            {entries.map((e) => (
              <div key={e.id} className="border rounded-lg p-2 space-y-1">
                <p><b>{e.agent}</b> · variante {e.variant} · {e.status}</p><p>{e.task}</p><p className="text-xs opacity-60">{e.tools}</p>
                <div className="flex gap-2">
                  <button aria-label="Pouce haut" onClick={() => patch(e.id, { rating: 1 })} className={e.rating === 1 ? "font-bold" : ""}>👍</button>
                  <button aria-label="Pouce bas" onClick={() => patch(e.id, { rating: -1 })} className={e.rating === -1 ? "font-bold" : ""}>👎</button>
                  <button onClick={() => patch(e.id, { status: "réussie", durationMs: Date.now() - e.ts })}>Réussie</button>
                  <button onClick={() => patch(e.id, { status: "erreur", durationMs: Date.now() - e.ts })}>Erreur</button>
                </div>
                <input placeholder="Commentaire…" defaultValue={e.comment || ""} onBlur={(ev) => patch(e.id, { comment: ev.target.value })} className="w-full border rounded p-1" />
              </div>
            ))}
          </div>
        )}
      </aside>
      <section className="flex-1 relative min-w-0">
        {tab === "CapCut Templates" ? (
          <CapCutLab />
        ) : (
          <iframe title="Monde virtuel des agents" src="/office" className="absolute inset-0 w-full h-full border-0" />
        )}
        <div style={{ ...(pos ? { left: pos.x, top: pos.y } : { right: 12, bottom: 12 }), display: tab === "CapCut Templates" ? "none" : undefined }} className="fixed z-50 w-[280px] max-w-[86vw] rounded-2xl shadow-xl border bg-white dark:bg-[#151E32] p-2">
          <div onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} className="cursor-move touch-none text-xs font-semibold px-1 pb-1 select-none">⠿ Parler aux agents (déplaçable)</div>
          <div className="flex gap-2">
            <input value={task} onChange={(e) => setTask(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendTask()} placeholder="Donner une tâche…" className="flex-1 min-w-0 border rounded-full px-3 py-2 text-sm" />
            <button onClick={sendTask} className="rounded-full bg-[#1D4ED8] text-white px-3 min-h-[40px]">Envoyer</button>
          </div>
          <p className="text-[11px] opacity-60 px-1 pt-1">Démo : tâche journalisée localement, vraie IA/MCP pas encore branchés.{templateName ? ` Template : ${templateName}.` : ""} IA : {selectedIa.join(", ") || "aucune"}.</p>
          {reasoning.length > 0 && <div className="text-[11px] px-1 pt-1 space-y-0.5 max-h-32 overflow-y-auto">{reasoning.map((r) => <p key={r}>{r}</p>)}</div>}
        </div>
      </section>
    </div>
  );
}
