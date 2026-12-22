/* Кубики: разбор формул, бросок, активный бросок и режимы применения. */
'use strict';

const DICE_EXAMPLES = ['1d20+5','2d6+3','4d6kh3','2d20kl1+2','1d8+1d6','8d6'];

function validateExpression(expr){
  if (!expr || !expr.trim()) return { valid:false, error:null };
  const clean = expr.trim().toLowerCase().replace(/\s+/g,'');
  if (!/^[0-9dkhl+\-]+$/.test(clean)) return { valid:false, error:'Недопустимые символы' };
  if (!/^[+\-]?(\d|d)/.test(clean)) return { valid:false, error:'Начните с числа или кости' };
  if (/[+\-]$/.test(clean)) return { valid:false, error:'Формула не может заканчиваться знаком' };
  const terms = clean.match(/[+\-]?[^+\-]+/g) || [];
  let diceCount = 0;
  for (const raw of terms){
    const body = raw.replace(/^[+\-]/,'');
    if (!body) return { valid:false, error:'Пустой член формулы' };
    if (/^\d+$/.test(body)) continue;
    const m = body.match(/^(\d*)d(\d+)(kh|kl)?(\d*)$/);
    if (!m) return { valid:false, error:'Неверный формат: «' + body + '»' };
    const num = m[1] ? parseInt(m[1],10) : 1;
    const sides = parseInt(m[2],10);
    const keep = m[4] ? parseInt(m[4],10) : num;
    if (num < 1 || num > 100) return { valid:false, error:'Количество костей: 1–100' };
    if (sides < 2 || sides > 1000) return { valid:false, error:'Грани: 2–1000' };
    if (m[3] && (keep < 1 || keep > num)) return { valid:false, error:'Нельзя оставить ' + keep + ' из ' + num };
    diceCount += num;
    if (diceCount > 200) return { valid:false, error:'Слишком много костей (макс. 200)' };
  }
  return { valid:true, error:null };
}

function randomDie(sides){
  if (window.crypto && crypto.getRandomValues){
    const max = Math.floor(0xFFFFFFFF / sides) * sides;
    const buf = new Uint32Array(1);
    let x; do { crypto.getRandomValues(buf); x = buf[0]; } while (x >= max);
    return (x % sides) + 1;
  }
  return Math.floor(Math.random() * sides) + 1;
}

function parseDiceExpression(expr){
  const clean = expr.trim().toLowerCase().replace(/\s+/g,'');
  const terms = clean.match(/[+\-]?[^+\-]+/g) || [];
  const allDice = []; const results = [];
  let total = 0, modifier = 0;
  terms.forEach(term => {
    const sign = term[0] === '-' ? '-' : '+';
    const body = term.replace(/^[+\-]/,'');
    const m = body.match(/^(\d*)d(\d+)(kh|kl)?(\d*)$/);
    if (m){
      const num = m[1] ? parseInt(m[1],10) : 1;
      const sides = parseInt(m[2],10);
      const keepType = m[3] || null;
      const keepCount = m[4] ? parseInt(m[4],10) : num;
      const rolls = [];
      for (let i=0;i<num;i++) rolls.push({ value: randomDie(sides), sides });
      let keptIdx = rolls.map((_,i)=>i);
      if (keepType){
        const indexed = rolls.map((r,i)=>({ ...r, i }));
        indexed.sort((a,b)=> keepType==='kh' ? b.value-a.value : a.value-b.value);
        keptIdx = indexed.slice(0, keepCount).map(x=>x.i);
      }
      const keptSet = new Set(keptIdx);
      let sum = 0;
      rolls.forEach((r,i)=>{
        const kept = keptSet.has(i);
        if (kept) sum += r.value;
        allDice.push({ id: allDice.length, value:r.value, sides:r.sides, sign, selected:kept, spent:false, dropped: keepType ? !kept : false });
      });
      total += sign==='+' ? sum : -sum;
      results.push({ type:'dice', sides, num, keepType, keepCount, sum, sign });
    } else {
      const n = parseInt(body,10);
      if (!isNaN(n)){ modifier += sign==='+' ? n : -n; total += sign==='+' ? n : -n; results.push({ type:'modifier', value:n, sign }); }
    }
  });
  return { total, results, expression: clean, allDice, modifier };
}

