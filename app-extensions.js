/* Заклинания, особые статусы и автоматизации ходов. */
'use strict';

function allSpells(){ return SPELL_CATALOG.concat(state.customSpells); }
function findSpell(id){ return allSpells().find(s=>s.id===id); }
function renderSpellCatalog(el){
  if (!el) return;
  el.innerHTML = allSpells().map(s=>'<div class="spell-card"><div class="spell-card-head"><span class="spell-icon">'+s.icon+'</span><div><h3>'+escapeHtml(s.name)+'</h3><div class="spell-meta">'+s.level+' круг · '+escapeHtml(s.school||'Своё')+'</div></div></div><p>'+escapeHtml(s.description||'')+'</p><div class="spell-tags"><span class="tag violet">'+({single:'Одна цель',aoe:'Область',spread:'Разброс'})[s.mode]+'</span><span class="tag '+({damage:'red',heal:'green',temp:'gold',status:'violet'})[s.applyType]+'">'+({damage:'Урон',heal:'Лечение',temp:'Врем. HP',status:'Статус'})[s.applyType]+'</span>'+(s.formula?'<span class="tag gold">'+escapeHtml(s.formula)+'</span>':'')+(s.save?'<span class="tag">Спасбросок '+s.save.ability.toUpperCase()+'</span>':'')+'</div><button class="btn btn-outline btn-sm" data-cast-spell="'+s.id+'">'+icon('wand-sparkles',14)+' Сотворить</button></div>').join('');
}
function chooseCaster(){
  if (drawerCharId && getChar(drawerCharId)) return getChar(drawerCharId);
  const cur = currentTurnChar(); if (cur && cur.type==='pc') return cur;
  return state.characters.find(c=>c.type==='pc' && c.spellAbility) || state.characters.find(c=>c.type==='pc') || state.characters[0];
}
function castSpell(id){
  const spell = findSpell(id); if (!spell) return;
  const caster = chooseCaster(); if (!caster){ showToast('Нет заклинателя', 'error'); return; }
  closeModal('spellsModal');
  if (spell.selfOnly){
    if (spell.applyType==='status') applyStatusById(caster.id, spell.statusId, spell.duration || 1, spell.name);
    else if (spell.applyType==='temp'){ const r = parseDiceExpression(spell.formula); applyTempHp(caster.id, r.total); }
    else if (spell.applyType==='heal'){ const r = parseDiceExpression(spell.formula); applyHeal(caster.id, r.total, { source:spell.name }); }
    showToast(spell.name + ' → ' + caster.name, 'success'); navigate('table'); return;
  }
  if (spell.applyType === 'status' && !spell.formula){
    activeSpell = { spell, selecting:true, targets:new Set(), casterId:caster.id };
    activeRoll = null; updateActiveRollUI(); navigate('table'); renderAll();
    showToast(spell.name + ': выберите цель (' + caster.name + ')', 'info'); return;
  }
  const v = validateExpression(spell.formula);
  if (!v.valid){ showToast('Неверная формула заклинания', 'error'); return; }
  setActiveRoll(parseDiceExpression(spell.formula), { mode:spell.mode, applyType:spell.applyType, spell, source:caster.name + ' · ' + spell.name });
  navigate('table');
  showToast(spell.name + ': выберите цели', 'info');
}
function findStatusDef(id){
  return STATUS_DEFS.permanent.find(s=>s.id===id) || STATUS_DEFS.timed.find(s=>s.id===id) || state.customStatuses.find(s=>s.id===id) || STATUS_CATALOG.find(s=>s.id===id);
}
function applyStatusById(charId, statusId, duration, source){
  const c = getChar(charId); if (!c) return;
  const def = findStatusDef(statusId); if (!def) return;
  const type = STATUS_DEFS.permanent.some(s=>s.id===statusId) ? 'permanent' : 'timed';
  c.statuses.push({ uid:nextStatusUid(), id:def.id, name:def.name, icon:def.icon, color:def.color, type, duration: type==='timed' ? (duration||3) : null, automation:def.automation||null });
  addJournal('status', escapeHtml(c.name) + ': <strong>' + def.icon + ' ' + escapeHtml(def.name) + '</strong>' + (source ? ' · ' + escapeHtml(source) : '') + '.');
  saveGameState(); renderAll();
}
function resolveSave(caster, target, ability){
  const dc = caster.spellSaveDC || 15;
  const roll = randomDie(20) + abilityMod(target.abilities ? target.abilities[ability] : 10);
  const success = roll >= dc;
  addJournal('roll', escapeHtml(target.name) + ': спасбросок ' + ability.toUpperCase() + ' <strong>' + roll + '</strong> против Сл ' + dc + ' — ' + (success ? 'успех' : 'провал') + '.');
  return { success, roll, dc };
}
function handleSpellTarget(id){
  if (!activeSpell || !activeSpell.selecting) return;
  const spell = activeSpell.spell; const caster = getChar(activeSpell.casterId); const target = getChar(id);
  if (!target || !caster) return;
  if (spell.save){
    const res = resolveSave(caster, target, spell.save.ability);
    if (res.success){ showToast(target.name + ' преуспевает в спасброске', 'success'); if (spell.mode==='single'){ activeSpell=null; renderAll(); } return; }
  }
  applyStatusById(id, spell.statusId, spell.duration || 3, spell.name);
  showToast(spell.name + ' → ' + target.name, 'success');
  if (spell.mode === 'single'){ activeSpell = null; renderAll(); }
  else { activeSpell.targets.add(id); renderAll(); }
}
function useSpecialStatus(index){
  const all = STATUS_CATALOG.concat(state.customStatuses);
  const def = all[index]; if (!def) return;
  const targetId = drawerCharId || (currentTurnChar() && currentTurnChar().id) || (state.characters[0] && state.characters[0].id);
  if (!targetId){ showToast('Нет цели', 'error'); return; }
  const c = getChar(targetId);
  c.statuses.push({ uid:nextStatusUid(), id:def.id, name:def.name, icon:def.icon, color:def.color||'#a678e8', type:'timed', duration:def.duration||3, automation:def.automation||null });
  addJournal('status', escapeHtml(c.name) + ': особый статус <strong>' + def.icon + ' ' + escapeHtml(def.name) + '</strong>.');
  saveGameState(); renderAll(); showToast(def.name + ' → ' + c.name, 'success');
}

