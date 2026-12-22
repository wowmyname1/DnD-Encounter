/* Персонажи: CRUD, листы, статусы, быстрые броски, пресеты, массовые действия. */
'use strict';

function openCharacterModal(mode, charId){
  closeCharDetails();
  const edit = mode === 'edit';
  const c = edit ? getChar(charId) : null;
  const type = edit ? c.type : (mode === 'create-npc' ? 'npc' : 'pc');
  document.getElementById('charEditId').value = edit ? c.id : '';
  document.getElementById('modalTitle').textContent = edit ? 'Редактировать: ' + c.name : (type === 'npc' ? 'Новый NPC' : 'Новый персонаж');
  const set = (id,v)=>{ const el=document.getElementById(id); if (el) el.value = v; };
  if (edit){
    set('charName',c.name); set('charType',c.type); set('charClass',c.cls); set('charLevel',c.level); set('charAc',c.ac); set('charInit',c.init);
    set('charHp',c.hpMax); set('charHpCur',c.hpCur); set('charHitDie',c.hitDie); set('charTempHp',c.tempHp);
    ['str','dex','con','int','wis','cha'].forEach(k=>set('char'+k.charAt(0).toUpperCase()+k.slice(1), c.abilities[k]));
    set('charDescription',c.description); set('charSpellAbility',c.spellAbility); set('charSpellSaveDC',c.spellSaveDC); set('charCantripBonus',c.cantripBonus);
    set('charColor',c.color); selectedColor = c.color;
  } else {
    set('charName',''); set('charType',type); set('charClass',''); set('charLevel',1); set('charAc',10); set('charInit',0);
    set('charHp',10); set('charHpCur',10); set('charHitDie',8); set('charTempHp',0);
    ['Str','Dex','Con','Int','Wis','Cha'].forEach(k=>set('char'+k,10));
    set('charDescription',''); set('charSpellAbility',''); set('charSpellSaveDC',0); set('charCantripBonus',0);
    selectedColor = type==='npc' ? '#e8a33d' : COLORS[Math.floor(Math.random()*6)]; set('charColor',selectedColor);
  }
  renderColorPicker(); openModal('charModal');
}
function openCharacterEditor(id){ openCharacterModal('edit', id); }
function calculateHpFromCon(hitDie, con, level){
  const conMod = abilityMod(con);
  return Math.max(1, hitDie + conMod + Math.max(0, level-1) * (Math.floor(hitDie/2)+1+conMod));
}
function saveCharacter(){
  const form = document.getElementById('charForm');
  if (!form.reportValidity()) return;
  const editId = document.getElementById('charEditId').value;
  const val = id => document.getElementById(id).value;
  const num = (id, fb) => { const n = parseInt(val(id),10); return isNaN(n) ? fb : n; };
  const name = val('charName').trim() || 'Безымянный';
  const abilities = { str:num('charStr',10), dex:num('charDex',10), con:num('charCon',10), int:num('charInt',10), wis:num('charWis',10), cha:num('charCha',10) };
  const hpMax = clamp(num('charHp',10),1,999);
  const data = {
    type: val('charType'), name, cls: val('charClass').trim() || '—', level: clamp(num('charLevel',1),1,20),
    ac: clamp(num('charAc',10),0,40), init: clamp(num('charInit',0),-10,20), hpMax, hpCur: clamp(num('charHpCur',hpMax),0,hpMax),
    tempHp: clamp(num('charTempHp',0),0,999), hitDie: num('charHitDie',8), abilities,
    color: val('charColor') || selectedColor, description: val('charDescription').trim(),
    spellAbility: val('charSpellAbility'), spellSaveDC: num('charSpellSaveDC',0), cantripBonus: num('charCantripBonus',0)
  };
  if (editId){
    const c = getChar(editId); if (!c) return;
    Object.assign(c, data);
    addJournal('system', 'Обновлён персонаж <strong>' + escapeHtml(c.name) + '</strong>.');
    showToast('Персонаж обновлён', 'success');
  } else {
    const c = makeCharacter(Object.assign({ x: 300 + Math.random()*500, y: 250 + Math.random()*400, quickRolls:[] }, data));
    state.characters.push(c);
    addJournal('system', 'Добавлен ' + (c.type==='pc'?'персонаж':'NPC') + ' <strong>' + escapeHtml(c.name) + '</strong>.');
    showToast(c.name + ' добавлен', 'success');
  }
  closeModal('charModal'); saveGameState(); renderAll();
  if (drawerCharId) openCharDetails(drawerCharId);
}
function duplicateCharacter(id){
  const c = getChar(id); if (!c) return;
  const copy = makeCharacter(Object.assign(clone(c), { id:undefined, name:c.name+' (копия)', x:c.x+50, y:c.y+40, initiativeScore:null, statuses:clone(c.statuses).map(s=>Object.assign(s,{uid:nextStatusUid()})), quickRolls:clone(c.quickRolls).map(q=>Object.assign(q,{id:nextQuickRollUid()})) }));
  state.characters.push(copy);
  addJournal('system', 'Создана копия <strong>' + escapeHtml(c.name) + '</strong>.');
  saveGameState(); renderAll(); showToast('Копия создана', 'success');
}
function requestDeleteCharacter(id){
  const c = getChar(id); if (!c) return;
  confirmAction('Удалить персонажа?', c.name + ' будет удалён из сессии. Действие можно отменить.', 'Удалить', ()=>deleteCharacter(id));
}
function deleteCharacter(id){
  const c = getChar(id); if (!c) return;
  pushUndo('Удаление: ' + c.name);
  state.characters = state.characters.filter(x=>x.id!==id);
  state.combat.order = state.combat.order.filter(x=>x!==id);
  if (state.combat.turnIndex >= state.combat.order.length) state.combat.turnIndex = Math.max(0, state.combat.order.length-1);
  if (!state.combat.order.length && state.combat.active) state.combat.active = false;
  bulkSelection.delete(id);
  if (drawerCharId === id) closeCharDetails();
  addJournal('system', 'Удалён <strong>' + escapeHtml(c.name) + '</strong>.');
  saveGameState(); renderAll(); showToast(c.name + ' удалён', 'success');
}
function bulkDelete(){
  const ids = Array.from(bulkSelection); if (!ids.length) return;
  confirmAction('Удалить выбранных?', 'Будет удалено участников: ' + ids.length + '. Действие можно отменить.', 'Удалить', ()=>{
    pushUndo('Массовое удаление (' + ids.length + ')');
    state.characters = state.characters.filter(c=>!bulkSelection.has(c.id));
    state.combat.order = state.combat.order.filter(id=>!bulkSelection.has(id));
    if (state.combat.turnIndex >= state.combat.order.length) state.combat.turnIndex = Math.max(0, state.combat.order.length-1);
    addJournal('system', 'Массовое удаление: ' + ids.length + ' участников.');
    bulkSelection.clear(); saveGameState(); renderAll(); showToast('Удалено: ' + ids.length, 'success');
  });
}