function getSelectedSum(){
  if (!activeRoll) return 0;
  const sel = activeRoll.dice.filter(d => d.selected && !d.spent);
  if (!activeRoll.dice.length) return activeRoll.modifierUsed ? 0 : activeRoll.modifier;
  if (!sel.length) return 0;
  let sum = 0; sel.forEach(d => sum += d.sign==='+' ? d.value : -d.value);
  if (!activeRoll.modifierUsed) sum += activeRoll.modifier;
  return sum;
}
function unspentDice(){ return activeRoll ? activeRoll.dice.filter(d=>!d.spent) : []; }

function setActiveRoll(parseResult, opts={}){
  activeRoll = {
    expression: parseResult.expression, dice: parseResult.allDice, modifier: parseResult.modifier, modifierUsed:false,
    mode: opts.mode || 'single', applyType: opts.applyType || 'damage', aoeTargets:new Set(), animating:true,
    total: parseResult.total, spell: opts.spell || null, source: opts.source || null
  };
  activeSpell = null;
  const entry = { id: nextRollUid(), ts: nowTime(), expr: parseResult.expression, total: parseResult.total, dice: parseResult.allDice.map(d=>({value:d.value,sides:d.sides})), modifier: parseResult.modifier };
  state.diceHistory.unshift(entry); if (state.diceHistory.length > 20) state.diceHistory.length = 20;
  addJournal('roll', (opts.source ? escapeHtml(opts.source) + ': ' : '') + '<strong>' + escapeHtml(parseResult.expression) + '</strong> → ' + parseResult.total);
  playSound('roll');
  updateActiveRollUI(); renderAll();
  const totalEl = document.getElementById('diceResult'); totalEl.classList.add('rolling');
  setTimeout(()=>{ totalEl.classList.remove('rolling'); if (activeRoll){ activeRoll.animating=false; updateActiveRollUI(); } }, 520);
  saveGameState();
}
function clearActiveRoll(){ activeRoll = null; activeSpell = null; popupTargetId = null; updateActiveRollUI(); renderAll(); }
function clearSelection(){ if (!activeRoll) return; activeRoll.dice.forEach(d=>d.selected=false); updateActiveRollUI(); renderAll(); }
function consumeSelectedDice(){
  if (!activeRoll) return;
  activeRoll.dice.forEach(d => { if (d.selected && !d.spent) d.spent = true; });
  activeRoll.modifierUsed = true;
  if (!unspentDice().length) { clearActiveRoll(); return; }
  activeRoll.dice.forEach(d => { if (!d.spent) d.selected = true; });
  updateActiveRollUI(); renderAll();
}
function toggleDie(dieId){
  if (!activeRoll || activeRoll.animating) return;
  const die = activeRoll.dice.find(d=>d.id===dieId); if (!die || die.spent) return;
  die.selected = !die.selected; updateActiveRollUI(); renderAll();
}
function setRollMode(mode){ if (!activeRoll) return; activeRoll.mode = mode; activeRoll.aoeTargets.clear(); updateActiveRollUI(); renderAll(); }
function setApplyType(type){ if (!activeRoll) return; activeRoll.applyType = type; updateActiveRollUI(); renderAll(); }