/* Автоматизации */
function evalCondition(cond, c){
  if (!cond) return true;
  if (cond.check === 'hpPercent'){ const v = hpPercent(c); return cond.op==='<=' ? v<=cond.value : cond.op==='>=' ? v>=cond.value : v===cond.value; }
  return true;
}
function runAutomations(charId, trigger){
  const c = getChar(charId); if (!c) return;
  c.statuses.slice().forEach(s => {
    const a = s.automation; if (!a || a.trigger !== trigger) return;
    if (!evalCondition(a.condition, c)) return;
    if (a.action === 'damage' && a.formula){ const v = validateExpression(a.formula); if (v.valid) applyDamage(charId, parseDiceExpression(a.formula).total, { source:s.name }); }
    else if (a.action === 'heal' && a.formula){ const v = validateExpression(a.formula); if (v.valid) applyHeal(charId, parseDiceExpression(a.formula).total, { source:s.name }); }
    else if (a.action === 'applyStatus' && a.statusId){ applyStatusById(charId, a.statusId, 3, s.name); }
    else if (a.action === 'removeStatus'){ c.statuses = c.statuses.filter(x=>x.uid!==s.uid); addJournal('status', escapeHtml(c.name) + ': ' + escapeHtml(s.name) + ' снят.'); }
  });
}
function runTurnStartAutomations(id){ runAutomations(id, 'turnStart'); }
function runTurnEndAutomations(id){ runAutomations(id, 'turnEnd'); }

/* Конструкторы */
function saveCustomStatus(){
  const name = document.getElementById('csName').value.trim();
  if (!name){ showToast('Укажите название', 'error'); return; }
  const action = document.getElementById('csAction').value;
  const formula = document.getElementById('csFormula').value.trim();
  if ((action==='damage'||action==='heal') && !validateExpression(formula).valid){ showToast('Неверная формула', 'error'); return; }
  const def = { id:'cs_'+Date.now(), name, icon:document.getElementById('csIcon').value.trim()||'✨', color:'#a678e8', description:document.getElementById('csDescription').value.trim() || (action==='damage'?'Урон':'Лечение')+' '+formula+' в начале хода.', duration:clamp(parseInt(document.getElementById('csDuration').value,10)||3,1,100), automation:{ trigger:document.getElementById('csTrigger').value, action, formula: action==='removeStatus'?null:formula } };
  state.customStatuses.push(def);
  closeModal('customStatusModal'); saveGameState(); renderAll(); showToast('Статус создан: ' + name, 'success');
}
function saveCustomSpell(){
  const name = document.getElementById('cspName').value.trim();
  if (!name){ showToast('Укажите название', 'error'); return; }
  const formula = document.getElementById('cspFormula').value.trim();
  const applyType = document.getElementById('cspType').value;
  if (!validateExpression(formula).valid){ showToast('Неверная формула', 'error'); return; }
  const spell = { id:'csp_'+Date.now(), name, icon:document.getElementById('cspIcon').value.trim()||'✨', level:clamp(parseInt(document.getElementById('cspLevel').value,10)||0,0,9), school:'Своё', description:document.getElementById('cspDescription').value.trim(), mode:document.getElementById('cspMode').value, applyType, formula };
  state.customSpells.push(spell);
  closeModal('customSpellModal'); saveGameState(); renderAll(); showToast('Заклинание создано: ' + name, 'success');
}
