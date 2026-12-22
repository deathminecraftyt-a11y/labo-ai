// Labo AI — démo visuelle locale. Aucun appel réseau, aucune IA branchée.
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
$$('.nav').forEach(b=>b.onclick=()=>{$$('.nav').forEach(x=>x.classList.toggle('active',x===b));
  $$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+b.dataset.view));
  $('#sidebar').classList.remove('open');});
$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');
const setDark=d=>{document.body.classList.toggle('dark',d);$('#darkToggle').checked=d;localStorage.setItem('labo-theme',d?'dark':'light');};
$('#themeBtn').onclick=()=>setDark(!document.body.classList.contains('dark'));
$('#darkToggle').onchange=e=>setDark(e.target.checked);
setDark(localStorage.getItem('labo-theme')==='dark');
$('#animToggle').onchange=e=>document.body.classList.toggle('noanim',!e.target.checked);

const MODELS=[['Nano','Rapide et léger, pour les demandes simples.'],['Zénith 4.2','Le modèle par défaut, équilibré au quotidien.'],
['K3 Pro','Raisonnement renforcé pour les sujets complexes.'],['Ultra','Équipe d’agents spécialisés en parallèle.'],
['Astra','Le plus puissant, vérification croisée maximale.']];
const EFFORTS=[['Normal','Réponse directe rapide.'],['Ultra','Plan + agents spécialisés + synthèse.'],['Max','Équipe maximale + vérification croisée.']];
const card=(t,d)=>`<article class="card"><h3>${t}</h3><p>${d}</p></article>`;
$('#models').innerHTML=MODELS.map(m=>card(m[0],m[1])).join('');
$('#efforts').innerHTML=EFFORTS.map(m=>card(m[0],m[1])).join('');
$('#library').innerHTML=[['Documents','Tes fichiers et artefacts (démo).'],['Images','Galerie visuelle (démo).'],['Projets','Espaces de travail (démo).'],['Favoris','Éléments épinglés (démo).']].map(m=>card(m[0],m[1])).join('');
$('#connecteurs')||0;
$('#connectors').innerHTML=[['GitHub','Dépôts et code.'],['Google Drive','Fichiers et documents.'],['Notion','Notes et pages.'],['Slack','Messages d’équipe.']].map(m=>card(m[0],m[1]+' Non branché dans la démo.')).join('');

function addMsg(text,cls){const d=document.createElement('div');d.className='msg '+cls;d.textContent=text;$('#messages').append(d);d.scrollIntoView({behavior:'smooth'});}
$('#composer').onsubmit=e=>{e.preventDefault();const v=$('#input').value.trim();if(!v)return;
  addMsg(v,'me');$('#input').value='';
  setTimeout(()=>addMsg(`[Démo visuelle — aucune IA branchée]\nTu as écrit : « ${v} »\nModèle affiché : ${$('#modelSelect').value} · Effort : ${$('#effortSelect').value}.\nBranche un vrai moteur pour obtenir de vraies réponses.`,'demo'),350);};
$$('.chip').forEach(c=>c.onclick=()=>{$('#input').value=c.textContent;$('#composer').requestSubmit();});
$('#newChat').onclick=()=>{$('#messages').innerHTML='';};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
