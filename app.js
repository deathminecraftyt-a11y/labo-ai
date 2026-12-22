// Labo AI — démo visuelle locale. Aucun appel réseau, aucune IA branchée.
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
$$('.nav').forEach(b=>b.onclick=()=>{$$('.nav').forEach(x=>x.classList.toggle('active',x===b));
  $$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+b.dataset.view));
  $('#sidebar').classList.remove('open');});
$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');
const setDark=d=>{document.body.classList.toggle('dark',d);$('#darkToggle').checked=d;localStorage.setItem('labo-theme',d?'dark':'light');};
$('#themeBtn').onclick=()=>setDark(!document.body.classList.contains('dark'));
$('#darkToggle').onchange=e=>setDark(e.target.checked);
setDark(localStorage.getItem('labo-theme')?localStorage.getItem('labo-theme')==='dark':matchMedia('(prefers-color-scheme: dark)').matches);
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

// ---- Monde du Labo : espace explorable 100 % local (canvas, aucun réseau) ----
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('show'),2600);};
$$('.icon').forEach(b=>b.onclick=()=>toast(b.getAttribute('aria-label')+' : non branché dans cette démo visuelle.'));
$$('.hist').forEach(b=>b.onclick=()=>toast('Historique de démonstration — aucune conversation réelle.'));
const ZONES=[
 {view:'accueil',name:'Accueil',icon:'💬',x:110,y:100,desc:'Conversation démo locale.'},
 {view:'modeles',name:'Modèles',icon:'✦',x:440,y:90,desc:'Nano, Zénith 4.2, K3 Pro, Ultra, Astra.'},
 {view:'library',name:'Library',icon:'▦',x:770,y:100,desc:'Documents, images, projets (démo).'},
 {view:'connecteurs',name:'Connecteurs',icon:'⛓',x:110,y:450,desc:'Aperçu visuel, rien de branché.'},
 {view:'parametres',name:'Paramètres',icon:'⚙',x:440,y:470,desc:'Thème clair/sombre, animations.'},
 {view:'docs',name:'Documentation',icon:'☰',x:770,y:450,desc:'À propos, règles, confidentialité.'}];
$('#zones').innerHTML=ZONES.map(z=>`<article class="card"><h3>${z.icon} ${z.name}</h3><p>${z.desc}</p><button class="btn primary zone-go" data-go="${z.view}">Aller</button></article>`).join('');
const goView=v=>{const b=$(`.nav[data-view="${v}"]`);if(b)b.click();};
$$('.zone-go').forEach(b=>b.onclick=()=>goView(b.dataset.go));
const cv=$('#world'),ctx=cv.getContext('2d');
const saved=JSON.parse(localStorage.getItem('labo-monde')||'null');
const P={x:saved?.x??440,y:saved?.y??280,r:16,speed:3.2};
const keys={},touch={x:0,y:0};let near=null,raf=null;
const css=v=>getComputedStyle(document.body).getPropertyValue(v).trim();
function draw(){
 const W=cv.width,H=cv.height,dark=document.body.classList.contains('dark');
 ctx.fillStyle=dark?'#0d1526':'#dbeafe';ctx.fillRect(0,0,W,H);
 ctx.strokeStyle=dark?'rgba(59,130,246,.18)':'rgba(29,78,216,.15)';ctx.lineWidth=1;
 for(let x=0;x<W;x+=44){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
 for(let y=0;y<H;y+=44){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
 ctx.fillStyle=dark?'#16233f':'#bfdbfe';ctx.beginPath();ctx.ellipse(440,280,150,86,0,0,7);ctx.fill();
 ctx.fillStyle=css('--muted');ctx.font='600 15px system-ui';ctx.textAlign='center';ctx.fillText('Place centrale du Labo',440,285);
 for(const z of ZONES){const hot=near===z;
  ctx.fillStyle=hot?css('--anchor'):(dark?'#1e293b':'#ffffff');
  ctx.strokeStyle=css('--anchor');ctx.lineWidth=hot?3:2;
  ctx.beginPath();ctx.roundRect(z.x-74,z.y-46,148,92,16);ctx.fill();ctx.stroke();
  ctx.font='30px system-ui';ctx.fillText(z.icon,z.x,z.y-2);
  ctx.fillStyle=hot?'#fff':css('--text');ctx.font='700 16px system-ui';ctx.fillText(z.name,z.x,z.y+28);}
 ctx.fillStyle=css('--anchor');ctx.beginPath();ctx.arc(P.x,P.y,P.r,0,7);ctx.fill();
 ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();
 ctx.fillStyle='#fff';ctx.font='800 15px system-ui';ctx.fillText('N',P.x,P.y+5);
}
function step(){
 let dx=(keys.right?1:0)-(keys.left?1:0)+touch.x,dy=(keys.down?1:0)-(keys.up?1:0)+touch.y;
 const m=Math.hypot(dx,dy);if(m>0){dx/=Math.max(m,1);dy/=Math.max(m,1);
  P.x=Math.min(856,Math.max(24,P.x+dx*P.speed));P.y=Math.min(536,Math.max(24,P.y+dy*P.speed));
  localStorage.setItem('labo-monde',JSON.stringify({x:Math.round(P.x),y:Math.round(P.y)}));}
 near=ZONES.find(z=>Math.abs(z.x-P.x)<92&&Math.abs(z.y-P.y)<80)||null;
 $('#zoneLabel').textContent=near?near.icon+' '+near.name:'Place centrale';
 const eb=$('#enterBtn');eb.disabled=!near;eb.textContent=near?'Entrer : '+near.name:'Entrer';
 draw();if($('#view-monde').classList.contains('active'))raf=requestAnimationFrame(step);else raf=null;
}
const startWorld=()=>{if(!raf)raf=requestAnimationFrame(step);};
$$('.nav').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.view==='monde'){startWorld();setTimeout(()=>cv.focus(),60);}}));
const KEYMAP={ArrowUp:'up',KeyW:'up',KeyZ:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',KeyQ:'left',ArrowRight:'right',KeyD:'right'};
addEventListener('keydown',e=>{if(!$('#view-monde').classList.contains('active'))return;
 if(e.code==='Enter'&&near&&document.activeElement===cv){goView(near.view);return;}
 const d=KEYMAP[e.code];if(d){keys[d]=true;e.preventDefault();}});
addEventListener('keyup',e=>{const d=KEYMAP[e.code];if(d)keys[d]=false;});
$$('.pad button').forEach(b=>{const d=b.dataset.dir;
 const on=e=>{e.preventDefault();keys[d]=true;startWorld();},off=()=>keys[d]=false;
 b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointerleave',off);b.addEventListener('pointercancel',off);});
let drag=null;
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);});
cv.addEventListener('pointermove',e=>{if(!drag)return;touch.x=Math.max(-1,Math.min(1,(e.clientX-drag.x)/40));touch.y=Math.max(-1,Math.min(1,(e.clientY-drag.y)/40));});
const endDrag=()=>{drag=null;touch.x=touch.y=0;};
cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);
$('#enterBtn').onclick=()=>{if(near)goView(near.view);};
new MutationObserver(()=>{if($('#view-monde').classList.contains('active'))draw();}).observe(document.body,{attributes:true,attributeFilter:['class']});
draw();

// Liens directs : #monde, #modeles, … ouvrent la vue correspondante.
const openHash=()=>{const v=location.hash.slice(1);if(v&&$(`.nav[data-view="${v}"]`))goView(v);};
addEventListener('hashchange',openHash);openHash();
