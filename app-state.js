/* Единое состояние приложения. Все модули работают с объектом state. */
'use strict';

const COLORS = ['#d6a85f','#5aa7e8','#a678e8','#e0604f','#4fc38a','#4fc3c3','#e8a33d','#d86bb0','#8fb069','#b08968','#7f8fa6','#c9a6ff'];
const WORLD = { w: 1200, h: 900, cell: 60 };
const STORAGE_KEY = 'grimuar.session.v1';

const STATUS_DEFS = {
  permanent: [
    { id:'blinded', name:'Ослеплён', icon:'👁️', color:'#5f6f7a' },
    { id:'charmed', name:'Очарован', icon:'💖', color:'#d86bb0' },
    { id:'deafened', name:'Оглох', icon:'🔇', color:'#6f8573' },
    { id:'frightened', name:'Испуган', icon:'😱', color:'#a678e8' },
    { id:'grappled', name:'Схвачен', icon:'🤝', color:'#b08968' },
    { id:'incapacitated', name:'Недееспособен', icon:'💫', color:'#7f8fa6' },
    { id:'invisible', name:'Невидим', icon:'👻', color:'#9db09e' },
    { id:'paralyzed', name:'Парализован', icon:'⚡', color:'#e8a33d' },
    { id:'petrified', name:'Окаменел', icon:'🗿', color:'#8a8f88' },
    { id:'poisoned', name:'Отравлен', icon:'☠️', color:'#4fc38a' },
    { id:'prone', name:'Сбит с ног', icon:'🤸', color:'#e0604f' },
    { id:'restrained', name:'Опутан', icon:'⛓️', color:'#c05a4f' },
    { id:'stunned', name:'Оглушён', icon:'💥', color:'#e0604f' },
    { id:'unconscious', name:'Без сознания', icon:'😴', color:'#4a5568' },
    { id:'exhaustion', name:'Истощение', icon:'🥵', color:'#a678e8' }
  ],
  timed: [
    { id:'rage', name:'Ярость', icon:'🔥', color:'#e0604f' },
    { id:'blessed', name:'Благословение', icon:'✨', color:'#e8a33d' },
    { id:'hasted', name:'Ускорен', icon:'⚡', color:'#5aa7e8' },
    { id:'slowed', name:'Замедлен', icon:'🐌', color:'#8a8f88' },
    { id:'concentrating', name:'Концентрация', icon:'🎯', color:'#4fc3c3' },
    { id:'burning', name:'Горит', icon:'🔥', color:'#e8a33d' },
    { id:'flying', name:'Полёт', icon:'🕊️', color:'#5aa7e8' },
    { id:'invisibility', name:'Невидимость', icon:'👻', color:'#9db09e' },
    { id:'bardic_insp', name:'Вдохновение', icon:'🎵', color:'#a678e8' },
    { id:'shield_of_faith', name:'Щит веры', icon:'🛡️', color:'#e8a33d' },
    { id:'hex', name:'Сглаз', icon:'🧿', color:'#a678e8' },
    { id:'hunter_mark', name:'Метка охотника', icon:'🏹', color:'#4fc38a' },
    { id:'regenerating', name:'Регенерация', icon:'💚', color:'#4fc38a' }
  ]
};

