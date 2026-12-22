/* Карта, перетаскивание, глобальные обработчики и инициализация. */
'use strict';

let baseScale = 1;
let rulerPoints = [];
let panState = null;

function fitMap(){
  const vp = document.getElementById('mapViewport'); if (!vp) return;
  baseScale = Math.min(vp.clientWidth / WORLD.w, vp.clientHeight / WORLD.h);
  applyMapState();
}
function applyMapState(){
  const world = document.getElementById('mapWorld'); if (!world) return;
  const m = state.map;
  const scale = baseScale * m.zoom;
  world.style.transform = 'translate(-50%,-50%) translate(' + m.panX + 'px,' + m.panY + 'px) scale(' + scale + ')';
  document.getElementById('mapGrid').style.display = m.grid ? '' : 'none';
  document.getElementById('mapImage').style.filter = 'brightness(' + (m.light/100) + ') saturate(1.05)';
  document.getElementById('fogRect').style.display = m.fog ? '' : 'none';
  document.getElementById('zoomVal').textContent = Math.round(m.zoom*100) + '%';
  document.getElementById('tokenSizeVal').textContent = m.tokenSize;
  document.getElementById('lightVal').textContent = m.light + '%';
  document.getElementById('lightRange').value = m.light;
  document.getElementById('toolGrid').classList.toggle('active', m.grid);
  document.getElementById('toolSnap').classList.toggle('active', m.snap);
  document.getElementById('toolFog').classList.toggle('active', m.fog);
  document.getElementById('toolGrid').setAttribute('aria-pressed', String(m.grid));
  document.getElementById('toolSnap').setAttribute('aria-pressed', String(m.snap));
  document.getElementById('toolFog').setAttribute('aria-pressed', String(m.fog));
  document.getElementById('mapHint').style.display = state.settings.hints ? '' : 'none';
  document.getElementById('mapViewport').classList.toggle('ruler-mode', rulerMode);
  updateFogHoles();
}
let rulerMode = false;
function updateFogHoles(){
  const g = document.getElementById('fogHoles'); if (!g) return;
  g.innerHTML = state.characters.filter(c=>c.type==='pc' && !isDown(c)).map(c=>'<circle cx="'+c.x+'" cy="'+c.y+'" r="190" fill="black"/>').join('');
}
function clientToWorld(clientX, clientY){
  const world = document.getElementById('mapWorld');
  const rect = world.getBoundingClientRect();
  const scale = baseScale * state.map.zoom;
  return { x:(clientX-rect.left)/scale, y:(clientY-rect.top)/scale };
}
function makeDraggable(token, c){
  if (!c) return;
  token.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    token.setPointerCapture(e.pointerId);
    const start = { x:e.clientX, y:e.clientY, ox:c.x, oy:c.y };
    let moved = false;
    const scale = baseScale * state.map.zoom;
    const onMove = ev => {
      const dx = (ev.clientX-start.x)/scale, dy = (ev.clientY-start.y)/scale;
      if (Math.abs(dx)>3 || Math.abs(dy)>3) moved = true;
      let nx = clamp(start.ox+dx, 20, WORLD.w-20), ny = clamp(start.oy+dy, 20, WORLD.h-20);
      if (state.map.snap){ nx = Math.round(nx/WORLD.cell)*WORLD.cell; ny = Math.round(ny/WORLD.cell)*WORLD.cell; }
      c.x = nx; c.y = ny;
      token.style.left = nx+'px'; token.style.top = ny+'px';
      updateFogHoles();
    };
    const onUp = ev => {
      token.removeEventListener('pointermove', onMove);
      token.removeEventListener('pointerup', onUp);
      token.removeEventListener('pointercancel', onUp);
      if (!moved) onTokenClick(c.id);
      else { saveGameState(); renderTokens(); }
    };
    token.addEventListener('pointermove', onMove);
    token.addEventListener('pointerup', onUp);
    token.addEventListener('pointercancel', onUp);
  });
}
function setupMap(){
  const vp = document.getElementById('mapViewport');
  vp.addEventListener('pointerdown', e => {
    if (e.target.closest('.map-token')) return;
    if (rulerMode){
      const p = clientToWorld(e.clientX, e.clientY);
      rulerPoints.push(p); if (rulerPoints.length > 2) rulerPoints = [p];
      drawRuler(); return;
    }
    panState = { x:e.clientX, y:e.clientY, px:state.map.panX, py:state.map.panY };
    vp.classList.add('panning'); vp.setPointerCapture(e.pointerId);
  });
  vp.addEventListener('pointermove', e => {
    if (!panState) return;
    state.map.panX = panState.px + (e.clientX-panState.x);
    state.map.panY = panState.py + (e.clientY-panState.y);
    applyMapState();
  });
  const endPan = () => { if (panState){ panState=null; vp.classList.remove('panning'); saveGameState(); } };
  vp.addEventListener('pointerup', endPan); vp.addEventListener('pointercancel', endPan);
  vp.addEventListener('wheel', e => {
    e.preventDefault();
    state.map.zoom = clamp(state.map.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.4, 3);
    applyMapState(); saveGameState();
  }, { passive:false });
  document.getElementById('toolGrid').addEventListener('click', ()=>{ state.map.grid=!state.map.grid; applyMapState(); saveGameState(); });
  document.getElementById('toolSnap').addEventListener('click', ()=>{ state.map.snap=!state.map.snap; applyMapState(); saveGameState(); showToast(state.map.snap?'Привязка включена':'Привязка выключена'); });
  document.getElementById('toolFog').addEventListener('click', ()=>{ state.map.fog=!state.map.fog; applyMapState(); saveGameState(); });
  document.getElementById('toolRuler').addEventListener('click', ()=>{ rulerMode=!rulerMode; rulerPoints=[]; drawRuler(); document.getElementById('toolRuler').classList.toggle('active', rulerMode); applyMapState(); if (rulerMode) showToast('Кликните две точки на карте'); });
  document.getElementById('lightRange').addEventListener('input', e=>{ state.map.light=Number(e.target.value); applyMapState(); });
  document.getElementById('lightRange').addEventListener('change', saveGameState);
  document.getElementById('zoomIn').addEventListener('click', ()=>{ state.map.zoom=clamp(state.map.zoom*1.15,0.4,3); applyMapState(); saveGameState(); });
  document.getElementById('zoomOut').addEventListener('click', ()=>{ state.map.zoom=clamp(state.map.zoom/1.15,0.4,3); applyMapState(); saveGameState(); });
  document.getElementById('tokenBigger').addEventListener('click', ()=>{ state.map.tokenSize=clamp(state.map.tokenSize+8,40,110); renderTokens(); applyMapState(); saveGameState(); });
  document.getElementById('tokenSmaller').addEventListener('click', ()=>{ state.map.tokenSize=clamp(state.map.tokenSize-8,40,110); renderTokens(); applyMapState(); saveGameState(); });
  document.getElementById('toolScatter').addEventListener('click', ()=>{
    state.characters.forEach(c=>{ c.x = 150+Math.random()*(WORLD.w-300); c.y = 150+Math.random()*(WORLD.h-300); if (state.map.snap){ c.x=Math.round(c.x/WORLD.cell)*WORLD.cell; c.y=Math.round(c.y/WORLD.cell)*WORLD.cell; } });
    saveGameState(); renderTokens(); showToast('Жетоны расставлены');
  });
  document.getElementById('toolResetMap').addEventListener('click', ()=>{ state.map = Object.assign(defaultMapState(), { tokenSize:state.map.tokenSize }); rulerPoints=[]; drawRuler(); fitMap(); saveGameState(); showToast('Вид карты сброшен'); });
  document.getElementById('toolExportMap').addEventListener('click', exportMapPng);
  window.addEventListener('resize', fitMap);
}
function drawRuler(){
  const g = document.getElementById('rulerGroup'); const readout = document.getElementById('rulerReadout');
  if (rulerPoints.length < 1){ g.style.display='none'; readout.hidden=true; return; }
  g.style.display='';
  const a = rulerPoints[0]; const b = rulerPoints[1] || a;
  document.getElementById('rulerLine').setAttribute('x1',a.x); document.getElementById('rulerLine').setAttribute('y1',a.y);
  document.getElementById('rulerLine').setAttribute('x2',b.x); document.getElementById('rulerLine').setAttribute('y2',b.y);
  document.getElementById('rulerA').setAttribute('cx',a.x); document.getElementById('rulerA').setAttribute('cy',a.y);
  document.getElementById('rulerB').setAttribute('cx',b.x); document.getElementById('rulerB').setAttribute('cy',b.y);
  const dist = Math.hypot(b.x-a.x, b.y-a.y) / WORLD.cell * 5;
  const txt = document.getElementById('rulerText');
  txt.setAttribute('x',(a.x+b.x)/2+12); txt.setAttribute('y',(a.y+b.y)/2-12); txt.textContent = Math.round(dist) + ' фт';
  readout.hidden = false; readout.textContent = 'Дистанция: ' + Math.round(dist) + ' фт';
}
function exportMapPng(){
  const canvas = document.createElement('canvas'); canvas.width = WORLD.w; canvas.height = WORLD.h;
  const ctx = canvas.getContext('2d');
  const img = document.getElementById('mapImage');
  const draw = () => {
    const ir = img.naturalWidth/img.naturalHeight, wr = WORLD.w/WORLD.h;
    let dw, dh, dx, dy;
    if (ir > wr){ dh = WORLD.h; dw = dh*ir; dx = (WORLD.w-dw)/2; dy = 0; } else { dw = WORLD.w; dh = dw/ir; dx = 0; dy = (WORLD.h-dh)/2; }
    ctx.filter = 'brightness(' + (state.map.light/100) + ')';
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.filter = 'none';
    if (state.map.grid){ ctx.strokeStyle='rgba(233,239,228,.14)'; ctx.lineWidth=1; for (let x=0;x<=WORLD.w;x+=WORLD.cell){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,WORLD.h); ctx.stroke(); } for (let y=0;y<=WORLD.h;y+=WORLD.cell){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(WORLD.w,y); ctx.stroke(); } }
    state.characters.forEach(c=>{
      const r = state.map.tokenSize/2;
      ctx.beginPath(); ctx.arc(c.x,c.y,r,0,Math.PI*2); ctx.fillStyle=c.color; ctx.fill();
      ctx.lineWidth=3; ctx.strokeStyle = isDown(c) ? '#555' : '#0a100d'; ctx.stroke();
      ctx.fillStyle='#10170f'; ctx.font='800 20px Manrope, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(initials(c.name), c.x, c.y);
      ctx.fillStyle='#fff'; ctx.font='700 13px Manrope, sans-serif'; ctx.fillText(c.name, c.x, c.y+r+14);
      ctx.fillText(c.hpCur + '/' + c.hpMax, c.x, c.y+r+30);
    });
    if (state.map.fog){ ctx.fillStyle='rgba(5,10,8,.75)'; ctx.fillRect(0,0,WORLD.w,WORLD.h); ctx.globalCompositeOperation='destination-out'; state.characters.filter(c=>c.type==='pc'&&!isDown(c)).forEach(c=>{ ctx.beginPath(); ctx.arc(c.x,c.y,190,0,Math.PI*2); ctx.fill(); }); ctx.globalCompositeOperation='source-over'; }
    canvas.toBlob(blob => { downloadFile('grimuar-map.png', blob, 'image/png'); showToast('Карта экспортирована', 'success'); });
  };
  if (img.complete && img.naturalWidth) draw(); else img.onload = draw;
}