function rollExpression(){
  const input = document.getElementById('diceExpression');
  const expr = input.value.trim(); if (!expr) return;
  const v = validateExpression(expr);
  if (!v.valid){ showToast(v.error || 'Введите формулу', 'error'); return; }
  setActiveRoll(parseDiceExpression(expr));
}
function rollDice(sides, btn){
  if (btn){ btn.classList.add('rolling'); setTimeout(()=>btn.classList.remove('rolling'), 420); }
  setActiveRoll(parseDiceExpression('1d' + sides));
}
function rollQuickFormula(formula, source){
  const v = validateExpression(formula);
  if (!v.valid){ showToast('Неверная формула: ' + (v.error||''), 'error'); return; }
  setActiveRoll(parseDiceExpression(formula), { source });
}
function saveCurrentExpression(){
  const expr = document.getElementById('diceExpression').value.trim();
  const v = validateExpression(expr);
  if (!v.valid){ showToast(v.error || 'Введите формулу', 'error'); return; }
  if (state.savedRolls.some(r=>r.formula===expr)){ showToast('Уже сохранено'); return; }
  state.savedRolls.push({ id: nextRollUid(), formula: expr });
  saveGameState(); renderSavedRolls(); showToast('Формула сохранена: ' + expr, 'success');
}
function deleteSavedRoll(id){ state.savedRolls = state.savedRolls.filter(r=>r.id!==id); saveGameState(); renderSavedRolls(); }

