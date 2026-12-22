/* Сохранение, импорт и экспорт сессии. */
'use strict';

function normalizeState(raw){
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.characters)) throw new Error('Неверный формат сессии');
  const base = seedState();
  const s = Object.assign(base, raw);
  s.settings = Object.assign(defaultSettings(), raw.settings || {});
  s.map = Object.assign(defaultMapState(), raw.map || {});
  s.ui = Object.assign(base.ui, raw.ui || {});
  s.combat = Object.assign({ active:false, order:[], turnIndex:-1, round:1 }, raw.combat || {});
  const prev = state; state = s;
  s.characters = raw.characters.map(c => makeCharacter(c));
  state = prev;
  s.nextId = Math.max(raw.nextId || 1, ...s.characters.map(c=>c.id+1), 1);
  s.statusUid = raw.statusUid || 1; s.quickRollUid = raw.quickRollUid || 1; s.rollUid = raw.rollUid || 1; s.journalUid = raw.journalUid || 1;
  s.savedRolls = Array.isArray(raw.savedRolls) ? raw.savedRolls : [];
  s.diceHistory = Array.isArray(raw.diceHistory) ? raw.diceHistory : [];
  s.journal = Array.isArray(raw.journal) ? raw.journal : [];
  s.customStatuses = Array.isArray(raw.customStatuses) ? raw.customStatuses : [];
  s.customSpells = Array.isArray(raw.customSpells) ? raw.customSpells : [];
  s.savedViews = Array.isArray(raw.savedViews) ? raw.savedViews : [];
  s.combat.order = s.combat.order.filter(id => s.characters.some(c=>c.id===id));
  s.combat.turnIndex = clamp(s.combat.turnIndex, -1, Math.max(0, s.combat.order.length-1));
  return s;
}

let saveTimer = null;
function setSaveState(mode){
  const el = document.getElementById('saveState');
  if (!el) return;
  el.classList.toggle('saving', mode==='saving');
  el.classList.toggle('error', mode==='error');
  const span = el.querySelector('span');
  if (span) span.textContent = mode==='saving' ? 'Сохранение…' : mode==='error' ? 'Не сохранено' : 'Сохранено локально';
}
function saveGameState(){
  setSaveState('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      setSaveState('saved');
    } catch (e) {
      console.warn('Не удалось сохранить состояние:', e);
      setSaveState('error');
      showToast('Не удалось сохранить сессию в браузере', 'error');
    }
  }, 180);
}
function saveGameStateNow(){
  clearTimeout(saveTimer);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); setSaveState('saved'); return true; }
  catch(e){ setSaveState('error'); return false; }
}
function loadGameState(){
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return false;
    state = normalizeState(JSON.parse(saved));
    return true;
  } catch (e) {
    console.warn('Не удалось загрузить состояние:', e);
    return false;
  }
}
function clearGameState(){ try { localStorage.removeItem(STORAGE_KEY); } catch(e){} }
function downloadFile(name, content, type){
  const blob = content instanceof Blob ? content : new Blob([content], { type: type || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
}
function exportSession(){
  saveGameStateNow();
  downloadFile('grimuar-session.json', JSON.stringify(state, null, 2), 'application/json');
  showToast('Сессия экспортирована', 'success');
}
function importSessionFile(file){
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const next = normalizeState(JSON.parse(reader.result));
      pushUndo('Импорт сессии');
      state = next; activeRoll = null; activeSpell = null; bulkSelection.clear();
      saveGameStateNow(); renderAll(); showToast('Сессия импортирована', 'success');
    } catch(e){ showToast('Не удалось импортировать: ' + e.message, 'error'); }
  };
  reader.readAsText(file);
}
function exportJournal(){
  const lines = state.journal.map(e => `[${new Date(e.ts).toLocaleString('ru-RU')}] ${e.type.toUpperCase()}: ${e.text.replace(/<[^>]+>/g,'')}`);
  downloadFile('grimuar-journal.txt', lines.join('\n'), 'text/plain;charset=utf-8');
  showToast('Журнал экспортирован', 'success');
}
