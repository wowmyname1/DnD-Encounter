/* HP: урон, лечение, временные HP и применение активного броска к целям. */
'use strict';

function applyDamage(id, amount, opts={}){
  const c = getChar(id); if (!c || amount <= 0) return;
  amount = Math.round(amount);
  let remaining = amount, absorbed = 0;
  if (c.tempHp > 0){ absorbed = Math.min(c.tempHp, remaining); c.tempHp -= absorbed; remaining -= absorbed; }
  const before = c.hpCur;
  c.hpCur = Math.max(0, c.hpCur - remaining);
  const dealt = before - c.hpCur;
  renderAll();
  const card = document.querySelector('.char-card[data-char-id="'+id+'"]');
  const token = document.querySelector('.map-token[data-id="'+id+'"]');
  showFloatingText(card || token, '-' + amount + (absorbed ? ' (🛡' + absorbed + ')' : ''), '#ff8a7a');
  playSound('hit');
  addJournal('damage', escapeHtml(c.name) + ' получает <strong>' + amount + '</strong> урона' + (absorbed ? ' (🛡 ' + absorbed + ' поглощено)' : '') + (opts.source ? ' · ' + escapeHtml(opts.source) : '') + '.');
  if (before > 0 && c.hpCur <= 0){
    addJournal('status', escapeHtml(c.name) + ' падает без сознания.');
    if (!c.statuses.some(s=>s.id==='unconscious')) c.statuses.push({ uid:nextStatusUid(), id:'unconscious', name:'Без сознания', icon:'😴', color:'#4a5568', type:'permanent', duration:null });
    showToast(c.name + ' без сознания', 'error');
  }
  saveGameState();
}
function applyHeal(id, amount, opts={}){
  const c = getChar(id); if (!c || amount <= 0) return;
  amount = Math.round(amount);
  const before = c.hpCur;
  c.hpCur = Math.min(c.hpMax, c.hpCur + amount);
  const actual = c.hpCur - before;
  if (c.hpCur > 0) c.statuses = c.statuses.filter(s=>s.id!=='unconscious');
  renderAll();
  const card = document.querySelector('.char-card[data-char-id="'+id+'"]');
  showFloatingText(card || document.querySelector('.map-token[data-id="'+id+'"]'), '+' + actual, '#7fe0a8');
  playSound('heal');
  addJournal('heal', escapeHtml(c.name) + ' восстанавливает <strong>' + actual + '</strong> HP' + (opts.source ? ' · ' + escapeHtml(opts.source) : '') + '.');
  saveGameState();
}
function applyTempHp(id, amount){
  const c = getChar(id); if (!c || amount <= 0) return;
  amount = Math.round(amount);
  const before = c.tempHp;
  c.tempHp = Math.max(c.tempHp, amount);
  renderAll();
  const card = document.querySelector('.char-card[data-char-id="'+id+'"]');
  showFloatingText(card || document.querySelector('.map-token[data-id="'+id+'"]'), '🛡+' + (c.tempHp - before || amount), '#7fe0e0');
  addJournal('status', escapeHtml(c.name) + ' получает <strong>' + c.tempHp + '</strong> временных HP.');
  saveGameState();
}
function changeHp(id, delta){ if (delta > 0) applyHeal(id, delta); else if (delta < 0) applyDamage(id, -delta); }
function applyHpInput(id, str){
  const c = getChar(id); if (!c) return;
  str = String(str).trim().toLowerCase();
  if (/^t\d+$/.test(str)){ applyTempHp(id, parseInt(str.slice(1),10)); return; }
  if (/^\+\d+$/.test(str)){ applyHeal(id, parseInt(str.slice(1),10)); return; }
  if (/^-\d+$/.test(str)){ applyDamage(id, parseInt(str.slice(1),10)); return; }
  if (/^\d+$/.test(str)){
    const old = c.hpCur; c.hpCur = clamp(parseInt(str,10), 0, c.hpMax);
    renderAll();
    const diff = c.hpCur - old;
    if (diff !== 0){ const card = document.querySelector('.char-card[data-char-id="'+id+'"]'); showFloatingText(card, (diff>0?'+':'')+diff, diff>0?'#7fe0a8':'#ff8a7a'); addJournal(diff>0?'heal':'damage', escapeHtml(c.name) + ': HP установлено на ' + c.hpCur + '.'); }
    saveGameState(); return;
  }
  showToast('Формат: +5, -3, t10 или 25', 'error');
}
function toggleHpInlineInput(btn){
  const input = btn.parentElement.querySelector('.hp-inline-input'); if (!input) return;
  if (input.classList.contains('show')){ input.classList.remove('show'); return; }
  $$('.hp-inline-input.show').forEach(i=>i.classList.remove('show'));
  input.classList.add('show'); input.value=''; input.focus();
}
function handleHpInlineInput(e, id){
  if (e.key==='Enter'){ const val=e.target.value.trim(); if (val) applyHpInput(id, val); e.target.value=''; e.target.classList.remove('show'); }
  else if (e.key==='Escape'){ e.target.value=''; e.target.classList.remove('show'); }
}
function promptTempHp(id){
  const c = getChar(id); if (!c) return;
  const card = document.querySelector('.char-card[data-char-id="'+id+'"]');
  if (card){ const btn = card.querySelector('.hp-edit-btn'); toggleHpInlineInput(btn); const inp = card.querySelector('.hp-inline-input'); if (inp){ inp.value='t'; inp.focus(); } }
  else openCharDetails(id);
}

