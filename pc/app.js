const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CHECK = '<svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg>';
const DAY_ORDER = [1,2,3,4,5,6,0], DL = {0:'D',1:'L',2:'M',3:'M',4:'J',5:'V',6:'S'}, DS = ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
const LISTS = [
  ['today', "Aujourd'hui", '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'],
  ['none', 'Quand je veux', '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>'],
  ['upcoming', 'À venir', '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>'],
  ['all', 'Toutes', '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="4" cy="7" r=".5"/></svg>'],
  ['done', 'Terminées', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16 9.8"/></svg>']
];
let view = 'today', sel = null, q = '', newId = null, hideDone = false;
try{ hideDone = !!JSON.parse(localStorage.getItem('rituel.wdg') || '{}').hide; }catch(e){}
const WIDGET = new URLSearchParams(location.search).get('widget') === '1';
if(WIDGET){
  document.body.classList.add('wdg');
  view = 'day';
  const setLock = on => { document.body.classList.toggle('locked', !!on); document.documentElement.classList.toggle('lk', !!on);
    const p = document.getElementById('lkPath'); if(p) p.setAttribute('d', on ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V8a4 4 0 0 1 7.5-2');
    const b = document.getElementById('wLock'); if(b) b.title = on ? 'Déverrouiller (pour déplacer)' : 'Verrouiller la position'; };
  const tg = (id, on) => { const b = document.getElementById(id); if(b) b.classList.toggle('on', !!on); };
  window.rw.state().then(s => { setLock(s.lock); tg('sPin', s.top); tg('sBell', s.mute); document.documentElement.classList.toggle('muted', !!s.mute); });
  setTimeout(() => tg('sEye', hideDone), 0);
  if(window.rw.onLock) window.rw.onLock((e, on) => setLock(on));
}

const dateLabel = k => {
  const t = today();
  if(k === t) return "Aujourd'hui";
  if(k === key(addDays(new Date(), 1))) return 'Demain';
  if(k === key(addDays(new Date(), -1))) return 'Hier';
  const s = fromKey(k).toLocaleDateString('fr-BE', {weekday: 'long', day: 'numeric', month: 'long'});
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const schedText = days => {
  const s = [...days].sort().join(',');
  if(days.length === 7) return 'Chaque jour';
  if(s === '1,2,3,4,5') return 'En semaine';
  if(s === '0,6') return 'Week-end';
  return DAY_ORDER.filter(d => days.includes(d)).map(d => DS[d]).join(' · ');
};
function buckets(){
  const t = today(), b = {late: [], today: [], todayN: [], none: [], upcoming: [], rec: [], recAll: [], done: []};
  tasks().forEach(x => {
    if(isRec(x)){ b.recAll.push(x); if(recDone(x, t)) b.done.push(x); else if(recDue(x, t)) b.today.push(x); else b.rec.push(x); return; }
    if(x.done){ b.done.push(x); return; }
    if(!x.date) b.none.push(x);
    else if(x.date < t) b.late.push(x);
    else if(x.date === t){ b.today.push(x); b.todayN.push(x); }
    else b.upcoming.push(x);
  });
  for(const k in b) b[k].sort(bySort);
  b.upcoming.sort((a, c) => a.date.localeCompare(c.date));
  b.done.sort((a, c) => (c.doneAt || 0) - (a.doneAt || 0));
  return b;
}
function sections(){
  const b = buckets();
  const f = arr => q ? arr.filter(x => x.title.toLowerCase().includes(q)) : arr;
  switch(view){
    case 'day': { const t = today(), dn = b.done.filter(x => isRec(x) ? recDone(x, t) : x.doneAt && key(new Date(x.doneAt)) === t);
      return [['late', 'EN RETARD', f(b.late)], ['', "AUJOURD'HUI", f(b.todayN)], ['', 'RÉCURRENTES', f(b.today.filter(isRec))], ['', 'QUAND JE VEUX', f(b.none)], ['dn', 'FAITES', hideDone ? [] : f(dn)]]; }
    case 'tomorrow': { const tk = key(addDays(new Date(), 1)), all = tasks();
      return [['', 'DEMAIN', all.filter(x => !isRec(x) && !x.done && x.date === tk).sort(bySort)], ['', 'RÉCURRENTES', all.filter(x => isRec(x) && recDue(x, tk)).sort(bySort)]]; }
    case 'today': return [['late', 'EN RETARD', f(b.late)], ['', "AUJOURD'HUI", f(b.today)]];
    case 'none': return [['', 'QUAND JE VEUX', f(b.none)]];
    case 'upcoming': return [['', 'À VENIR', f(b.upcoming)], ['', 'RÉCURRENTES', f(b.recAll)]];
    case 'all': return [['late', 'EN RETARD', f(b.late)], ['', "AUJOURD'HUI", f(b.todayN)], ['', 'QUAND JE VEUX', f(b.none)], ['', 'À VENIR', f(b.upcoming)], ['', 'RÉCURRENTES', f(b.recAll)]];
    case 'done': return [['', 'TERMINÉES', f(b.done).slice(0, 150)]];
  }
  return [];
}
function counts(){
  const b = buckets();
  return {today: b.late.length + b.today.length, none: b.none.length, upcoming: b.upcoming.length + b.recAll.length,
    all: b.late.length + b.todayN.length + b.none.length + b.upcoming.length + b.recAll.length, done: b.done.length};
}
function card(x){
  const t = today(), ok = view !== 'tomorrow' && isDoneNow(x), m = [];
  if(isRec(x)) m.push(`<span class="rep">${schedText(x.days)}</span>`);
  else if(x.date) m.push(`<span class="${!ok && x.date < t ? 'red' : ''}">${dateLabel(x.date)}</span>`);
  if(x.time) m.push(`<span class="tm"><svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg>${x.time}</span>`);
  const n = (x.notes || '').split('\n').filter(l => l.replace(/^[-•*\s]+/, '').trim()).length;
  if(n) m.push(`<span>${n} note${n > 1 ? 's' : ''}</span>`);
  return `<div class="card ${ok ? 'ok' : ''} ${x.id === sel ? 'sel' : ''}" data-id="${x.id}"><i class="ck">${CHECK}</i><div class="cx"><div class="ct">${esc(x.title || 'Sans titre')}</div>${m.length ? `<div class="cm">${m.join('')}</div>` : ''}</div></div>`;
}
const SET_IC = '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>';
function renderSide(){
  const c = counts(), all = [...LISTS, ['settings', 'Paramètres', SET_IC]];
  $('#lists').innerHTML = WIDGET ? '' : all.map(([k, l, ic]) => `<button class="nav ${view === k ? 'on' : ''}" data-v="${k}" title="${l}">${ic}<span>${l}</span>${c[k] && k !== 'done' && k !== 'settings' ? `<em>${c[k]}</em>` : ''}</button>`).join('');
  const f = $('#syncFoot');
  f.className = !ready() ? 'off' : syncErr ? 'err' : '';
  f.title = !ready() ? 'Non relié au téléphone' : syncErr ? 'Hors ligne' : 'Synchronisé';
  const b = buckets(), t = today(), doneT = b.done.filter(x => isRec(x) ? recDone(x, t) : x.doneAt && key(new Date(x.doneAt)) === t).length, left = b.late.length + b.today.length, tot = doneT + left;
  const fg = $('#ringFg'), L = 2 * Math.PI * 315.5;
  const nw = new Date(), day = (nw.getHours() * 60 + nw.getMinutes()) / 1440;
  fg.style.strokeDasharray = L; fg.style.strokeDashoffset = L * (1 - day);
  fg.classList.toggle('zero', day <= 0);
  $('#pFill').style.width = (tot ? doneT / tot * 100 : 0) + '%';
  ringTxt = tot ? `${doneT} sur ${tot} faite${doneT > 1 ? 's' : ''}` : '';
}
let ringTxt = '';
function renderList(){
  if(Date.now() < holdUntil) return;
  const L = LISTS.find(l => l[0] === view);
  document.querySelector('.app').classList.toggle('tmw', view === 'tomorrow');
  $('#listTitle').textContent = view === 'day' ? "Aujourd'hui" : view === 'tomorrow' ? 'Demain' : L ? L[1] : '';
  const secs = sections(), total = secs.reduce((a, s) => a + s[2].length, 0);
  $('#listCount').textContent = (view === 'today' || view === 'day') && ringTxt && !q ? ringTxt : `${total} tâche${total > 1 ? 's' : ''}`;
  const dd = (view === 'tomorrow' ? addDays(new Date(), 1) : new Date()).toLocaleDateString('fr-BE', {weekday: 'long', day: 'numeric', month: 'short'});
  $('#hDate').textContent = dd.toUpperCase();
  const h = secs.filter(s => s[2].length).map(([c, l, arr]) => `<div class="grp ${c}">${l}</div>` + arr.map(card).join('')).join('');
  $('#items').innerHTML = h || `<div class="none">${q ? 'Aucun résultat' : view === 'done' ? 'Rien de terminé pour l’instant' : 'Rien à faire'}</div>`;
  requestAnimationFrame(fitItems);
}
function fitItems(){
  const it = $('#items'); if(!it.clientHeight) return;
  it.classList.remove('ov'); it.style.paddingBottom = '';
  if(it.scrollHeight > it.clientHeight + 2){ it.classList.add('ov'); return; }
  const g = it.firstElementChild, c = g && g.nextElementSibling;
  if(WIDGET && c && g.classList.contains('grp')) it.style.paddingBottom = Math.max(0, c.getBoundingClientRect().top - g.getBoundingClientRect().top - 5) + 'px';
}
function renderDetail(){
  const x = D.items.find(i => i.id === sel);
  const d = $('#detail');
  document.querySelector('.app').classList.toggle('nosel', !x);
  if($('#sBtn')) $('#sBtn').hidden = !!x || view === 'settings';
  if(!x){ d.innerHTML = ''; return; }
  const rec = isRec(x), ok = isDoneNow(x);
  d.innerHTML = `<button class="d-close" data-a="unsel" title="Retour (Échap)"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button><input class="d-title" id="dTitle" placeholder="Nouvelle tâche" maxlength="140" value="${esc(x.title)}">
    <div class="d-meta">${rec ? schedText(x.days) : x.date ? dateLabel(x.date) : 'Quand je veux'}${ok ? ' · faite' : ''}</div>
    <div class="d-sec"><div class="d-lbl">QUAND</div>
      ${rec ? '' : `<div class="d-row"><span>Date</span>${DP.btn('dDate', x.date)}</div>`}
      <div class="d-row"><span>Rappel</span><div class="tw">${DP.tbtn('dTime', x.time)}${x.time ? '<button class="tclr" data-a="tclear" title="Retirer le rappel">✕</button>' : ''}</div></div>
      <div class="d-row"><span>Récurrente</span><button class="sw ${rec ? 'on' : ''}" data-a="rec"></button></div>
      ${rec ? `<div class="days">${DAY_ORDER.map(dd => `<button class="day ${x.days.includes(dd) ? 'on' : ''}" data-a="day" data-d="${dd}">${DL[dd]}</button>`).join('')}</div>` : ''}
    </div>
    <div class="d-sec"><div class="d-lbl">NOTES</div><textarea class="d-notes" id="dNotes" placeholder="- Une idée par ligne">${esc(x.notes || '')}</textarea></div>
    <div class="d-act">${x.id === newId ? `<button class="abtn" data-a="create">Créer la tâche</button><button class="abtn soft" data-a="cancelnew">Annuler</button>` : `<button class="abtn" data-a="toggle">${ok ? 'Décocher' : 'Marquer comme faite'}</button><button class="abtn del" data-a="del">Supprimer</button>`}</div>`;
}
function renderSettings(){
  const s = $('#settings');
  window.rw.state().then(st => {
    const W = [['list', 'Rituel rond', 'Tes tâches du jour en cercle sur ton bureau']];
    const mini = t => t === 'count'
      ? `<div class="mini"><div class="mb"><b>Aujourd'hui</b><i class="o" style="background:#FEBC2E"></i><i style="background:#28C840"></i><i style="background:#FF5F57"></i></div><div style="font-size:20px;font-weight:800;margin-top:10px">2/5</div></div>`
      : `<div class="mini4"><i></i><i></i><i></i><u></u></div>`;
    s.innerHTML = `<h1>Paramètres</h1>
      <div class="s-sec"><h2>WIDGETS DE BUREAU</h2><div class="wgrid">${W.map(([t, n, d]) => `<div class="wcard"><div class="wprev">${mini(t)}</div>
        <div class="wcard-row"><div><b>${n}</b><small>${d}</small></div><button class="wadd ${st.widgets[t] ? 'on' : ''}" data-a="widget" data-t="${t}">${st.widgets[t] ? 'Retirer' : 'Ajouter'}</button></div></div>`).join('')}</div></div>
      <div class="s-sec"><h2>COMPORTEMENT</h2>
        <div class="s-row"><div><b>Verrouiller la position du widget</b><small>Aussi avec le cadenas sur le widget. Désactivé, il se déplace en le faisant glisser</small></div><button class="sw ${st.lock ? 'on' : ''}" data-a="lock"></button></div>
        <div class="s-row"><div><b>Widgets toujours au premier plan</b><small>Restent visibles au-dessus des fenêtres</small></div><button class="sw ${st.top ? 'on' : ''}" data-a="top"></button></div>
        <div class="s-row"><div><b>Lancer au démarrage de Windows</b><small>Les widgets s’affichent dès l’ouverture de session</small></div><button class="sw ${st.login ? 'on' : ''}" data-a="login"></button></div>
      </div>
      <div class="s-sec"><h2>SYNCHRONISATION</h2>
        <div class="s-row"><div><b>Code de jumelage</b><small>Sur ton téléphone : Réglages, Synchronisation PC</small></div>
          <div class="code"><input id="code" placeholder="xxxx-xxxx-xxxx-xxxx-xxxx-xxxx" value="${esc(D.code || '')}" spellcheck="false"><button class="abtn" data-a="pair">Relier</button></div></div>
        <div class="s-row"><div><b>État</b><small>${!ready() ? 'Pas encore relié' : syncErr ? 'Hors ligne, nouvel essai dans quelques secondes' : D.sync.last ? 'Synchronisé à ' + new Date(D.sync.last).toLocaleTimeString('fr-BE', {hour: '2-digit', minute: '2-digit'}) : 'En attente'}</small></div><button class="abtn soft" data-a="syncnow">Synchroniser</button></div>
      </div>`;
  });
}
function render(){
  renderSide();
  const set = view === 'settings';
  document.querySelector('.app').classList.toggle('set', set);
  $('#mid').hidden = set; $('#detail').hidden = set; $('#settings').hidden = !set;
  $('#sBtn').hidden = set || !!item();
  if(set){ renderSettings(); return; }
  renderList();
  if(!document.activeElement || !$('#detail').contains(document.activeElement)) renderDetail();
}
function renderStatus(){ renderSide(); if(view === 'settings') renderSettings(); }
const item = () => D.items.find(i => i.id === sel);
function newTask(){
  const id = uid();
  D.items.push({id, type: 'task', title: '', date: view === 'tomorrow' ? key(addDays(new Date(), 1)) : view === 'today' || view === 'day' ? today() : '', done: false, doneAt: null, createdKey: today(), createdAt: Date.now()});
  newId = id; sel = id; if(view === 'done' || view === 'settings') view = 'all';
  save(); render(); renderDetail();
  setTimeout(() => $('#dTitle') && $('#dTitle').focus(), 30);
}
function dropEmptyNew(){
  if(!newId) return;
  const x = D.items.find(i => i.id === newId);
  if(x && !x.title.trim()){ D.items = D.items.filter(i => i.id !== newId); if(sel === newId) sel = null; save(); }
  newId = null;
}

document.addEventListener('click', e => {
  const w = e.target.closest('[data-w]'); if(w){ window.rw.win(w.dataset.w); return; }
  const nav = e.target.closest('.nav'); if(nav){ dropEmptyNew(); view = nav.dataset.v; render(); return; }
  if(e.target.closest('#newBtn')){ newTask(); return; }
  if(e.target.closest('#sBtn')){ const b = $('#searchBox'), on = b.hidden; b.hidden = !on; document.querySelector('.app').classList.toggle('srch', on); if(on) $('#q').focus(); else { $('#q').value = ''; q = ''; renderList(); } return; }
  const tb = e.target.closest('#dTime'); if(tb){ const x = item(); if(x) DP.openTime(tb, x.time, v => { x.time = v; save(); render(); renderDetail(); }); return; }
  const db = e.target.closest('#dDate'); if(db){ const x = item(); if(x) DP.open(db, x.date, k => { x.date = k; save(); render(); renderDetail(); }); return; }
  if(e.target.closest('.ck')) return;
  const cd = e.target.closest('.card'); if(cd){ if(cd.dataset.id !== newId) dropEmptyNew(); sel = sel === cd.dataset.id ? null : cd.dataset.id; render(); renderDetail(); return; }
  const a = e.target.closest('[data-a]'); if(!a) return;
  const x = item();
  switch(a.dataset.a){
    case 'new': newTask(); break;
    case 'create': if(!x) break; if(!x.title.trim()){ $('#dTitle').focus(); break; } newId = null; sel = null; save(); render(); renderDetail(); break;
    case 'cancelnew': dropEmptyNew(); if(x){ D.items = D.items.filter(i => i.id !== x.id); } sel = null; newId = null; save(); render(); renderDetail(); break;
    case 'wlock': window.rw.lock(!document.body.classList.contains('locked')); break;
    case 'wopen': window.rw.openMain(); break;
    case 'wset': window.rw.openMain('settings'); break;
    case 'wdone': hideDone = !hideDone; a.classList.toggle('on', hideDone); a.title = hideDone ? 'Afficher les tâches faites' : 'Masquer les tâches faites'; try{ localStorage.setItem('rituel.wdg', JSON.stringify({hide: hideDone})); }catch(e){} renderList(); break;
    case 'wdem': dropEmptyNew(); sel = null; view = view === 'tomorrow' ? 'day' : 'tomorrow'; a.classList.toggle('on', view === 'tomorrow'); a.title = view === 'tomorrow' ? "Revenir à aujourd'hui" : 'Voir demain'; render(); renderDetail(); break;
    case 'wsync': a.classList.add('spin'); syncNow().finally(() => setTimeout(() => a.classList.remove('spin'), 400)); break;
    case 'wpin': { const on = !a.classList.contains('on'); window.rw.top(on); a.classList.toggle('on', on); break; }
    case 'wmute': { const on = !a.classList.contains('on'); window.rw.mute(on); a.classList.toggle('on', on); a.title = on ? 'Réactiver les rappels' : 'Couper les rappels'; break; }
    case 'tclear': if(!x) break; x.time = ''; save(); render(); renderDetail(); break;
    case 'unsel': dropEmptyNew(); sel = null; render(); renderDetail(); break;
    case 'rec': if(!x) break; if(isRec(x)) delete x.days; else { x.days = [0,1,2,3,4,5,6]; x.date = ''; x.done = false; } save(); render(); renderDetail(); break;
    case 'day': { if(!x) break; const d = +a.dataset.d; x.days = x.days.includes(d) ? x.days.filter(v => v !== d) : [...x.days, d]; if(!x.days.length) delete x.days; save(); render(); renderDetail(); break; }
    case 'toggle': if(!x) break; toggleTask(x.id); save(); render(); renderDetail(); break;
    case 'del': if(!x) break; D.items = D.items.filter(i => i.id !== x.id); D.log = D.log.filter(l => l.itemId !== x.id); sel = null; newId = null; save(); render(); renderDetail(); break;
    case 'widget': window.rw.widget(a.dataset.t, !a.classList.contains('on')); setTimeout(renderSettings, 300); break;
    case 'top': window.rw.top(!a.classList.contains('on')); a.classList.toggle('on'); break;
    case 'lock': window.rw.lock(!a.classList.contains('on')); a.classList.toggle('on'); break;
    case 'login': window.rw.login(!a.classList.contains('on')); a.classList.toggle('on'); break;
    case 'pair': { const v = ($('#code').value || '').trim().toLowerCase(); if(v.replace(/-/g, '').length < 24){ $('#code').style.boxShadow = 'inset 0 0 0 1.5px #FF5F57'; break; } D.code = v; D.sync.last = 0; persist(); syncNow().then(renderSettings); break; }
    case 'syncnow': syncNow().then(renderSettings); break;
  }
});
let holdUntil = 0, holdT = null;
function checkCard(ck){
  const c = ck.closest('.card'); if(!c || c.classList.contains('busy')) return;
  const id = c.dataset.id, x = D.items.find(i => i.id === id); if(!x) return;
  const was = isDoneNow(x);
  toggleTask(id); save();
  c.classList.add('busy'); c.classList.toggle('ok', !was); c.classList.toggle('just', !was);
  const stays = isRec(x) && (view === 'all' || view === 'upcoming');
  const wait = was ? 120 : 520;
  holdUntil = Date.now() + wait + 360;
  if(!stays) setTimeout(() => { c.style.height = c.offsetHeight + 'px'; void c.offsetHeight; c.classList.add('gone'); }, wait);
  clearTimeout(holdT); holdT = setTimeout(() => { holdUntil = 0; render(); renderDetail(); }, wait + 360);
  renderSide();
}
document.addEventListener('pointerdown', e => {
  if(e.button) return;
  const ck = e.target.closest('.ck'); if(!ck) return;
  e.preventDefault(); checkCard(ck);
});
document.addEventListener('input', e => {
  if(e.target.id === 'q'){ q = e.target.value.trim().toLowerCase(); renderList(); return; }
  const x = item(); if(!x) return;
  if(e.target.id === 'dTitle'){ x.title = e.target.value; save(); renderList(); }
  if(e.target.id === 'dNotes'){ x.notes = e.target.value; save(); renderList(); }
  if(e.target.id === 'q'){ q = e.target.value.trim().toLowerCase(); renderList(); }
});
document.addEventListener('change', e => {
  const x = item(); if(!x) return;
});
document.addEventListener('keydown', e => {
  if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n'){ e.preventDefault(); newTask(); }
  if(e.key === 'Escape' && !sel && !$('#searchBox').hidden){ $('#sBtn').click(); return; }
  if(e.key === 'Escape' && sel && view !== 'settings'){ dropEmptyNew(); sel = null; if(document.activeElement) document.activeElement.blur(); render(); renderDetail(); }
  if(e.key === 'Enter' && e.target.id === 'dTitle'){ e.preventDefault(); e.target.blur(); newId = null; }
  if(e.key === 'Enter' && e.target.id === 'code') document.querySelector('[data-a="pair"]').click();
});
document.addEventListener('focusout', e => { if(e.target.id === 'dTitle') setTimeout(() => { if(!$('#detail').contains(document.activeElement)) dropEmptyNew(), render(); }, 0); });
if(window.rw.onGoto) window.rw.onGoto((e, v) => { dropEmptyNew(); sel = null; view = v; render(); renderDetail(); });
if(window.rw.onWidgets) window.rw.onWidgets(() => { if(view === 'settings') renderSettings(); });
render();
syncNow();

if(WIDGET){
  const strip = () => document.querySelectorAll('[title]').forEach(e => e.removeAttribute('title'));
  new MutationObserver(strip).observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['title']});
  strip();
}
setInterval(renderSide, 60000);
if(WIDGET){
  let fT = 0;
  document.addEventListener('mousemove', () => { if(document.hasFocus() || Date.now() - fT < 400) return; fT = Date.now(); if(window.rw.focusMe) window.rw.focusMe(); });
}