const CHARACTER_PRESETS = [
  { name:'Воин', type:'pc', cls:'Воин', level:1, ac:16, init:1, hpMax:12, hitDie:10, color:'#e0604f', portrait:'assets/thorin.webp', abilities:{str:16,dex:12,con:14,int:10,wis:12,cha:10}, description:'Крепкий боец ближнего боя.', quickRolls:[{name:'Атака',formula:'1d20+5'},{name:'Урон',formula:'1d8+3'}] },
  { name:'Волшебник', type:'pc', cls:'Волшебник', level:1, ac:12, init:2, hpMax:7, hitDie:6, color:'#a678e8', portrait:'assets/liara.webp', abilities:{str:8,dex:14,con:12,int:15,wis:10,cha:13}, spellAbility:'int', spellSaveDC:13, cantripBonus:5, description:'Владеет тайной магией.', quickRolls:[{name:'Огненный снаряд',formula:'1d20+5'},{name:'Урон',formula:'2d10'}] },
  { name:'Жрец', type:'pc', cls:'Жрец', level:1, ac:14, init:0, hpMax:9, hitDie:8, color:'#e8a33d', abilities:{str:14,dex:10,con:12,int:10,wis:15,cha:13}, spellAbility:'wis', spellSaveDC:13, cantripBonus:5, description:'Поддержка и лечение.', quickRolls:[{name:'Лечение',formula:'1d8+3'}] },
  { name:'Плут', type:'pc', cls:'Плут', level:1, ac:14, init:3, hpMax:9, hitDie:8, color:'#4fc38a', abilities:{str:10,dex:16,con:12,int:12,wis:11,cha:14}, description:'Скрытный и ловкий.', quickRolls:[{name:'Скрытная атака',formula:'1d20+5'},{name:'Урон',formula:'1d6+1d6+3'}] },
  { name:'Гоблин', type:'npc', cls:'Гоблин', level:1, ac:15, init:2, hpMax:7, hitDie:6, color:'#8fb069', portrait:'assets/goblin-a.webp', abilities:{str:8,dex:14,con:10,int:10,wis:8,cha:8}, description:'Быстрый и злобный.', quickRolls:[{name:'Скимитар',formula:'1d20+4'},{name:'Урон',formula:'1d6+2'}] },
  { name:'Гоблин-вожак', type:'npc', cls:'Гоблин', level:3, ac:17, init:2, hpMax:21, hitDie:6, color:'#4fc38a', portrait:'assets/goblin-boss.webp', abilities:{str:10,dex:14,con:10,int:10,wis:8,cha:10}, description:'Командует стаей.', quickRolls:[{name:'Атака',formula:'1d20+4'},{name:'Урон',formula:'1d6+2'}] },
  { name:'Орк', type:'npc', cls:'Орк', level:1, ac:13, init:1, hpMax:15, hitDie:12, color:'#b08968', abilities:{str:16,dex:12,con:16,int:7,wis:11,cha:10}, description:'Свирепый воин.', quickRolls:[{name:'Секира',formula:'1d20+5'},{name:'Урон',formula:'1d12+3'}] },
  { name:'Скелет', type:'npc', cls:'Нежить', level:1, ac:13, init:2, hpMax:13, hitDie:8, color:'#9db09e', abilities:{str:10,dex:14,con:15,int:6,wis:8,cha:5}, description:'Кости гремят в тишине.', quickRolls:[{name:'Короткий меч',formula:'1d20+4'},{name:'Урон',formula:'1d6+2'}] }
];

function defaultSettings(){ return { sound:true, hints:true, reduceMotion:false }; }
function defaultMapState(){ return { grid:true, snap:true, fog:false, light:88, zoom:1, panX:0, panY:0, tokenSize:64 }; }

function makeCharacter(partial){
  const id = partial.id || state.nextId++;
  const hpMax = Math.max(1, partial.hpMax || 10);
  return {
    id, type: partial.type || 'pc', name: partial.name || 'Безымянный', cls: partial.cls || '—', level: partial.level || 1,
    hpMax, hpCur: Math.min(hpMax, Math.max(0, partial.hpCur ?? hpMax)), tempHp: Math.max(0, partial.tempHp || 0),
    ac: partial.ac ?? 10, init: partial.init ?? 0, color: partial.color || COLORS[0], portrait: partial.portrait || null,
    abilities: Object.assign({str:10,dex:10,con:10,int:10,wis:10,cha:10}, partial.abilities || {}),
    hitDie: partial.hitDie || 8, description: partial.description || '', spellAbility: partial.spellAbility || '', spellSaveDC: partial.spellSaveDC || 0, cantripBonus: partial.cantripBonus || 0,
    statuses: partial.statuses || [], quickRolls: partial.quickRolls || [], initiativeScore: partial.initiativeScore ?? null,
    x: partial.x ?? 300, y: partial.y ?? 450
  };
}