/* Применение броска */
function spellAdjustedValue(baseVal, targetId){
  if (!activeRoll || !activeRoll.spell || !activeRoll.spell.save || activeRoll.applyType !== 'damage') return baseVal;
  const caster = chooseCaster(); const target = getChar(targetId);
  if (!caster || !target) return baseVal;
  const res = resolveSave(caster, target, activeRoll.spell.save.ability);
  if (res.success && activeRoll.spell.save.half){ showToast(target.name + ': half урона (спасбросок)', 'success'); return Math.floor(baseVal/2); }
  return baseVal;
}
function applyActiveRollToCharacter(id){
  if (!activeRoll) return;
  const val = getSelectedSum();
  if (val === 0){ showToast('Выберите хотя бы один кубик', 'error'); return; }
  const type = activeRoll.applyType;
  const source = activeRoll.spell ? activeRoll.spell.name : activeRoll.expression;
  if (type==='damage') applyDamage(id, spellAdjustedValue(val, id), { source });
  else if (type==='heal') applyHeal(id, val, { source });
  else applyTempHp(id, val);
  consumeSelectedDice();
}
function applySpreadToCharacter(id){
  if (!activeRoll) return;
  const dice = activeRoll.dice.filter(d=>d.selected && !d.spent);
  if (!dice.length){ showToast('Выберите кубик для разброса', 'error'); return; }
  const die = dice[0];
  let val = die.value + (activeRoll.modifierUsed ? 0 : activeRoll.modifier);
  activeRoll.modifierUsed = true;
  const type = activeRoll.applyType; const source = activeRoll.spell ? activeRoll.spell.name : activeRoll.expression;
  if (type==='damage') applyDamage(id, val, { source }); else if (type==='heal') applyHeal(id, val, { source }); else applyTempHp(id, val);
  die.spent = true; die.selected = false;
  if (!unspentDice().length){ clearActiveRoll(); return; }
  const next = unspentDice()[0]; if (next) next.selected = true;
  updateActiveRollUI(); renderAll();
}
function applyAoE(){
  if (!activeRoll || !activeRoll.aoeTargets.size) return;
  const val = getSelectedSum(); if (val === 0){ showToast('Выберите кубики', 'error'); return; }
  const type = activeRoll.applyType; const source = activeRoll.spell ? activeRoll.spell.name : activeRoll.expression;
  const targets = Array.from(activeRoll.aoeTargets);
  targets.forEach(id => {
    if (type==='damage') applyDamage(id, spellAdjustedValue(val, id), { source });
    else if (type==='heal') applyHeal(id, val, { source });
    else applyTempHp(id, val);
  });
  showToast('Эффект применён к ' + targets.length + ' целям', 'success');
  activeRoll.aoeTargets.clear(); consumeSelectedDice();
}
function toggleAoeTarget(id){
  if (!activeRoll) return;
  if (activeRoll.aoeTargets.has(id)) activeRoll.aoeTargets.delete(id); else activeRoll.aoeTargets.add(id);
  updateActiveRollUI(); renderAll();
}

/* Клики по карточкам / жетонам / HP-бару */
function onCardClick(event, id){
  if (activeSpell && activeSpell.selecting){ handleSpellTarget(id); return; }
  if (!activeRoll){ openCharDetails(id); return; }
  if (activeRoll.mode==='single') applyActiveRollToCharacter(id);
  else if (activeRoll.mode==='spread') applySpreadToCharacter(id);
  else toggleAoeTarget(id);
}
function onHpBarClick(event, id){
  event.stopPropagation();
  if (activeSpell && activeSpell.selecting){ handleSpellTarget(id); return; }
  if (!activeRoll){ const card = event.currentTarget.closest('.char-card'); const btn = card && card.querySelector('.hp-edit-btn'); if (btn) toggleHpInlineInput(btn); return; }
  lastTargetId = id;
  if (activeRoll.mode==='single') applyActiveRollToCharacter(id);
  else if (activeRoll.mode==='spread') applySpreadToCharacter(id);
  else toggleAoeTarget(id);
}
function onTokenClick(id){
  if (activeSpell && activeSpell.selecting){ handleSpellTarget(id); return; }
  if (!activeRoll){ openCharDetails(id); return; }
  lastTargetId = id;
  if (activeRoll.mode==='single') applyActiveRollToCharacter(id);
  else if (activeRoll.mode==='spread') applySpreadToCharacter(id);
  else toggleAoeTarget(id);
}
