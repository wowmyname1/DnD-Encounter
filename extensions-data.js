/* Каталоги заклинаний и особых статусов. */
'use strict';

const SPELL_CATALOG = [
  { id:'fireball', name:'Огненный шар', level:3, school:'Воплощение', icon:'🔥', description:'Взрыв огня в радиусе 20 футов. 8d6 урона огнём, спасбросок ЛОВкости halves.', mode:'aoe', applyType:'damage', formula:'8d6', save:{ ability:'dex', half:true } },
  { id:'magic_missile', name:'Волшебная стрела', level:1, school:'Воплощение', icon:'✨', description:'Три дротика силы. Каждый автоматически попадает и наносит 1d4+1 урона силовым полем.', mode:'spread', applyType:'damage', formula:'3d4+3' },
  { id:'hold_person', name:'Удержание личности', level:2, school:'Очарование', icon:'⛓️', description:'Цель должна преуспеть в спасброске Мудрости, иначе станет парализованной на 10 раундов.', mode:'single', applyType:'status', formula:null, statusId:'paralyzed', duration:10, save:{ ability:'wis' } },
  { id:'cure_wounds', name:'Лечение ран', level:1, school:'Воплощение', icon:'💚', description:'Существо восстанавливает 1d8+3 HP.', mode:'single', applyType:'heal', formula:'1d8+3' },
  { id:'lightning_bolt', name:'Молния', level:3, school:'Воплощение', icon:'⚡', description:'Линия молнии 100×5 футов. 8d6 урона электричеством, спасбросок ЛОВкости halves.', mode:'aoe', applyType:'damage', formula:'8d6', save:{ ability:'dex', half:true } },
  { id:'shield_spell', name:'Щит', level:1, school:'Ограждение', icon:'🛡️', description:'Невидимый барьер: +5 к КД до начала следующего хода.', mode:'single', applyType:'status', formula:null, statusId:'shield_of_faith', duration:1, selfOnly:true },
  { id:'bless', name:'Благословение', level:1, school:'Очарование', icon:'🙏', description:'До трёх существ получают +1d4 к атакам и спасброскам на 10 раундов.', mode:'aoe', applyType:'status', formula:null, statusId:'blessed', duration:10 },
  { id:'false_life', name:'Ложная жизнь', level:1, school:'Некромантия', icon:'🛡️', description:'Вы получаете 1d4+4 временных HP.', mode:'single', applyType:'temp', formula:'1d4+4', selfOnly:true }
];

const STATUS_CATALOG = [
  { id:'burning_custom', name:'Горит', icon:'🔥', color:'#e8a33d', description:'Начало хода: 1d6 урона огнём. Длится 3 раунда.', automation:{ trigger:'turnStart', action:'damage', formula:'1d6' }, duration:3 },
  { id:'regen_custom', name:'Регенерация', icon:'💚', color:'#4fc38a', description:'Начало хода: восстановление 5 HP. Длится 5 раундов.', automation:{ trigger:'turnStart', action:'heal', formula:'5' }, duration:5 },
  { id:'low_hp_panic', name:'Паника', icon:'😱', color:'#a678e8', description:'Если HP ниже 25%, накладывает «Испуган» на 3 раунда.', automation:{ trigger:'turnStart', action:'applyStatus', statusId:'frightened', formula:null, condition:{ check:'hpPercent', op:'<=', value:25 } }, duration:4 }
];