function renderDiceHistory(){
  const el = document.getElementById('diceHistory');
  el.innerHTML = state.diceHistory.slice(0,10).map(h => '<span class="dice-history-item" title="' + escapeAttr(h.expr) + '">' + h.total + '</span>').join('') || '<span class="log-empty">Пока пусто</span>';
}
function renderSavedRolls(){
  const el = document.getElementById('savedRolls');
  el.innerHTML = state.savedRolls.map(r => '<span class="saved-roll-chip" data-roll="' + escapeAttr(r.formula) + '">' + escapeHtml(r.formula) + '<span class="src-del" data-del-roll="' + r.id + '" title="Удалить">✕</span></span>').join('') || '<span class="log-empty">Нет сохранённых формул</span>';
}
function updateActiveRollUI(){
  const resultEl = document.getElementById('diceResult');
  const modeBar = document.getElementById('rollModeBar');
  const tray = document.getElementById('diceTray');
  const aoeBtn = document.getElementById('aoeApplyBtn');
  if (!activeRoll){
    resultEl.textContent = '—'; resultEl.className = 'active-roll-total';
    document.getElementById('diceResultLabel').textContent = 'Бросьте кубик';
    modeBar.classList.remove('show'); tray.innerHTML = ''; aoeBtn.hidden = true; return;
  }
  const sum = getSelectedSum();
  resultEl.textContent = sum; resultEl.className = 'active-roll-total has-dice';
  const d20 = activeRoll.dice.filter(d=>d.sides===20 && !d.dropped);
  if (d20.length === 1 && activeRoll.dice.length === 1){ if (d20[0].value===20) resultEl.classList.add('nat20'); if (d20[0].value===1) resultEl.classList.add('nat1'); }
  document.getElementById('diceResultLabel').textContent = activeRoll.expression + (activeRoll.spell ? ' · ' + activeRoll.spell.name : '');
  tray.innerHTML = activeRoll.dice.map((d,i)=>{
    let cls = 'dice-tray-die'; if (d.selected && !d.spent) cls+=' selected'; if (d.spent) cls+=' spent'; if (d.dropped) cls+=' dropped';
    const delay = activeRoll.animating ? (i*.06)+'s' : '0s';
    return '<button class="'+cls+'" style="animation-delay:'+delay+'" data-die="'+d.id+'" title="d'+d.sides+': '+d.value+(d.sign==='-'?' (вычитается)':'')+(d.dropped?' (отброшен)':'')+'">'+d.value+'</button>';
  }).join('');
  modeBar.classList.add('show');
  $$('.mode-btn[data-mode]').forEach(b=>b.classList.toggle('active', b.dataset.mode===activeRoll.mode));
  $$('.mode-btn[data-apply]').forEach(b=>b.classList.toggle('active', b.dataset.apply===activeRoll.applyType));
  const hints = { single:'Выберите кубики, затем нажмите на цель.', aoe:'Отметьте несколько целей и примените эффект.', spread:'Каждый выбранный кубик летит в отдельную цель.' };
  document.getElementById('modeHint').textContent = hints[activeRoll.mode];
  if (activeRoll.mode==='aoe' && activeRoll.aoeTargets.size>0){
    aoeBtn.hidden = false;
    const labels = { damage:'урона', heal:'лечения', temp:'временных HP' };
    aoeBtn.textContent = 'Применить ' + sum + ' ' + labels[activeRoll.applyType] + ' к ' + activeRoll.aoeTargets.size + ' целям';
  } else aoeBtn.hidden = true;
}
function setupDiceInput(){
  const input = document.getElementById('diceExpression');
  const errorEl = document.getElementById('diceError');
  const examplesEl = document.getElementById('diceExamples');
  const rollBtn = document.getElementById('diceRollBtn');
  examplesEl.innerHTML = DICE_EXAMPLES.map(ex=>'<span class="example-chip" data-expr="'+ex+'">'+ex+'</span>').join('');
  const check = () => {
    const val = input.value;
    if (!val.trim()){ input.classList.remove('valid','invalid'); errorEl.textContent=''; rollBtn.disabled=false; return; }
    const v = validateExpression(val);
    input.classList.toggle('valid', v.valid); input.classList.toggle('invalid', !v.valid);
    errorEl.textContent = v.error || ''; rollBtn.disabled = !v.valid;
  };
  input.addEventListener('input', check);
  input.addEventListener('focus', ()=>examplesEl.classList.add('show'));
  input.addEventListener('blur', ()=>setTimeout(()=>examplesEl.classList.remove('show'), 180));
  input.addEventListener('keydown', e=>{ if (e.key==='Enter'){ e.preventDefault(); rollExpression(); } });
  examplesEl.addEventListener('click', e=>{ const chip=e.target.closest('.example-chip'); if (!chip) return; input.value=chip.dataset.expr; check(); input.focus(); });
  rollBtn.addEventListener('click', rollExpression);
  document.getElementById('quickDice').addEventListener('click', e=>{ const b=e.target.closest('button[data-sides]'); if (b) rollDice(Number(b.dataset.sides), b); });
  document.getElementById('saveExprBtn').addEventListener('click', saveCurrentExpression);
  document.getElementById('clearRollBtn').addEventListener('click', clearActiveRoll);
  document.getElementById('aoeApplyBtn').addEventListener('click', applyAoE);
  document.getElementById('diceTray').addEventListener('click', e=>{ const b=e.target.closest('[data-die]'); if (b) toggleDie(Number(b.dataset.die)); });
  document.getElementById('savedRolls').addEventListener('click', e=>{
    const del = e.target.closest('[data-del-roll]'); if (del){ e.stopPropagation(); deleteSavedRoll(Number(del.dataset.delRoll)); return; }
    const chip = e.target.closest('[data-roll]'); if (chip) rollQuickFormula(chip.dataset.roll);
  });
  $$('.mode-btn[data-mode]').forEach(b=>b.addEventListener('click', ()=>setRollMode(b.dataset.mode)));
  $$('.mode-btn[data-apply]').forEach(b=>b.addEventListener('click', ()=>setApplyType(b.dataset.apply)));
  const helpBtn = document.getElementById('diceHelpBtn'); const help = document.getElementById('diceHelpPopover');
  helpBtn.addEventListener('click', e=>{ e.stopPropagation(); help.classList.toggle('show'); });
  help.addEventListener('click', e=>{ const item=e.target.closest('.help-item'); if (!item) return; input.value=item.dataset.expr; check(); help.classList.remove('show'); input.focus(); });
  document.addEventListener('click', e=>{ if (!help.contains(e.target) && e.target!==helpBtn && !helpBtn.contains(e.target)) help.classList.remove('show'); });
  check();
}