function seedState(){
  const s = {
    version: 1, sessionName: 'Шёпот Изумрудного леса', nextId: 1, statusUid: 1, quickRollUid: 1, rollUid: 1, journalUid: 1,
    characters: [], combat: { active:false, order:[], turnIndex:-1, round:1 },
    diceHistory: [], savedRolls: [], journal: [], customStatuses: [], customSpells: [], savedViews: [],
    settings: defaultSettings(), map: defaultMapState(),
    ui: { rosterFilter:'all', rosterSort:'manual', rosterSearch:'', charFilter:'all', charStatus:'all', charSort:'manual', charSearch:'', journalFilter:'all', journalSearch:'' }
  };
  const old = state; state = s;
  const aeron = makeCharacter({ type:'pc', name:'Аэрон', cls:'Паладин', level:5, hpMax:44, hpCur:38, ac:18, init:0, color:'#d6a85f', portrait:'assets/aeron.webp', abilities:{str:18,dex:10,con:14,int:10,wis:12,cha:16}, spellAbility:'cha', spellSaveDC:14, cantripBonus:6, x:330, y:560, description:'Клятва Древних. Ищет пропавшего брата в Изумрудном лесу.', quickRolls:[{id:1,name:'Атака',formula:'1d20+7'},{id:2,name:'Урон',formula:'2d6+4'}] });
  const liara = makeCharacter({ type:'pc', name:'Лиара', cls:'Волшебница', level:5, hpMax:28, hpCur:22, ac:12, init:2, color:'#a678e8', portrait:'assets/liara.webp', abilities:{str:8,dex:14,con:12,int:18,wis:12,cha:11}, spellAbility:'int', spellSaveDC:15, cantripBonus:7, x:470, y:640, description:'Школа Воплощения. Концентрируется на «Пляшущих огоньках».', quickRolls:[{id:3,name:'Огненный снаряд',formula:'1d20+7'},{id:4,name:'Урон',formula:'2d10'}] });
  const thorin = makeCharacter({ type:'pc', name:'Торин', cls:'Воин', level:5, hpMax:52, hpCur:45, ac:16, init:1, color:'#e0604f', portrait:'assets/thorin.webp', abilities:{str:18,dex:12,con:16,int:10,wis:13,cha:9}, x:250, y:430, description:'Щитоносец из клана Каменного Молота.', quickRolls:[{id:5,name:'Атака',formula:'1d20+7'},{id:6,name:'Урон',formula:'2d6+4'}] });
  const boss = makeCharacter({ type:'npc', name:'Гоблин-вожак', cls:'Гоблин', level:3, hpMax:21, hpCur:18, ac:17, init:2, color:'#4fc38a', portrait:'assets/goblin-boss.webp', x:760, y:330, description:'Хитрый вожак стаи. Приказывает отступать при потере половины HP.', quickRolls:[{id:7,name:'Атака',formula:'1d20+4'},{id:8,name:'Урон',formula:'1d6+2'}] });
  const ga = makeCharacter({ type:'npc', name:'Гоблин A', cls:'Гоблин', level:1, hpMax:7, hpCur:7, ac:13, init:2, color:'#e8a33d', portrait:'assets/goblin-a.webp', x:880, y:430, quickRolls:[{id:9,name:'Атака',formula:'1d20+4'},{id:10,name:'Урон',formula:'1d6+2'}] });
  const gb = makeCharacter({ type:'npc', name:'Гоблин B', cls:'Гоблин', level:1, hpMax:7, hpCur:3, ac:13, init:2, color:'#e8a33d', portrait:'assets/goblin-b.webp', x:680, y:230, quickRolls:[{id:11,name:'Атака',formula:'1d20+4'},{id:12,name:'Урон',formula:'1d6+2'}] });
  s.characters = [aeron, liara, thorin, boss, ga, gb];
  s.quickRollUid = 20;
  liara.statuses.push({ uid:s.statusUid++, id:'concentrating', name:'Концентрация', icon:'🎯', color:'#4fc3c3', type:'timed', duration:8 });
  gb.statuses.push({ uid:s.statusUid++, id:'prone', name:'Сбит с ног', icon:'🤸', color:'#e0604f', type:'permanent' });
  aeron.tempHp = 4;
  s.combat = { active:true, order:[aeron.id, boss.id, liara.id, ga.id, thorin.id, gb.id], turnIndex:0, round:2 };
  aeron.initiativeScore=18; boss.initiativeScore=16; liara.initiativeScore=14; ga.initiativeScore=11; thorin.initiativeScore=9; gb.initiativeScore=7;
  s.savedRolls = [{id:1,formula:'1d20+5'},{id:2,formula:'2d6+3'},{id:3,formula:'8d6'}]; s.rollUid=4;
  const now = Date.now();
  s.journal = [
    { id:s.journalUid++, ts:now-240000, type:'combat', text:'Бой начался. Раунд 1.' },
    { id:s.journalUid++, ts:now-220000, type:'roll', text:'Аэрон: <strong>1d20+7</strong> → 21 (атака)' },
    { id:s.journalUid++, ts:now-205000, type:'damage', text:'Гоблин-вожак получает <strong>9</strong> урона.' },
    { id:s.journalUid++, ts:now-180000, type:'status', text:'Лиара накладывает <strong>Концентрация</strong> на себя.' },
    { id:s.journalUid++, ts:now-150000, type:'roll', text:'Лиара: <strong>2d10</strong> → 13' },
    { id:s.journalUid++, ts:now-130000, type:'damage', text:'Гоблин B получает <strong>4</strong> урона и падает.' },
    { id:s.journalUid++, ts:now-90000, type:'heal', text:'Торин восстанавливает <strong>7</strong> HP.' },
    { id:s.journalUid++, ts:now-45000, type:'combat', text:'Раунд 2. Ход Аэрона.' }
  ];
  s.diceHistory = [{id:1,ts:now-150000,expr:'2d10',total:13,dice:[{value:6,sides:10},{value:7,sides:10}],modifier:0},{id:2,ts:now-220000,expr:'1d20+7',total:21,dice:[{value:14,sides:20}],modifier:7}];
  state = old;
  return s;
}

