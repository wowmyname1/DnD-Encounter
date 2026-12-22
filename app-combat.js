/* Бой: инициатива, ходы, раунды и тик статусов. */
'use strict';

function rollInitiativeFor(c){ return randomDie(20) + (c.init || 0) + abilityMod(c.abilities ? c.abilities.dex : 10); }
function startCombat(){
  const alive = state.characters.filter(c=>!isDown(c));
  if (!alive.length){ showToast('Нет живых участников для боя', 'error'); return; }
  alive.forEach(c => { c.initiativeScore = rollInitiativeFor(c); });
  const order = [...alive].sort((a,b)=> b.initiativeScore - a.initiativeScore || (b.init||0) - (a.init||0));
  state.combat = { active:true, order: order.map(c=>c.id), turnIndex:0, round:1 };
  addJournal('combat', 'Бой начался. Раунд 1. Первый ход: <strong>' + escapeHtml(order[0].name) + '</strong>.');
  playSound('turn');
  runTurnStartAutomations(order[0].id);
  saveGameState(); renderAll(); showToast('Бой начался!', 'success');
}
function currentTurnChar(){
  if (!state.combat.active) return null;
  const id = state.combat.order[state.combat.turnIndex];
  return getChar(id) || null;
}
function nextTurn(){
  if (!state.combat.active || !state.combat.order.length) return;
  const current = currentTurnChar();
  if (current){
    const expired = tickStatuses(current.id);
    expired.forEach(s => { showToast('Истёк: ' + s.icon + ' ' + s.name); addJournal('status', 'У ' + escapeHtml(current.name) + ' истёк статус <strong>' + escapeHtml(s.name) + '</strong>.'); });
    runTurnEndAutomations(current.id);
  }
  let idx = state.combat.turnIndex; let guard = 0; let wrapped = false;
  do {
    idx++;
    if (idx >= state.combat.order.length){ idx = 0; state.combat.round++; wrapped = true; }
    guard++;
    const c = getChar(state.combat.order[idx]);
    if (c && !isDown(c)) break;
  } while (guard <= state.combat.order.length * 2);
  const aliveInOrder = state.combat.order.some(id => { const c=getChar(id); return c && !isDown(c); });
  if (!aliveInOrder){ addJournal('combat','Все участники без сознания. Бой завершён.'); resetCombat(); return; }
  state.combat.turnIndex = idx;
  const next = currentTurnChar();
  if (wrapped) addJournal('combat', 'Раунд ' + state.combat.round + '.');
  if (next){ addJournal('combat', 'Ход: <strong>' + escapeHtml(next.name) + '</strong>.'); runTurnStartAutomations(next.id); }
  playSound('turn');
  saveGameState(); renderAll();
}
function resetCombat(){
  state.combat = { active:false, order:[], turnIndex:-1, round:1 };
  state.characters.forEach(c=>{ c.initiativeScore = null; });
  addJournal('combat', 'Бой завершён.');
  saveGameState(); renderAll(); showToast('Бой завершён');
}
function rerollInitiative(){
  if (!state.combat.active){ startCombat(); return; }
  const currentId = state.combat.order[state.combat.turnIndex];
  const alive = state.combat.order.map(getChar).filter(c=>c && !isDown(c));
  alive.forEach(c=>{ c.initiativeScore = rollInitiativeFor(c); });
  alive.sort((a,b)=>b.initiativeScore-a.initiativeScore);
  state.combat.order = alive.map(c=>c.id);
  state.combat.turnIndex = Math.max(0, state.combat.order.indexOf(currentId));
  addJournal('combat', 'Инициатива переброшена.');
  saveGameState(); renderAll(); showToast('Инициатива переброшена');
}
function reorderInitiative(dragId, targetId){
  const order = state.combat.order;
  const from = order.indexOf(dragId), to = order.indexOf(targetId);
  if (from < 0 || to < 0 || from === to) return;
  order.splice(from,1); order.splice(to,0,dragId);
  const cur = currentTurnChar();
  state.combat.turnIndex = cur ? order.indexOf(cur.id) : 0;
  saveGameState(); renderAll();
}
function tickStatuses(charId){
  const c = getChar(charId); if (!c) return [];
  const expired = [];
  c.statuses = c.statuses.filter(s => {
    if (s.type === 'timed' && typeof s.duration === 'number'){ s.duration--; if (s.duration <= 0){ expired.push(s); return false; } }
    return true;
  });
  return expired;
}
function updateTurnInfo(){
  const roundEl = document.getElementById('roundBadge');
  const turnEl = document.getElementById('turnIndicator');
  const badge = document.getElementById('mapCombatBadge');
  const btnCombat = document.getElementById('btnCombat');
  const btnNext = document.getElementById('btnNextTurn');
  const btnEnd = document.getElementById('btnEndCombat');
  roundEl.textContent = 'Раунд ' + state.combat.round;
  const cur = currentTurnChar();
  turnEl.textContent = state.combat.active && cur ? 'Ход: ' + cur.name : 'Ход: —';
  btnCombat.hidden = state.combat.active;
  btnNext.hidden = !state.combat.active;
  btnEnd.hidden = !state.combat.active;
  badge.textContent = state.combat.active ? 'Бой · раунд ' + state.combat.round : 'Вне боя';
  badge.classList.toggle('combat', state.combat.active);
}
function renderInitOrder(){
  const list = document.getElementById('initList');
  const empty = document.getElementById('initEmpty');
  if (!state.combat.active || !state.combat.order.length){ list.innerHTML=''; empty.hidden=false; return; }
  empty.hidden = true;
  list.innerHTML = state.combat.order.map((id,i)=>{
    const c = getChar(id); if (!c) return '';
    const cur = i === state.combat.turnIndex;
    return '<div class="init-item'+(cur?' current':'')+(isDown(c)?' dead':'')+'" draggable="true" data-init-id="'+c.id+'">' +
      '<span class="init-grip">'+icon('grip-vertical',13)+'</span>' +
      '<span class="init-dot" style="background:'+c.color+'"></span>' +
      '<span class="init-val">'+(c.initiativeScore ?? c.init)+'</span>' +
      '<span class="init-name">'+escapeHtml(c.name)+'</span>' +
      (cur ? icon('chevron-right',14) : '') + '</div>';
  }).join('');
}
