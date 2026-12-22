/* Базовые helpers: DOM, модалки, тосты, звук, навигация. */
'use strict';

function $(sel, root){ return (root || document).querySelector(sel); }
function $$(sel, root){ return Array.from((root || document).querySelectorAll(sel)); }
function hydrateIcons(root){
  $$('i[data-icon]', root || document).forEach(el => {
    const name = el.dataset.icon; const size = Number(el.dataset.size || 16);
    el.outerHTML = icon(name, size);
  });
}
function openModal(id){
  const m = document.getElementById(id); if (!m) return;
  m.hidden = false; document.body.style.overflow = 'hidden';
  const focusable = m.querySelector('input:not([type=hidden]),select,textarea,button');
  setTimeout(()=>{ if (focusable) focusable.focus(); }, 40);
}
function closeModal(id){
  const m = document.getElementById(id); if (!m) return;
  m.hidden = true;
  if (!$$('.modal-scrim:not([hidden])').length && $('#charDrawer').hidden) document.body.style.overflow = '';
}
function closeAllModals(){ $$('.modal-scrim').forEach(m => m.hidden = true); document.body.style.overflow = ''; }
function showToast(msg, kind='info', ms=3000){
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = 'toast ' + kind;
  const ic = kind==='success' ? 'circle-check' : kind==='error' ? 'circle-x' : 'info';
  toast.innerHTML = icon(ic, 16) + '<span>' + escapeHtml(msg) + '</span>';
  container.appendChild(toast);
  setTimeout(()=>{ toast.classList.add('out'); setTimeout(()=>toast.remove(), 220); }, ms);
}
function showFloatingText(anchorEl, text, color){
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const float = document.createElement('div');
  float.className = 'floating-text'; float.textContent = text; float.style.color = color;
  float.style.left = (rect.left + rect.width / 2) + 'px';
  float.style.top = (rect.top + 12) + 'px';
  document.getElementById('floatingLayer').appendChild(float);
  setTimeout(()=>float.remove(), 1450);
}
function confirmAction(title, text, okLabel, cb){
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmText').textContent = text;
  document.getElementById('confirmOkBtn').textContent = okLabel || 'Подтвердить';
  confirmCallback = cb; openModal('confirmModal');
}

/* Звук: короткие синтезированные сигналы, без внешних файлов. */
let audioCtx = null;
function ensureAudio(){ if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){} } if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); return audioCtx; }
function playSound(kind){
  if (!state.settings.sound) return;
  const ctx = ensureAudio(); if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(); const gain = ctx.createGain();
  osc.connect(gain); gain.connect(ctx.destination);
  let freq = 440, dur = .12, type = 'sine', vol = .12;
  if (kind === 'roll'){ type='triangle'; freq=220; dur=.16; vol=.1; }
  else if (kind === 'hit'){ type='sawtooth'; freq=140; dur=.14; vol=.09; }
  else if (kind === 'heal'){ type='sine'; freq=660; dur=.18; vol=.09; }
  else if (kind === 'turn'){ type='sine'; freq=520; dur=.16; vol=.08; }
  else if (kind === 'crit'){ type='triangle'; freq=880; dur=.24; vol=.1; }
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (kind==='roll') osc.frequency.exponentialRampToValueAtTime(freq*2.2, t+dur);
  if (kind==='hit') osc.frequency.exponentialRampToValueAtTime(60, t+dur);
  if (kind==='heal') osc.frequency.exponentialRampToValueAtTime(freq*1.5, t+dur);
  gain.gain.setValueAtTime(vol, t); gain.gain.exponentialRampToValueAtTime(.001, t+dur);
  osc.start(t); osc.stop(t+dur+.02);
}
function toggleSound(){
  state.settings.sound = !state.settings.sound;
  const btn = document.getElementById('soundToggle');
  btn.innerHTML = icon(state.settings.sound ? 'volume-2' : 'volume-x', 18);
  btn.classList.toggle('active', state.settings.sound);
  btn.setAttribute('aria-pressed', String(state.settings.sound));
  btn.title = state.settings.sound ? 'Звук включён' : 'Звук выключен';
  saveGameState(); showToast(state.settings.sound ? 'Звук включён' : 'Звук выключен');
  if (state.settings.sound) playSound('turn');
}

/* Навигация */
let currentPage = 'table';
function navigate(page){
  currentPage = page;
  $$('.page').forEach(p => p.classList.toggle('active', p.dataset.page === page));
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.nav === page));
  if (page === 'characters') renderCharTable();
  if (page === 'journal') renderJournal();
  if (page === 'bestiary') renderBestiary();
  if (page === 'table') { renderAll(); requestAnimationFrame(fitMap); }
  window.scrollTo({ top:0, behavior: state.settings.reduceMotion ? 'auto' : 'smooth' });
}

/* Контекстное меню персонажа */
function openCharMenu(event, charId){
  event.stopPropagation();
  closeCharMenu();
  const c = getChar(charId); if (!c) return;
  const anchor = event.currentTarget && event.currentTarget.getBoundingClientRect ? event.currentTarget : (event.target.closest('button') || event.target);
  const menu = document.createElement('div');
  menu.className = 'context-menu show'; menu.id = 'charActionMenu';
  menu.innerHTML =
    '<button data-menu="details">'+icon('eye',14)+' Подробности</button>' +
    '<button data-menu="edit">'+icon('pencil',14)+' Редактировать</button>' +
    '<button data-menu="status">'+icon('sparkles',14)+' Наложить статус</button>' +
    '<button data-menu="roll">'+icon('dices',14)+' Быстрый бросок</button>' +
    '<button data-menu="duplicate">'+icon('copy',14)+' Дублировать</button>' +
    '<hr><button class="danger" data-menu="delete">'+icon('trash-2',14)+' Удалить</button>';
  document.body.appendChild(menu);
  const rect = anchor.getBoundingClientRect();
  let left = rect.right - 190, top = rect.bottom + 4;
  menu.style.left = Math.max(6, left) + 'px'; menu.style.top = top + 'px';
  const mr = menu.getBoundingClientRect();
  if (mr.bottom > innerHeight - 8) menu.style.top = Math.max(6, rect.top - mr.height - 4) + 'px';
  if (mr.right > innerWidth - 8) menu.style.left = (innerWidth - mr.width - 8) + 'px';
  menu.addEventListener('click', e => {
    const btn = e.target.closest('button'); if (!btn) return;
    const action = btn.dataset.menu; closeCharMenu();
    if (action==='details') openCharDetails(charId);
    else if (action==='edit') openCharacterEditor(charId);
    else if (action==='status') openStatusModal(charId);
    else if (action==='roll') openQuickRollModal(charId);
    else if (action==='duplicate') duplicateCharacter(charId);
    else if (action==='delete') requestDeleteCharacter(charId);
  });
}
function closeCharMenu(){ const m = document.getElementById('charActionMenu'); if (m) m.remove(); }