/* Глобальная делегация */
function setupGlobalListeners(){
  document.addEventListener('click', e => {
    const t = e.target;
    const nav = t.closest('[data-nav]'); if (nav){ navigate(nav.dataset.nav); return; }
    const close = t.closest('[data-close]'); if (close){ closeModal(close.dataset.close); return; }
    const details = t.closest('[data-open-details]'); if (details){ e.stopPropagation(); openCharDetails(Number(details.dataset.openDetails)); return; }
    const menu = t.closest('[data-menu]'); if (menu){ openCharMenu(e, Number(menu.dataset.menu)); return; }
    const hp = t.closest('[data-hp]'); if (hp){ e.stopPropagation(); changeHp(Number(hp.dataset.hp), Number(hp.dataset.delta)); return; }
    const temp = t.closest('[data-temp]'); if (temp){ e.stopPropagation(); promptTempHp(Number(temp.dataset.temp)); return; }
    const editHp = t.closest('[data-edit-hp]'); if (editHp){ e.stopPropagation(); const input = editHp.parentElement.querySelector('.hp-inline-input'); if (input){ input.classList.toggle('show'); input.value=''; input.focus(); } return; }
    const addStatus = t.closest('[data-add-status]'); if (addStatus){ e.stopPropagation(); openStatusModal(Number(addStatus.dataset.addStatus)); return; }
    const remStatus = t.closest('[data-remove-status]'); if (remStatus){ e.stopPropagation(); const card = remStatus.closest('[data-char-id]'); const cid = card ? Number(card.dataset.charId) : drawerCharId; removeStatus(cid, Number(remStatus.dataset.removeStatus)); return; }
    const addRoll = t.closest('[data-add-roll]'); if (addRoll){ e.stopPropagation(); openQuickRollModal(Number(addRoll.dataset.addRoll)); return; }
    const delQuick = t.closest('[data-del-quick]'); if (delQuick){ e.stopPropagation(); const card = delQuick.closest('[data-char-id]'); deleteQuickRoll(Number(card.dataset.charId), Number(delQuick.dataset.delQuick)); return; }
    const quick = t.closest('[data-quick-roll]'); if (quick){ e.stopPropagation(); rollQuickFormula(quick.dataset.quickRoll, quick.dataset.source); return; }
    const editChar = t.closest('[data-edit-char]'); if (editChar){ openCharacterEditor(Number(editChar.dataset.editChar)); return; }
    const delJournal = t.closest('[data-del-journal]'); if (delJournal){ pushUndo('Удаление заметки'); state.journal = state.journal.filter(x=>x.id!==Number(delJournal.dataset.delJournal)); saveGameState(); renderJournal(); renderTableLog(); return; }
    const addPreset = t.closest('[data-add-preset]'); if (addPreset){ addCharacterFromPreset(Number(addPreset.dataset.addPreset)); return; }
    const cast = t.closest('[data-cast-spell]'); if (cast){ castSpell(cast.dataset.castSpell); return; }
    const special = t.closest('[data-use-special]'); if (special){ useSpecialStatus(Number(special.dataset.useSpecial)); return; }
    const drawerHp = t.closest('[data-drawer-hp]'); if (drawerHp){ changeHp(drawerCharId, Number(drawerHp.dataset.drawerHp)); return; }
    const drawerTemp = t.closest('[data-drawer-temp]'); if (drawerTemp){ const v = prompt('Временные HP:', '5'); if (v!==null){ const n=parseInt(v,10); if (!isNaN(n)&&n>0) applyTempHp(drawerCharId,n); } return; }
    const drawerStatus = t.closest('[data-drawer-status]'); if (drawerStatus){ openStatusModal(drawerCharId); return; }
    const drawerAddRoll = t.closest('[data-drawer-add-roll]'); if (drawerAddRoll){ openQuickRollModal(drawerCharId); return; }
    const drawerDelRoll = t.closest('[data-drawer-del-roll]'); if (drawerDelRoll){ e.stopPropagation(); deleteQuickRoll(drawerCharId, Number(drawerDelRoll.dataset.drawerDelRoll)); return; }
    const drawerRoll = t.closest('[data-drawer-roll]'); if (drawerRoll){ rollQuickFormula(drawerRoll.dataset.drawerRoll, getChar(drawerCharId).name); return; }
    const card = t.closest('.char-card');
    if (card && !t.closest('button,input,select,.hp-bar-container,.status-badge,.quick-roll-btn,.card-grip')){ onCardClick(e, Number(card.dataset.charId)); return; }
    if (!t.closest('.context-menu')) closeCharMenu();
  });
  document.addEventListener('keydown', e => {
    const inField = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (e.key === 'Escape'){
      if (document.getElementById('promptModal')) return;
      closeCharMenu();
      const openM = $$('.modal-scrim:not([hidden])').pop();
      if (openM){ closeModal(openM.id); return; }
      if (!document.getElementById('charDrawer').hidden){ closeCharDetails(); return; }
      if (activeRoll){ clearActiveRoll(); return; }
      if (activeSpell){ activeSpell=null; renderAll(); return; }
      if (rulerMode){ rulerMode=false; rulerPoints=[]; drawRuler(); document.getElementById('toolRuler').classList.remove('active'); applyMapState(); }
      return;
    }
    if (inField) return;
    if (activeRoll){
      if (e.key==='1') setRollMode('single');
      else if (e.key==='2') setRollMode('aoe');
      else if (e.key==='3') setRollMode('spread');
      else if (e.key==='Enter' && activeRoll.mode==='aoe') applyAoE();
    }
    if (e.key==='n' && state.combat.active) nextTurn();
  });
  document.addEventListener('change', e => {
    const bulk = e.target.closest('[data-bulk-id]');
    if (bulk){ const id=Number(bulk.dataset.bulkId); if (bulk.checked) bulkSelection.add(id); else bulkSelection.delete(id); renderCharTable(); }
  });
  document.getElementById('selectAllChars').addEventListener('change', e => {
    const rows = $$('#charTableBody [data-bulk-id]');
    rows.forEach(cb => { const id=Number(cb.dataset.bulkId); if (e.target.checked) bulkSelection.add(id); else bulkSelection.delete(id); });
    renderCharTable();
  });
  document.getElementById('bulkClearBtn').addEventListener('click', ()=>{ bulkSelection.clear(); renderCharTable(); });
  document.getElementById('bulkDeleteBtn').addEventListener('click', bulkDelete);
  document.getElementById('bulkStatusBtn').addEventListener('click', ()=>openStatusModal('bulk'));
  document.getElementById('rosterSearch').addEventListener('input', e=>{ state.ui.rosterSearch=e.target.value; renderRoster(); });
  document.getElementById('rosterClearSearch').addEventListener('click', ()=>{ state.ui.rosterSearch=''; document.getElementById('rosterSearch').value=''; renderRoster(); });
  document.getElementById('rosterFilters').addEventListener('click', e=>{ const ch=e.target.closest('.chip'); if (!ch) return; state.ui.rosterFilter=ch.dataset.filter; renderRoster(); });
  document.getElementById('rosterSort').addEventListener('change', e=>{ state.ui.rosterSort=e.target.value; renderRoster(); });
  document.getElementById('charSearch').addEventListener('input', e=>{ state.ui.charSearch=e.target.value; renderCharTable(); });
  document.getElementById('charTypeFilter').addEventListener('change', e=>{ state.ui.charFilter=e.target.value; renderCharTable(); });
  document.getElementById('charStatusFilter').addEventListener('change', e=>{ state.ui.charStatus=e.target.value; renderCharTable(); });
  document.getElementById('charSort').addEventListener('change', e=>{ state.ui.charSort=e.target.value; renderCharTable(); });
  document.getElementById('savedViews').addEventListener('change', e=>{ const v=state.savedViews.find(x=>String(x.id)===e.target.value); if (!v) return; Object.assign(state.ui, { charFilter:v.filter, charStatus:v.status, charSort:v.sort, charSearch:v.search }); document.getElementById('charSearch').value=v.search; renderCharTable(); showToast('Вид «'+v.name+'» применён'); });
  document.getElementById('saveViewBtn').addEventListener('click', ()=>promptText('Название вида','Например: Раненые NPC', name=>{ state.savedViews.push({ id:Date.now(), name, filter:state.ui.charFilter, status:state.ui.charStatus, sort:state.ui.charSort, search:state.ui.charSearch }); saveGameState(); renderSavedViews(); showToast('Вид сохранён','success'); }));
  document.getElementById('journalSearch').addEventListener('input', e=>{ state.ui.journalSearch=e.target.value; renderJournal(); });
  document.getElementById('journalFilter').addEventListener('change', e=>{ state.ui.journalFilter=e.target.value; renderJournal(); });
  document.getElementById('addNoteBtn').addEventListener('click', ()=>{ document.getElementById('noteText').value=''; openModal('noteModal'); });
  document.getElementById('saveNoteBtn').addEventListener('click', ()=>{ const txt=document.getElementById('noteText').value.trim(); if (!txt){ showToast('Напишите заметку','error'); return; } addJournal('note', escapeHtml(txt)); closeModal('noteModal'); saveGameState(); renderJournal(); renderTableLog(); showToast('Заметка записана','success'); });
  document.getElementById('exportLogBtn').addEventListener('click', exportJournal);
  document.getElementById('btnCombat').addEventListener('click', startCombat);
  document.getElementById('btnNextTurn').addEventListener('click', nextTurn);
  document.getElementById('btnEndCombat').addEventListener('click', ()=>confirmAction('Завершить бой?','Инициатива будет сброшена.','Завершить',resetCombat));
  document.getElementById('rerollInitBtn').addEventListener('click', rerollInitiative);
  document.getElementById('quickAddBtn').addEventListener('click', ()=>openCharacterModal('create'));
  document.getElementById('rosterAddBtn').addEventListener('click', ()=>openCharacterModal('create'));
  document.getElementById('charPageAddBtn').addEventListener('click', ()=>openCharacterModal('create'));
  document.getElementById('rosterPresetsBtn').addEventListener('click', openPresetCatalog);
  document.getElementById('saveCharBtn').addEventListener('click', saveCharacter);
  document.getElementById('charForm').addEventListener('submit', e=>{ e.preventDefault(); saveCharacter(); });
  document.getElementById('calcHpBtn').addEventListener('click', ()=>{ const hp=calculateHpFromCon(parseInt(document.getElementById('charHitDie').value,10), parseInt(document.getElementById('charCon').value,10)||10, parseInt(document.getElementById('charLevel').value,10)||1); document.getElementById('charHp').value=hp; document.getElementById('charHpCur').value=hp; showToast('HP рассчитано: '+hp); });
  document.getElementById('charColor').addEventListener('input', e=>{ selectedColor=e.target.value; renderColorPicker(); });
  document.getElementById('saveStatusBtn').addEventListener('click', saveStatus);
  $$('.status-type-tab').forEach(tab=>tab.addEventListener('click', ()=>switchStatusTab(tab.dataset.tab, tab)));
  document.getElementById('saveQuickRollBtn').addEventListener('click', saveQuickRoll);
  document.getElementById('drawerClose').addEventListener('click', closeCharDetails);
  document.getElementById('drawerScrim').addEventListener('click', closeCharDetails);
  document.getElementById('drawerEdit').addEventListener('click', ()=>openCharacterEditor(drawerCharId));
  document.getElementById('drawerDelete').addEventListener('click', ()=>requestDeleteCharacter(drawerCharId));
  document.getElementById('confirmOkBtn').addEventListener('click', ()=>{ closeModal('confirmModal'); if (confirmCallback){ const cb=confirmCallback; confirmCallback=null; cb(); } });
  document.getElementById('undoBtn').addEventListener('click', performUndo);
  document.getElementById('soundToggle').addEventListener('click', toggleSound);
  document.getElementById('openSpellsBtn').addEventListener('click', ()=>{ renderSpellCatalog(document.getElementById('spellsModalBody')); openModal('spellsModal'); });
  document.getElementById('customStatusBtn').addEventListener('click', ()=>openModal('customStatusModal'));
  document.getElementById('saveCustomStatusBtn').addEventListener('click', saveCustomStatus);
  document.getElementById('customSpellBtn').addEventListener('click', ()=>openModal('customSpellModal'));
  document.getElementById('saveCustomSpellBtn').addEventListener('click', saveCustomSpell);
  document.getElementById('settingsBtn').addEventListener('click', openSettings);
  document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
  document.getElementById('exportStateBtn').addEventListener('click', exportSession);
  document.getElementById('importStateBtn').addEventListener('click', ()=>document.getElementById('importStateFile').click());
  document.getElementById('importStateFile').addEventListener('change', e=>{ if (e.target.files[0]) importSessionFile(e.target.files[0]); e.target.value=''; });
  document.getElementById('resetSessionBtn').addEventListener('click', ()=>confirmAction('Сбросить сессию?','Текущие данные будут заменены демо-сценой. Действие можно отменить.','Сбросить',()=>{ pushUndo('Сброс сессии'); state=seedState(); activeRoll=null; activeSpell=null; bulkSelection.clear(); saveGameStateNow(); renderAll(); fitMap(); showToast('Сессия сброшена','success'); }));
  $$('.modal-scrim').forEach(m=>m.addEventListener('click', e=>{ if (e.target===m) closeModal(m.id); }));
  setupDragReorder();
}
function setupDragReorder(){
  let dragId = null, dragKind = null;
  document.addEventListener('dragstart', e => {
    const init = e.target.closest('[data-init-id]');
    const card = e.target.closest('[data-char-id]');
    const row = e.target.closest('[data-row-id]');
    if (init){ dragId=Number(init.dataset.initId); dragKind='init'; init.classList.add('dragging'); }
    else if (card){ dragId=Number(card.dataset.charId); dragKind='char'; card.classList.add('dragging'); }
    else if (row){ dragId=Number(row.dataset.rowId); dragKind='char'; row.classList.add('dragging'); }
    else return;
    e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain', String(dragId));
  });
  document.addEventListener('dragend', ()=>{ $$('.dragging').forEach(x=>x.classList.remove('dragging')); dragId=null; dragKind=null; });
  document.addEventListener('dragover', e => {
    if (!dragId) return;
    const target = e.target.closest(dragKind==='init' ? '[data-init-id]' : '[data-char-id],[data-row-id]');
    if (target) e.preventDefault();
  });
  document.addEventListener('drop', e => {
    if (!dragId) return;
    if (dragKind==='init'){
      const target = e.target.closest('[data-init-id]'); if (!target) return;
      e.preventDefault(); reorderInitiative(dragId, Number(target.dataset.initId));
    } else {
      const target = e.target.closest('[data-char-id],[data-row-id]'); if (!target) return;
      e.preventDefault();
      const targetId = Number(target.dataset.charId || target.dataset.rowId);
      const from = state.characters.findIndex(c=>c.id===dragId), to = state.characters.findIndex(c=>c.id===targetId);
      if (from<0||to<0||from===to) return;
      const [moved] = state.characters.splice(from,1); state.characters.splice(to,0,moved);
      saveGameState(); renderAll();
    }
  });
}
function openSettings(){
  document.getElementById('settingSessionName').value = state.sessionName;
  document.getElementById('settingSound').checked = state.settings.sound;
  document.getElementById('settingHints').checked = state.settings.hints;
  document.getElementById('settingMotion').checked = state.settings.reduceMotion;
  openModal('settingsModal');
}
function saveSettings(){
  state.sessionName = document.getElementById('settingSessionName').value.trim() || 'Сессия';
  state.settings.sound = document.getElementById('settingSound').checked;
  state.settings.hints = document.getElementById('settingHints').checked;
  state.settings.reduceMotion = document.getElementById('settingMotion').checked;
  document.body.classList.toggle('reduce-motion', state.settings.reduceMotion);
  document.getElementById('sessionName').textContent = state.sessionName;
  const btn = document.getElementById('soundToggle');
  btn.innerHTML = icon(state.settings.sound?'volume-2':'volume-x',18);
  btn.setAttribute('aria-pressed', String(state.settings.sound));
  closeModal('settingsModal'); saveGameState(); renderAll(); showToast('Настройки сохранены','success');
}