let state = null;
let activeRoll = null;
let activeSpell = null;
let selectedColor = COLORS[0];
let selectedStatusDef = null;
let currentStatusTab = 'permanent';
let popupTargetId = null;
let lastTargetId = null;
let undoSnapshot = null;
let undoLabel = '';
let undoTimer = null;
let drawerCharId = null;
let bulkSelection = new Set();
let confirmCallback = null;
let bulkStatusMode = false;

state = seedState();

function clone(o){ return typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)); }
function getChar(id){ return state.characters.find(c => c.id === Number(id)); }
function abilityMod(score){ return Math.floor((score - 10) / 2); }
function formatMod(m){ return m >= 0 ? '+' + m : String(m); }
function escapeHtml(s){ return String(s ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
function escapeAttr(s){ return escapeHtml(s); }
function clamp(n, a, b){ return Math.min(b, Math.max(a, n)); }
function nowTime(){ return Date.now(); }
function fmtTime(ts){ return new Date(ts).toLocaleTimeString('ru-RU', { hour:'2-digit', minute:'2-digit' }); }
function hpPercent(c){ return c.hpMax > 0 ? clamp(c.hpCur / c.hpMax * 100, 0, 100) : 0; }
function isDown(c){ return c.hpCur <= 0; }
function portraitFor(c){ return c.portrait || null; }
function avatarStyle(c){ return c.portrait ? `background-image:url('${c.portrait}')` : `background:${c.color};display:grid;place-items:center;color:#10170f;font-weight:900`; }
function initials(name){ return String(name || '?').trim().slice(0,2).toUpperCase(); }
function nextStatusUid(){ return state.statusUid++; }
function nextQuickRollUid(){ return state.quickRollUid++; }
function nextRollUid(){ return state.rollUid++; }
function nextJournalUid(){ return state.journalUid++; }

function addJournal(type, text, meta){
  const entry = { id: nextJournalUid(), ts: nowTime(), type, text, meta: meta || null };
  state.journal.unshift(entry);
  if (state.journal.length > 500) state.journal.length = 500;
  return entry;
}
function pushUndo(label){
  undoSnapshot = clone(state);
  undoLabel = label;
  clearTimeout(undoTimer);
  const bar = document.getElementById('undoBar');
  document.getElementById('undoText').textContent = label;
  bar.hidden = false;
  undoTimer = setTimeout(() => { bar.hidden = true; undoSnapshot = null; }, 12000);
}
function performUndo(){
  if (!undoSnapshot) return;
  state = undoSnapshot; undoSnapshot = null;
  clearTimeout(undoTimer);
  document.getElementById('undoBar').hidden = true;
  activeRoll = null; activeSpell = null; bulkSelection.clear();
  saveGameState(); renderAll(); showToast('Действие отменено', 'success');
}
function mutate(label, fn, opts={}){
  if (opts.undo) pushUndo(label);
  fn();
  saveGameState();
  renderAll();
}
