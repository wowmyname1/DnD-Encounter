/* Рендер интерфейса: ростер, карта, таблица, журнал, бестиарий. */
'use strict';

function renderAll(){
  renderRoster();
  renderTokens();
  renderInitOrder();
  updateTurnInfo();
  renderTableLog();
  renderDiceHistory();
  renderSavedRolls();
  updateActiveRollUI();
  renderSpellQuick();
  applyMapState();
  if (currentPage === 'characters') renderCharTable();
  if (currentPage === 'journal') renderJournal();
  if (currentPage === 'bestiary') renderBestiary();
  if (drawerCharId && getChar(drawerCharId)) openCharDetails(drawerCharId);
}

function filteredRoster(type){
  const q = (state.ui.rosterSearch || '').toLowerCase();
  let list = state.characters.filter(c => c.type === type);
  if (state.ui.rosterFilter !== 'all') list = list.filter(c => c.type === state.ui.rosterFilter);
  if (q) list = list.filter(c => (c.name + ' ' + c.cls + ' ' + c.description).toLowerCase().includes(q));
  const sort = state.ui.rosterSort;
  if (sort === 'name') list.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  else if (sort === 'hp') list.sort((a,b)=>hpPercent(a)-hpPercent(b));
  else if (sort === 'init') list.sort((a,b)=>(b.initiativeScore ?? b.init)-(a.initiativeScore ?? a.init));
  return list;
}
function statusBadges(c){
  return c.statuses.map(s => '<span class="status-badge" style="background:'+s.color+'" data-remove-status="'+s.uid+'" title="Снять '+escapeAttr(s.name)+'">'+s.icon+(s.type==='timed'?'<span class="status-dur">'+s.duration+'</span>':'')+'</span>').join('');
}
function quickRollChips(c){
  return c.quickRolls.map(q => '<button class="quick-roll-btn" data-quick-roll="'+escapeAttr(q.formula)+'" data-source="'+escapeAttr(c.name)+'">'+escapeHtml(q.name)+': '+escapeHtml(q.formula)+'<span class="qr-del" data-del-quick="'+q.id+'">✕</span></button>').join('');
}
function cardHtml(c){
  const pct = hpPercent(c); const hpClass = pct>50?'':pct>25?'medium':'low';
  const isActive = state.combat.active && state.combat.order[state.combat.turnIndex] === c.id;
  const isAoe = activeRoll && activeRoll.mode==='aoe' && activeRoll.aoeTargets.has(c.id);
  const isSpell = activeSpell && activeSpell.selecting && activeSpell.targets.has(c.id);
  const tempPct = c.hpMax>0 ? Math.min(100 - pct, (c.tempHp/c.hpMax)*100) : 0;
  let preview = '';
  if (activeRoll){
    const sum = getSelectedSum();
    if (sum > 0 && (activeRoll.mode==='single' || isAoe || activeRoll.mode==='spread')){
      const sign = activeRoll.applyType==='damage' ? '-' : '+';
      preview = '<span class="hp-preview '+activeRoll.applyType+'">'+sign+sum+'</span>';
    }
  }
  return '<div class="char-card'+(isActive?' active-turn':'')+(isDown(c)?' dead':'')+(isAoe?' aoe-target':'')+(isSpell?' spell-target':'')+'" data-char-id="'+c.id+'" draggable="true">' +
    '<span class="card-grip" data-drag-char="'+c.id+'">'+icon('grip-vertical',13)+'</span>' +
    '<div class="card-top"><div class="card-avatar" style="'+avatarStyle(c)+'">'+(c.portrait?'':initials(c.name))+'</div>' +
    '<div class="card-info"><div class="card-name" data-open-details="'+c.id+'">'+escapeHtml(c.name)+'</div><div class="card-subtitle">'+escapeHtml(c.cls)+' · Ур.'+c.level+' · КД '+c.ac+'</div></div>' +
    '<div class="card-initiative" title="Инициатива">'+(c.initiativeScore ?? formatMod(c.init))+'</div></div>' +
    '<div class="hp-section"><div class="hp-bar-container" data-hp-bar="'+c.id+'"><div class="hp-bar-base '+hpClass+'" style="width:'+pct+'%"></div>'+(c.tempHp?'<div class="hp-bar-temp" style="left:'+pct+'%;width:'+tempPct+'%"></div>':'')+'<div class="hp-text"><span>'+c.hpCur+'/'+c.hpMax+'</span>'+(c.tempHp?'<span class="temp-indicator">🛡'+c.tempHp+'</span>':'')+'</div>'+preview+'</div>' +
    '<div class="hp-controls"><button class="hp-btn dmg" data-hp="'+c.id+'" data-delta="-1">-1</button><button class="hp-btn dmg" data-hp="'+c.id+'" data-delta="-5">-5</button><button class="hp-btn heal" data-hp="'+c.id+'" data-delta="1">+1</button><button class="hp-btn heal" data-hp="'+c.id+'" data-delta="5">+5</button><button class="hp-btn temp" data-temp="'+c.id+'">🛡</button><button class="hp-edit-btn" data-edit-hp="'+c.id+'" title="Ввести значение">'+icon('pencil',12)+'</button><input type="text" class="hp-inline-input" data-hp-input="'+c.id+'" placeholder="+5, -3, t10, 25"></div></div>' +
    '<div class="statuses-row">'+statusBadges(c)+'<button class="add-status-btn" data-add-status="'+c.id+'">+ статус</button></div>' +
    '<div class="quick-rolls-row">'+quickRollChips(c)+'<button class="add-roll-btn" data-add-roll="'+c.id+'">+ бросок</button></div>' +
    '<div class="card-actions"><button class="card-action-btn" data-menu="'+c.id+'" title="Действия">⋯</button></div></div>';
}
function renderRoster(){
  const pc = filteredRoster('pc'), npc = filteredRoster('npc');
  document.getElementById('pcList').innerHTML = pc.map(cardHtml).join('');
  document.getElementById('npcList').innerHTML = npc.map(cardHtml).join('');
  document.getElementById('pcCount').textContent = state.characters.filter(c=>c.type==='pc').length;
  document.getElementById('npcCount').textContent = state.characters.filter(c=>c.type==='npc').length;
  document.getElementById('countAll').textContent = state.characters.length;
  document.getElementById('pcGroupCount').textContent = pc.length;
  document.getElementById('npcGroupCount').textContent = npc.length;
  const showPc = state.ui.rosterFilter !== 'npc' && pc.length;
  const showNpc = state.ui.rosterFilter !== 'pc' && npc.length;
  document.querySelector('.roster-group[data-group=pc]').style.display = showPc ? '' : 'none';
  document.querySelector('.roster-group[data-group=npc]').style.display = showNpc ? '' : 'none';
  document.getElementById('rosterEmpty').hidden = !!(showPc || showNpc);
  $$('#rosterFilters .chip').forEach(ch=>ch.classList.toggle('active', ch.dataset.filter===state.ui.rosterFilter));
  document.getElementById('rosterSort').value = state.ui.rosterSort;
}
function renderTokens(){
  const layer = document.getElementById('mapContainer');
  const size = state.map.tokenSize;
  layer.innerHTML = state.characters.map(c=>{
    const isActive = state.combat.active && state.combat.order[state.combat.turnIndex]===c.id;
    const isAoe = activeRoll && activeRoll.mode==='aoe' && activeRoll.aoeTargets.has(c.id);
    const isSpell = activeSpell && activeSpell.selecting && activeSpell.targets.has(c.id);
    const dots = c.statuses.slice(0,6).map(s=>'<span class="token-status-dot" style="background:'+s.color+'" title="'+escapeAttr(s.name)+'"></span>').join('');
    return '<div class="map-token'+(isActive?' active-token':'')+(isDown(c)?' dead-token':'')+(isAoe?' aoe-target':'')+(isSpell?' spell-target':'')+'" data-id="'+c.id+'" style="left:'+c.x+'px;top:'+c.y+'px;width:'+size+'px;height:'+size+'px;--token-color:'+c.color+'">' +
      '<div class="token-img" style="'+avatarStyle(c)+'">'+(c.portrait?'':'<span style="position:absolute;inset:0;display:grid;place-items:center;font-weight:900;color:#10170f">'+initials(c.name)+'</span>')+'</div>' +
      '<div class="token-statuses">'+dots+'</div><div class="token-name">'+escapeHtml(c.name)+'</div><div class="token-hp">'+c.hpCur+(c.tempHp?' 🛡'+c.tempHp:'')+'</div></div>';
  }).join('');
  $$('.map-token', layer).forEach(t => makeDraggable(t, getChar(Number(t.dataset.id))));
  updateFogHoles();
}
function renderTableLog(){
  const el = document.getElementById('tableLog');
  const entries = state.journal.slice(0, 12);
  el.innerHTML = entries.map(logEntryHtml).join('') || '<div class="log-empty">Событий пока нет. Бросьте кубик или начните бой.</div>';
}
function logIcon(type){ return ({roll:'dices',damage:'sword',heal:'heart',status:'sparkles',combat:'swords',note:'notebook-pen',system:'info'})[type] || 'circle'; }
function logEntryHtml(e){
  return '<div class="log-entry"><span class="log-icon '+e.type+'">'+icon(logIcon(e.type),13)+'</span><div class="log-body"><div class="log-text">'+e.text+'</div><div class="log-meta">'+fmtTime(e.ts)+'</div></div></div>';
}
function renderJournal(){
  const q = (state.ui.journalSearch||'').toLowerCase();
  const f = state.ui.journalFilter;
  const list = state.journal.filter(e => (f==='all' || e.type===f) && (!q || e.text.toLowerCase().includes(q)));
  const el = document.getElementById('journalList');
  el.innerHTML = list.map(e => '<div class="journal-entry'+(e.type==='note'?' note':'')+'"><span class="journal-time">'+fmtTime(e.ts)+'</span><span class="log-icon '+e.type+'">'+icon(logIcon(e.type),14)+'</span><div class="log-body"><div class="log-text">'+e.text+'</div><div class="log-meta">'+({roll:'Бросок',damage:'Урон',heal:'Лечение',status:'Статус',combat:'Бой',note:'Заметка',system:'Система'})[e.type]+'</div></div>'+(e.type==='note'?'<div class="journal-actions"><button class="icon-btn tiny" data-del-journal="'+e.id+'" title="Удалить">'+icon('trash-2',13)+'</button></div>':'')+'</div>').join('') || '<div class="log-empty">Ничего не найдено.</div>';
  document.getElementById('journalFilter').value = f;
}
function renderCharTable(){
  const q = (state.ui.charSearch||'').toLowerCase();
  let list = state.characters.slice();
  if (state.ui.charFilter !== 'all') list = list.filter(c=>c.type===state.ui.charFilter);
  if (state.ui.charStatus === 'alive') list = list.filter(c=>!isDown(c));
  else if (state.ui.charStatus === 'down') list = list.filter(isDown);
  else if (state.ui.charStatus === 'status') list = list.filter(c=>c.statuses.length);
  if (q) list = list.filter(c=>(c.name+' '+c.cls+' '+c.description).toLowerCase().includes(q));
  const sort = state.ui.charSort;
  if (sort==='name') list.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  else if (sort==='level') list.sort((a,b)=>b.level-a.level);
  else if (sort==='hp') list.sort((a,b)=>hpPercent(a)-hpPercent(b));
  else if (sort==='ac') list.sort((a,b)=>b.ac-a.ac);
  const body = document.getElementById('charTableBody');
  body.innerHTML = list.map(c=>{
    const pct = hpPercent(c); const cls = pct>50?'':pct>25?'medium':'low';
    return '<tr draggable="true" data-row-id="'+c.id+'"><td class="check-col"><input type="checkbox" data-bulk-id="'+c.id+'"'+(bulkSelection.has(c.id)?' checked':'')+'></td>' +
      '<td><div class="table-char" data-open-details="'+c.id+'"><div class="table-avatar" style="'+avatarStyle(c)+'">'+(c.portrait?'':initials(c.name))+'</div><div><div class="table-char-name">'+escapeHtml(c.name)+'</div><div class="table-char-sub">'+escapeHtml(c.cls)+'</div></div></div></td>' +
      '<td><span class="type-pill '+c.type+'">'+(c.type==='pc'?'PC':'NPC')+'</span></td><td>'+c.level+'</td>' +
      '<td><div class="mini-hp"><span class="'+cls+'" style="width:'+pct+'%"></span></div><div class="table-char-sub">'+c.hpCur+'/'+c.hpMax+(c.tempHp?' 🛡'+c.tempHp:'')+'</div></td>' +
      '<td>'+c.ac+'</td><td>'+formatMod(c.init)+'</td><td>'+c.statuses.map(s=>s.icon).join(' ')+'</td>' +
      '<td><div class="row-actions"><button class="icon-btn tiny" data-edit-char="'+c.id+'" title="Редактировать">'+icon('pencil',13)+'</button><button class="icon-btn tiny" data-menu="'+c.id+'" title="Ещё">'+icon('more-horizontal',13)+'</button></div></td></tr>';
  }).join('') || '<tr><td colspan="9"><div class="log-empty">Персонажи не найдены.</div></td></tr>';
  document.getElementById('charTypeFilter').value = state.ui.charFilter;
  document.getElementById('charStatusFilter').value = state.ui.charStatus;
  document.getElementById('charSort').value = sort;
  const bar = document.getElementById('bulkBar');
  bar.hidden = bulkSelection.size === 0;
  document.getElementById('bulkCount').textContent = bulkSelection.size + ' выбрано';
  document.getElementById('selectAllChars').checked = list.length > 0 && list.every(c=>bulkSelection.has(c.id));
  renderSavedViews();
}
function renderSavedViews(){
  const sel = document.getElementById('savedViews');
  sel.innerHTML = '<option value="">Сохранённые виды</option>' + state.savedViews.map(v=>'<option value="'+v.id+'">'+escapeHtml(v.name)+'</option>').join('');
}
function renderBestiary(){
  document.getElementById('bestiaryPresets').innerHTML = CHARACTER_PRESETS.map((p,i)=>'<button class="preset-card" data-add-preset="'+i+'"><div class="preset-avatar" style="'+(p.portrait?'background-image:url(\''+p.portrait+'\')':'background:'+p.color)+'">'+(p.portrait?'':icon('bug',18))+'</div><div><div class="preset-name">'+escapeHtml(p.name)+'</div><div class="preset-meta">'+(p.type==='pc'?'PC':'NPC')+' · Ур. '+p.level+' · HP '+presetHpMax(p)+' · КД '+p.ac+'</div></div></button>').join('');
  renderSpellCatalog(document.getElementById('spellCatalog'));
  const cat = document.getElementById('statusCatalog');
  const all = STATUS_CATALOG.concat(state.customStatuses);
  cat.innerHTML = all.map((s,i)=>'<div class="status-cat-item"><span class="status-cat-icon" style="background:'+(s.color||'#3a2a55')+'">'+s.icon+'</span><div><h3>'+escapeHtml(s.name)+'</h3><p>'+escapeHtml(s.description||'')+'</p></div><button class="btn btn-ghost btn-sm" data-use-special="'+i+'">Применить</button></div>').join('');
}
function renderSpellQuick(){
  const el = document.getElementById('spellQuick');
  const spells = SPELL_CATALOG.slice(0,3);
  el.innerHTML = spells.map(s=>'<button class="spell-quick-item" data-cast-spell="'+s.id+'"><span class="spell-icon">'+s.icon+'</span><span class="spell-info"><span class="spell-name">'+escapeHtml(s.name)+'</span><span class="spell-meta">'+s.level+' круг · '+escapeHtml(s.school)+'</span></span><span class="spell-cast">Каст</span></button>').join('');
}
function promptText(title, placeholder, cb){
  const scrim = document.createElement('div'); scrim.className='modal-scrim'; scrim.id='promptModal';
  scrim.innerHTML = '<div class="modal modal-sm"><div class="modal-head"><h2>'+escapeHtml(title)+'</h2><button class="icon-btn" data-prompt-close>'+icon('x',16)+'</button></div><div class="modal-body"><input id="promptInput" placeholder="'+escapeAttr(placeholder)+'" maxlength="40"></div><div class="modal-foot"><button class="btn btn-ghost" data-prompt-close>Отмена</button><button class="btn btn-gold" data-prompt-ok>Сохранить</button></div></div>';
  document.body.appendChild(scrim); document.body.style.overflow='hidden';
  const input = scrim.querySelector('#promptInput'); setTimeout(()=>input.focus(),40);
  const close = ()=>{ scrim.remove(); if (!$$('.modal-scrim:not([hidden])').length && $('#charDrawer').hidden) document.body.style.overflow=''; };
  scrim.addEventListener('click', e=>{ if (e.target===scrim || e.target.closest('[data-prompt-close]')) close(); if (e.target.closest('[data-prompt-ok]')){ const v=input.value.trim(); if (v){ cb(v); close(); } else input.focus(); } });
  input.addEventListener('keydown', e=>{ if (e.key==='Enter'){ const v=input.value.trim(); if (v){ cb(v); close(); } } if (e.key==='Escape') close(); });
}
