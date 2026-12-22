/* Точка входа. */
'use strict';

function boot(){
  hydrateIcons();
  loadGameState();
  document.body.classList.toggle('reduce-motion', !!state.settings.reduceMotion);
  document.getElementById('sessionName').textContent = state.sessionName;
  const soundBtn = document.getElementById('soundToggle');
  soundBtn.innerHTML = icon(state.settings.sound ? 'volume-2' : 'volume-x', 18);
  soundBtn.setAttribute('aria-pressed', String(state.settings.sound));
  soundBtn.classList.toggle('active', state.settings.sound);
  document.getElementById('rosterSearch').value = state.ui.rosterSearch || '';
  document.getElementById('charSearch').value = state.ui.charSearch || '';
  document.getElementById('journalSearch').value = state.ui.journalSearch || '';
  setupDiceInput();
  setupMap();
  setupGlobalListeners();
  renderAll();
  navigate('table');
  const img = document.getElementById('mapImage');
  if (img.complete) fitMap(); else img.addEventListener('load', fitMap);
  requestAnimationFrame(fitMap);
  window.addEventListener('beforeunload', saveGameStateNow);
  window.App = { get state(){ return state; }, get activeRoll(){ return activeRoll; }, navigate, rollExpression, startCombat, nextTurn, applyDamage, applyHeal, parseDiceExpression, validateExpression };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