/* Лист персонажа (drawer) */
function openCharDetails(id){
  const c = getChar(id); if (!c) return;
  drawerCharId = id;
  document.getElementById('drawerType').textContent = c.type==='pc' ? 'Персонаж игрока' : 'NPC / противник';
  document.getElementById('drawerName').textContent = c.name;
  const a = c.abilities;
  const abilityBoxes = ['str','dex','con','int','wis','cha'].map(k=>'<div class="ability-box"><div class="a-label">'+k.toUpperCase()+'</div><div class="a-score">'+a[k]+'</div><div class="a-mod">'+formatMod(abilityMod(a[k]))+'</div></div>').join('');
  const statuses = c.statuses.map(s=>'<span class="status-badge" style="background:'+s.color+'" data-remove-status="'+s.uid+'" title="Снять">'+s.icon+' '+escapeHtml(s.name)+(s.type==='timed'?' <span class="status-dur">'+s.duration+'</span>':'')+'</span>').join('') || '<span class="log-empty">Нет статусов</span>';
  const rolls = c.quickRolls.map(q=>'<span class="quick-roll-btn" data-drawer-roll="'+escapeAttr(q.formula)+'">'+escapeHtml(q.name)+': '+escapeHtml(q.formula)+'<span class="qr-del" data-drawer-del-roll="'+q.id+'">✕</span></span>').join('') || '<span class="log-empty">Нет быстрых бросков</span>';
  const pct = hpPercent(c); const hpClass = pct>50?'':pct>25?'medium':'low';
  document.getElementById('drawerBody').innerHTML =
    '<div class="drawer-hero"><div class="drawer-portrait" style="'+avatarStyle(c)+'">'+(c.portrait?'':initials(c.name))+'</div><div><div class="card-subtitle">'+escapeHtml(c.cls)+' · Уровень '+c.level+'</div><div style="margin-top:6px"><span class="type-pill '+c.type+'">'+(c.type==='pc'?'Отряд':'NPC')+'</span></div></div></div>' +
    '<div class="drawer-stats"><div class="stat-box"><div class="stat-label">HP</div><div class="stat-value">'+c.hpCur+'/'+c.hpMax+'</div></div><div class="stat-box"><div class="stat-label">КД</div><div class="stat-value">'+c.ac+'</div></div><div class="stat-box"><div class="stat-label">Иниц.</div><div class="stat-value">'+formatMod(c.init)+'</div></div></div>' +
    '<div class="hp-bar-container" style="height:26px"><div class="hp-bar-base '+hpClass+'" style="width:'+pct+'%"></div><div class="hp-text"><span>'+c.hpCur+'/'+c.hpMax+'</span>'+(c.tempHp?'<span class="temp-indicator">🛡'+c.tempHp+'</span>':'')+'</div></div>' +
    '<div class="hp-controls" style="margin-top:8px"><button class="hp-btn dmg" data-drawer-hp="-5">-5</button><button class="hp-btn dmg" data-drawer-hp="-1">-1</button><button class="hp-btn heal" data-drawer-hp="1">+1</button><button class="hp-btn heal" data-drawer-hp="5">+5</button><button class="hp-btn temp" data-drawer-temp="1">🛡 Темп</button></div>' +
    '<div class="drawer-section"><h3>Характеристики</h3><div class="ability-grid">'+abilityBoxes+'</div></div>' +
    '<div class="drawer-section"><h3>Статусы</h3><div class="statuses-row">'+statuses+'<button class="add-status-btn" data-drawer-status="1">+ статус</button></div></div>' +
    '<div class="drawer-section"><h3>Быстрые броски</h3><div class="quick-rolls-row">'+rolls+'<button class="add-roll-btn" data-drawer-add-roll="1">+ бросок</button></div></div>' +
    (c.spellAbility ? '<div class="drawer-section"><h3>Магия</h3><div class="detail-box"><div class="detail-label">Сл спасброска / бонус атаки</div><div class="detail-text">'+(c.spellSaveDC||'—')+' / '+formatMod(c.cantripBonus||0)+' · '+c.spellAbility.toUpperCase()+'</div></div></div>' : '') +
    '<div class="drawer-section"><h3>Описание</h3><div class="drawer-desc">'+(c.description?escapeHtml(c.description):'Описания нет.')+'</div></div>';
  document.getElementById('charDrawer').hidden = false;
  document.getElementById('drawerScrim').hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeCharDetails(){
  drawerCharId = null;
  document.getElementById('charDrawer').hidden = true;
  document.getElementById('drawerScrim').hidden = true;
  if (!$$('.modal-scrim:not([hidden])').length) document.body.style.overflow = '';
}
function onCardNameClick(e, id){ e.stopPropagation(); openCharDetails(id); }

/* Статусы */
function openStatusModal(charId){
  bulkStatusMode = charId === 'bulk';
  document.getElementById('statusCharId').value = charId;
  selectedStatusDef = null; currentStatusTab = 'permanent';
  $$('.status-type-tab').forEach(t=>t.classList.toggle('active', t.dataset.tab==='permanent'));
  document.getElementById('durationGroup').hidden = true;
  document.getElementById('customStatusName').value=''; document.getElementById('customStatusIcon').value=''; document.getElementById('customStatusDuration').value=3;
  document.getElementById('statusModalTitle').textContent = bulkStatusMode ? 'Статус для выбранных (' + bulkSelection.size + ')' : 'Наложить статус';
  renderStatusGrid('permanent'); openModal('statusModal');
}
function switchStatusTab(tab, btn){
  currentStatusTab = tab; selectedStatusDef = null;
  $$('.status-type-tab').forEach(t=>t.classList.remove('active')); if (btn) btn.classList.add('active');
  document.getElementById('durationGroup').hidden = tab === 'permanent';
  renderStatusGrid(tab);
}
function renderStatusGrid(tab){
  const grid = document.getElementById('statusGrid');
  let defs = STATUS_DEFS[tab] || [];
  if (tab === 'custom') defs = state.customStatuses;
  if (!defs.length){ grid.innerHTML = '<div class="log-empty" style="grid-column:1/-1">Пока нет особых статусов. Создайте их в Бестиарии.</div>'; return; }
  grid.innerHTML = defs.map((s,i)=>'<div class="status-option" data-status-idx="'+i+'"><span class="so-icon">'+s.icon+'</span><span class="so-name">'+escapeHtml(s.name)+'</span></div>').join('');
  grid.onclick = e => {
    const opt = e.target.closest('.status-option'); if (!opt) return;
    selectedStatusDef = defs[Number(opt.dataset.statusIdx)];
    $$('.status-option', grid).forEach(o=>o.classList.remove('selected')); opt.classList.add('selected');
  };
}
function saveStatus(){
  const charId = document.getElementById('statusCharId').value;
  const targets = bulkStatusMode ? Array.from(bulkSelection).map(getChar).filter(Boolean) : [getChar(charId)].filter(Boolean);
  if (!targets.length){ closeModal('statusModal'); return; }
  let status;
  if (selectedStatusDef){
    status = Object.assign({}, selectedStatusDef, { uid:nextStatusUid(), type: currentStatusTab==='permanent' ? 'permanent' : 'timed', duration: currentStatusTab==='permanent' ? null : clamp(parseInt(document.getElementById('customStatusDuration').value,10)||1,1,100) });
    if (currentStatusTab==='custom' && selectedStatusDef.automation) status.type = 'timed';
  } else {
    const name = document.getElementById('customStatusName').value.trim();
    if (!name){ showToast('Выберите статус или укажите название', 'error'); return; }
    status = { uid:nextStatusUid(), id:'custom_'+Date.now(), name, icon: document.getElementById('customStatusIcon').value.trim() || '✨', color: COLORS[Math.floor(Math.random()*COLORS.length)], type: currentStatusTab==='permanent'?'permanent':'timed', duration: currentStatusTab==='permanent'?null:clamp(parseInt(document.getElementById('customStatusDuration').value,10)||1,1,100) };
  }
  targets.forEach(c => { c.statuses.push(Object.assign({}, status, { uid: nextStatusUid() })); addJournal('status', escapeHtml(c.name) + ': наложен <strong>' + status.icon + ' ' + escapeHtml(status.name) + '</strong>.'); });
  closeModal('statusModal'); bulkStatusMode = false;
  saveGameState(); renderAll(); showToast(status.icon + ' ' + status.name + ' наложен', 'success');
  if (drawerCharId) openCharDetails(drawerCharId);
}
function removeStatus(charId, uid){
  const c = getChar(charId); if (!c) return;
  const s = c.statuses.find(x=>x.uid===uid);
  c.statuses = c.statuses.filter(x=>x.uid!==uid);
  if (s){ addJournal('status', escapeHtml(c.name) + ': снят <strong>' + escapeHtml(s.name) + '</strong>.'); showToast('Снят: ' + s.icon + ' ' + s.name); }
  saveGameState(); renderAll(); if (drawerCharId===charId) openCharDetails(charId);
}

/* Быстрые броски */
function openQuickRollModal(charId){
  document.getElementById('qrCharId').value = charId;
  document.getElementById('qrName').value=''; document.getElementById('qrFormula').value='';
  openModal('quickRollModal');
}
function saveQuickRoll(){
  const c = getChar(document.getElementById('qrCharId').value); if (!c) return;
  const name = document.getElementById('qrName').value.trim(); const formula = document.getElementById('qrFormula').value.trim();
  if (!name || !formula){ showToast('Заполните название и формулу', 'error'); return; }
  const v = validateExpression(formula); if (!v.valid){ showToast(v.error || 'Неверная формула', 'error'); return; }
  c.quickRolls.push({ id: nextQuickRollUid(), name, formula });
  closeModal('quickRollModal'); saveGameState(); renderAll(); showToast('Бросок добавлен: ' + name, 'success');
  if (drawerCharId===c.id) openCharDetails(c.id);
}
function deleteQuickRoll(charId, rollId){
  const c = getChar(charId); if (!c) return;
  c.quickRolls = c.quickRolls.filter(q=>q.id!==rollId);
  saveGameState(); renderAll(); if (drawerCharId===charId) openCharDetails(charId);
}

/* Пресеты */
function renderColorPicker(){
  const picker = document.getElementById('colorPicker'); if (!picker) return;
  picker.innerHTML = COLORS.map(color=>'<div class="color-swatch'+(color===selectedColor?' selected':'')+'" data-color="'+color+'" style="background:'+color+'"></div>').join('');
  picker.onclick = e => { const sw=e.target.closest('.color-swatch'); if (!sw) return; selectedColor=sw.dataset.color; document.getElementById('charColor').value=selectedColor; renderColorPicker(); };
}
function presetHpMax(p){ return p.hpMax || calculateHpFromCon(p.hitDie||8, p.abilities?p.abilities.con:10, p.level||1); }
function renderPresetCatalog(){
  const body = document.getElementById('presetCatalogBody');
  body.innerHTML = CHARACTER_PRESETS.map((p,i)=>'<div class="preset-item" data-preset="'+i+'"><div class="preset-avatar" style="'+(p.portrait?'background-image:url(\''+p.portrait+'\')':'background:'+p.color)+'">'+(p.portrait?'':icon('bug',18))+'</div><div class="preset-info"><div class="preset-name">'+escapeHtml(p.name)+'</div><div class="preset-meta">'+(p.type==='pc'?'PC':'NPC')+' · '+escapeHtml(p.cls)+' · Ур. '+p.level+' · HP '+presetHpMax(p)+' · КД '+p.ac+'</div></div><div class="preset-add">+</div></div>').join('');
  body.onclick = e => { const item=e.target.closest('[data-preset]'); if (item) addCharacterFromPreset(Number(item.dataset.preset)); };
}
function openPresetCatalog(){ renderPresetCatalog(); openModal('presetCatalogModal'); }
function addCharacterFromPreset(index){
  const p = CHARACTER_PRESETS[index]; if (!p) return;
  const hp = presetHpMax(p);
  const c = makeCharacter(Object.assign({}, p, { hpMax:hp, hpCur:hp, x:650+Math.random()*300, y:250+Math.random()*350, quickRolls:(p.quickRolls||[]).map(q=>Object.assign({id:nextQuickRollUid()},q)) }));
  state.characters.push(c);
  closeModal('presetCatalogModal');
  addJournal('system', 'Из бестиария добавлен <strong>' + escapeHtml(c.name) + '</strong>.');
  saveGameState(); renderAll(); showToast(c.name + ' добавлен', 'success');
}
