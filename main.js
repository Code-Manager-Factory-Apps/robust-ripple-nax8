(function(){'use strict';window.EP=window.EP||{};
const $=s=>document.querySelector(s),canvas=$('#scene'),ctx=canvas.getContext('2d');
const saveKey='ember-powder-v1';
const saveVersion=7;
const VW=480,VH=640;
const battles=[
  {hp:2050,playerHp:2200,enemyIncome:11,interval:9.5,shotDmg:32,waveRepeat:22.0,regCap:3,waveCap:5,name:'Veyr Spire'},
  {hp:2550,playerHp:2450,enemyIncome:15,interval:7.8,shotDmg:40,waveRepeat:20.5,regCap:3,waveCap:6,name:'Mireglass Bastion'},
  {hp:3000,playerHp:2750,enemyIncome:18,interval:6.8,shotDmg:46,waveRepeat:19.0,regCap:4,waveCap:6,name:'Cinderwake Keep'},
  {hp:3550,playerHp:3050,enemyIncome:22,interval:5.8,shotDmg:52,waveRepeat:17.5,regCap:4,waveCap:7,name:'The Hollow Crown'}
];
function playerMaxFor(battle,defTier){return battles[battle-1].playerHp+defTier*320}
const svgs={
  pike:'<svg viewBox="0 0 24 24" fill="none" stroke="#e8c882" stroke-width="2" stroke-linecap="round"><path d="M4 20L19 5M14 5h5v5M7 13l4 4"/></svg>',
  bow:'<svg viewBox="0 0 24 24" fill="none" stroke="#9ad4c4" stroke-width="2" stroke-linecap="round"><path d="M6 4c7 3 10 9 8 16M6 4l8 16M3 12h16M15 9l4 3-4 3"/></svg>',
  guard:'<svg viewBox="0 0 24 24" fill="none" stroke="#d9be82" stroke-width="2" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" fill="#5e656c" fill-opacity=".45"/><path d="M12 7v10M8 11h8"/></svg>',
  wyrm:'<svg viewBox="0 0 24 24" fill="none" stroke="#7dd4e4" stroke-width="2" stroke-linejoin="round"><path d="M4 16l4-7 4 3 4-7 4 5-2 8-6 2-5-2z" fill="#2e5968" fill-opacity=".5"/><circle cx="15" cy="11" r="1.2" fill="#ffe18c"/></svg>',
  income:'<svg viewBox="0 0 24 24" fill="none" stroke="#f3c469" stroke-width="2"><circle cx="12" cy="12" r="8" fill="#8b6226" fill-opacity=".45"/><path d="M12 7v10M9.5 9.5h4a1.5 1.5 0 010 3h-3a1.5 1.5 0 000 3H14.5"/></svg>',
  walls:'<svg viewBox="0 0 24 24" fill="none" stroke="#d4b88d" stroke-width="2" stroke-linejoin="round"><path d="M4 20V8h3v3h3V8h4v3h3V8h3v12z" fill="#6d4f3d" fill-opacity=".55"/><path d="M10 20v-5a2 2 0 014 0v5"/></svg>',
  powder:'<svg viewBox="0 0 24 24" fill="none" stroke="#ff9d5c" stroke-width="2" stroke-linecap="round"><path d="M12 3l2 4 4-1-2 4 4 2-4 2 2 4-4-1-2 4-2-4-4 1 2-4-4-2 4-2-2-4 4 1z" fill="#d95b38" fill-opacity=".45"/></svg>',
  soundOn:'<svg viewBox="0 0 24 24" fill="none" stroke="#9ad4c4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z" fill="#4f7c78" fill-opacity=".45"/><path d="M15.5 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12"/></svg>',
  soundOff:'<svg viewBox="0 0 24 24" fill="none" stroke="#b98a7c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z" fill="#4e373a" fill-opacity=".45"/><path d="M16 9l5 6M21 9l-5 6"/></svg>'
};
const unitDefs={
  pike:{name:'Ash Pike',cost:24,hp:72,atk:12,range:20,speed:14,rate:1.05,desc:'Frontline · steady melee'},
  bow:{name:'Glimmerbow',cost:38,hp:48,atk:10,range:105,speed:11,rate:1.45,desc:'Ranged · attacks at distance'},
  guard:{name:'Basalt Guard',cost:56,hp:155,atk:18,range:23,speed:8,rate:1.3,desc:'Heavy · absorbs blows'},
  wyrm:{name:'Spark Wyrm',cost:88,hp:95,atk:25,range:88,speed:12,rate:1.7,desc:'Siege beast · fierce blast'}
};
let state;
let holdTimeout=0,holdInterval=0,holdUnit=null,holdRepeat=false;
function stopHold(){clearTimeout(holdTimeout);clearInterval(holdInterval);holdTimeout=holdInterval=0;holdUnit=null}
function fresh(){
  return{version:saveVersion,battle:1,gold:72,playerHp:playerMaxFor(1,0),playerMax:playerMaxFor(1,0),enemyHp:battles[0].hp,enemyMax:battles[0].hp,income:8,incTier:0,defTier:0,cannonTier:0,damage:86,reload:4.7,splash:29,units:[],shots:[],particles:[],deadUnits:[],enemyClock:5,enemySpawnClock:2.5,enemyWaveClock:22,enemyWaveCount:0,enemyTechClock:28,enemyIncTier:0,enemyIncome:battles[0].enemyIncome,enemyGold:38,incClock:0,fireClock:0,aim:null,lastShot:null,stats:{shots:0,hits:0,damage:0,kills:0,earned:0},logs:[],result:null,started:false,paused:false,tutorialSeen:false};
}
function load(){
  try{
    const x=JSON.parse(localStorage.getItem(saveKey));
    if(x&&x.battle>=1&&x.battle<=4){
      const battle=Math.max(1,Math.min(4,Math.round(x.battle)));
      const incTier=Math.max(0,Math.round(x.incTier||0));
      const defTier=Math.max(0,Math.round(x.defTier||0));
      const cannonTier=Math.max(0,Math.round(x.cannonTier||0));
      const enemyIncTier=Math.max(0,Math.min(5,Math.round(x.enemyIncTier||0)));
      const cfg=battles[battle-1];
      const targetPlayerMax=playerMaxFor(battle,defTier);
      const targetEnemyMax=cfg.hp;
      const saved=Object.assign(fresh(),x,{battle,incTier,defTier,cannonTier,enemyIncTier,shots:[],particles:[],deadUnits:[],aim:null});
      if(!x.version||x.version<saveVersion){
        const pFrac=x.playerMax>0?Math.max(0,Math.min(1,x.playerHp/x.playerMax)):1;
        const eFrac=x.enemyMax>0?Math.max(0,Math.min(1,x.enemyHp/x.enemyMax)):1;
        saved.playerMax=targetPlayerMax;
        saved.enemyMax=targetEnemyMax;
        saved.playerHp=x.playerHp<=0?0:Math.max(1,Math.round(pFrac*targetPlayerMax));
        saved.enemyHp=x.enemyHp<=0?0:Math.max(1,Math.round(eFrac*targetEnemyMax));
        saved.income=8+incTier*4;
        saved.damage=86+cannonTier*22;
        saved.splash=29+cannonTier*4;
        saved.reload=Math.max(2.8,+(4.7-cannonTier*.3).toFixed(1));
        saved.enemyIncome=cfg.enemyIncome+enemyIncTier*(battle>=3?4:3);
        saved.version=saveVersion;
      }else{
        saved.playerMax=targetPlayerMax;
        saved.enemyMax=targetEnemyMax;
        saved.playerHp=Math.min(targetPlayerMax,Math.max(0,saved.playerHp));
        saved.enemyHp=Math.min(targetEnemyMax,Math.max(0,saved.enemyHp));
        if(!saved.enemyIncome)saved.enemyIncome=cfg.enemyIncome+enemyIncTier*(battle>=3?4:3);
      }
      saved.stats=Object.assign({shots:0,hits:0,damage:0,kills:0,earned:0},x.stats||{});
      saved.tutorialSeen=!!x.tutorialSeen;
      saved.paused=false;
      return saved;
    }
  }catch(e){}
  return fresh();
}
state=load();state.started=false;
let last=performance.now(),w=VW,h=VH,cw=0,ch=0,dpr=1,V=EP.view(1,1),saveClock=0;
function persist(){
  const x={...state,shots:[],particles:[],aim:null};
  try{localStorage.setItem(saveKey,JSON.stringify(x))}catch(e){/* Play without saves. */}
}
function log(s){
  state.logs.unshift(s);state.logs=state.logs.slice(0,5);
  $('#log').innerHTML=state.logs.map((x,i)=>i===0?'<strong>FIELD REPORT</strong> · '+x:'<span style="opacity:.75">'+x+'</span>').join('<br>');
}
function renderLog(){ $('#log').innerHTML=state.logs.map((x,i)=>i===0?'<strong>FIELD REPORT</strong> · '+x:'<span style="opacity:.75">'+x+'</span>').join('<br>') }
let feedbackTimer;
function say(s){
  clearTimeout(feedbackTimer);
  $('#feedback').textContent=s;
  feedbackTimer=setTimeout(()=>{if(!state.aim)$('#feedback').textContent='TAP OR DRAG TO AIM'},1800);
}
function modal(title,body,buttons){
  $('#sheet').innerHTML='<div class="eyebrow">Ember &amp; Powder · '+(state.started?'Battle '+state.battle+' of 4':'Campaign briefing')+'</div><h1>'+title+'</h1><p>'+body+'</p><div class="menuButtons">'+buttons+'</div>';
  $('#modal').classList.remove('hidden');
}
function hideModal(){$('#modal').classList.add('hidden')}
function tutorial(){if(state.tutorialSeen)return;state.tutorialSeen=true;persist();modal('Field guide',`<div class="tutorialCards"><article>Drag to aim — the crosshair follows your finger</article><article>Release to fire, then wait for the cannon ring</article><article>Spend ember on soldiers and upgrades</article></div><div class="coachHint">↓ Keep HP &nbsp;&nbsp; ↓ Cannon status</div>`,`<button class="primary" id="gotit">Understood</button>`);$('#gotit').onclick=hideModal}
function menu(){
  stopHold();state.paused=false;$('#pauseBtn').textContent='Ⅱ Pause';
  state.started=false;
  let saved=false;
  try{saved=!!localStorage.getItem(saveKey)}catch(e){}
  modal('Hold the line.','A tiny fortress duel of patient aim, bright powder, and hard won ground. Four battles; your upgrades and treasury carry forward.',`<button class="primary" id="new">New Campaign</button>${saved?'<button class="secondary" id="cont">Continue Campaign</button>':''}<button class="secondary" id="openrules">Rules &amp; glossary</button>`);
  $('#new').onclick=()=>{state=fresh();state.tutorialSeen=load().tutorialSeen;state.started=true;renderLog();log('Powder primed. Your first income arrives in four seconds.');persist();hideModal();tutorial()};
  $('#cont')?.addEventListener('click',()=>{state=load();state.started=true;renderLog();$('#pauseBtn').textContent='Ⅱ Pause';hideModal();if(state.result)showResult(0);else tutorial()});
  $('#openrules').onclick=rules;
}
function rules(){
  if(resultTimer){clearTimeout(resultTimer);resultTimer=null}
  modal('Rules &amp; glossary','',`<button class="secondary" id="closeRules">Back to the field</button>`);
  $('#sheet p').innerHTML=`<ol class="rules"><li><b>Aim:</b> tap or drag anywhere on the field to place the reticle. Arrow keys move it; Space fires. The dotted arc previews your shot.</li><li><b>Fire:</b> release to launch; gravity carries the ball. Direct hits hurt most; blasts splash nearby.</li><li><b>Reload:</b> wait for READY. Each cannon improvement changes damage, reload, or splash.</li><li><b>Income:</b> earn ember coins automatically every four seconds; no offline earnings.</li><li><b>Units:</b> buy a roster card to send that fighter upfield. Fighters meet, trade blows, and fall.</li><li><b>Upgrades:</b> income raises each payment, walls raise and repair citadel health, powder improves cannon.</li><li><b>Enemy:</b> Veyr sends troops and fires down the field on a learnable timer.</li><li><b>Battle:</b> destroy the enemy citadel to win; if yours reaches zero, the battle is lost.</li><li><b>Campaign:</b> clear four increasingly fierce battles. Coins and upgrades carry forward; each new battle starts with a fresh field of units.</li><li><b>Results:</b> victory and defeat wait here until you choose continue or retry.</li><li><b>Field:</b> top is the rival tower, bottom is your tower, and the strip between is the front.</li><li><b>Sound:</b> tap the sound toggle to enable or mute synthesized field sounds.</li></ol>`;
  $('#closeRules').onclick=()=>{if(state.started){if(state.result)showResult(0);else if(state.paused)showPause();else hideModal()}else menu()};
}
function showPause(){
  modal('Battle paused','Income, cannon reload, and enemy fire are stopped.',`<button class="primary" id="resume">Resume battle</button>`);
  $('#resume').onclick=()=>{state.paused=false;$('#pauseBtn').textContent='Ⅱ Pause';hideModal();persist()};
}
let audioOn=(()=>{try{return localStorage.getItem(saveKey+':audio')==='1'}catch(e){return false}})(),audioCtx;
function beep(f=440,d=.08){
  if(!audioOn)return;
  try{
    audioCtx??=new(window.AudioContext||window.webkitAudioContext)();
    let o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.frequency.value=f;o.type='triangle';
    g.gain.setValueAtTime(.035,audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+d);
    o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+d);
  }catch(e){}
}
function fit(){const r=canvas.getBoundingClientRect();dpr=Math.min(2,window.devicePixelRatio||1);cw=Math.max(1,r.width);ch=Math.max(1,r.height);canvas.width=Math.round(cw*dpr);canvas.height=Math.round(ch*dpr);V=EP.view(cw,ch)}
function draw(){if(!cw||!ch)return;const now=performance.now()/1000;ctx.setTransform(dpr,0,0,dpr,0,0);let bg=ctx.createLinearGradient(0,0,0,ch);bg.addColorStop(0,'#1b1d2b');bg.addColorStop(.4,'#35292d');bg.addColorStop(1,'#141519');ctx.fillStyle=bg;ctx.fillRect(0,0,cw,ch);ctx.save();ctx.translate(V.ox,V.oy);ctx.scale(V.s,V.s);ctx.save();EP.landscape(ctx,V,now);ctx.restore();ctx.save();EP.woodland(ctx,V,now);ctx.restore();ctx.save();EP.keep(ctx,EP.lane(102),102,true,state.enemyHp/state.enemyMax,now,null);ctx.restore();ctx.save();EP.keep(ctx,EP.lane(560),560,false,state.playerHp/state.playerMax,now,state.aim);ctx.restore();if(state.lastShot){ctx.save();ctx.beginPath();ctx.ellipse(state.lastShot.x,state.lastShot.y,17,8,0,0,Math.PI*2);ctx.strokeStyle='rgba(255,224,145,.4)';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='rgba(255,224,145,.45)';ctx.beginPath();ctx.arc(state.lastShot.x,state.lastShot.y,3,0,Math.PI*2);ctx.fill();ctx.restore()}for(const u of state.units)character(u);for(const d of state.deadUnits||[])character(d);for(const sh of state.shots){ctx.save();ctx.strokeStyle=sh.side==='p'?'#ffcf70aa':'#fa795c99';ctx.lineWidth=sh.side==='p'?4:3;ctx.beginPath();ctx.moveTo(sh.pos?sh.prev.x:sh.x-sh.vx*.045,sh.pos?sh.prev.y-.55*sh.prev.z:sh.y-sh.vy*.045);ctx.lineTo(sh.x,sh.y-.55*(sh.pos?sh.pos.z:0));ctx.stroke();ctx.fillStyle='#fff0ae';ctx.beginPath();ctx.arc(sh.x,sh.y-.55*(sh.pos?sh.pos.z:0),5,0,7);ctx.fill();ctx.restore()}for(const p of state.particles){ctx.globalAlpha=Math.max(0,p.life/(p.max||.7));ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill();ctx.globalAlpha=1}ctx.restore();}
function character(u){
  let x=EP.lane(u.y)+(u.side==='e'?16:-16),y=u.y,enemy=u.side==='e',t=u.anim||0,walk=Math.sin(t*8),swing=u.attack>0?Math.sin(u.attack*15)*.8:walk*.23,hit=u.hit>0;
  ctx.save();ctx.translate(x,y);if(enemy)ctx.scale(-1,1);ctx.rotate((u.hurt||0)*Math.sin(t*24)*.16);
  let main=enemy?'#9d534f':'#438b91',trim=enemy?'#e59a64':'#d7c27d',dark=enemy?'#3b2933':'#24353c';
  if(u.dead){ctx.globalAlpha=Math.max(0,u.dead/.7);ctx.translate(0,8*(1-u.dead/.7));ctx.rotate((1-u.dead/.7)*1.25)}
  ctx.lineCap='round';ctx.strokeStyle=dark;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-4,7);ctx.lineTo(-5+walk*3,15);ctx.lineTo(-7+walk*5,19);ctx.moveTo(4,7);ctx.lineTo(5-walk*3,15);ctx.lineTo(7-walk*5,19);ctx.stroke();
  ctx.fillStyle='#211c21';ctx.fillRect(-10+walk*4,17,7,3);ctx.fillRect(4-walk*4,17,7,3);
  ctx.fillStyle=main;ctx.strokeStyle=trim;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-5,-8);ctx.lineTo(-10,-5);ctx.lineTo(-9,8);ctx.lineTo(-5,11);ctx.lineTo(6,10);ctx.lineTo(9,-5);ctx.lineTo(4,-9);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle=dark;ctx.beginPath();ctx.moveTo(-6,-5);ctx.lineTo(-13,8);ctx.lineTo(-8,10);ctx.fill();
  ctx.fillStyle=enemy?'#bb8269':'#d2a77e';ctx.beginPath();ctx.moveTo(-5,-13);ctx.lineTo(-4,-19);ctx.lineTo(1,-21);ctx.lineTo(6,-18);ctx.lineTo(6,-12);ctx.lineTo(2,-9);ctx.lineTo(-3,-10);ctx.closePath();ctx.fill();
  ctx.fillStyle=dark;ctx.beginPath();ctx.moveTo(-7,-14);ctx.lineTo(-5,-21);ctx.lineTo(4,-22);ctx.lineTo(9,-16);ctx.lineTo(3,-17);ctx.lineTo(-3,-15);ctx.fill();
  ctx.fillStyle=trim;ctx.fillRect(0,-15,3,2);
  ctx.strokeStyle=main;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-5,-6);ctx.lineTo(-10,-1+swing*2);ctx.lineTo(-8,3);ctx.stroke();ctx.fillStyle=trim;ctx.fillRect(-12,-4,5,5);
  if(u.type==='pike'){ctx.strokeStyle='#c6b488';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(7+swing*3,-12);ctx.lineTo(10+swing*4,13);ctx.stroke();ctx.fillStyle='#e1d5b5';ctx.beginPath();ctx.moveTo(10+swing*4,13);ctx.lineTo(7+swing*4,7);ctx.lineTo(13+swing*4,8);ctx.fill();ctx.strokeStyle=dark;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(5,-4);ctx.lineTo(9+swing*3,4);ctx.stroke()}
  else if(u.type==='bow'){ctx.strokeStyle='#d6b876';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(9,-12);ctx.quadraticCurveTo(18,-3,9,7);ctx.stroke();ctx.strokeStyle='#f0ddaa';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(9,-12);ctx.lineTo(11,-2);ctx.lineTo(9,7);ctx.stroke();ctx.strokeStyle='#40323a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(4,-5);ctx.lineTo(11,-3);ctx.stroke();if(u.attack>0){ctx.strokeStyle='#efcf83';ctx.beginPath();ctx.moveTo(11,-3);ctx.lineTo(20,-3);ctx.stroke()}}
  else if(u.type==='guard'){ctx.fillStyle='#777b7a';ctx.strokeStyle='#c5b98f';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(7,-9);ctx.lineTo(16,-6);ctx.lineTo(16,6);ctx.lineTo(10,11);ctx.lineTo(5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#d9bb6b';ctx.beginPath();ctx.moveTo(7,-1);ctx.lineTo(12,-4);ctx.lineTo(14,1);ctx.lineTo(10,5);ctx.fill()}
  else{ctx.fillStyle='#20262e';ctx.strokeStyle='#d8a85e';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-8,-9);ctx.lineTo(-14,-18);ctx.lineTo(-5,-15);ctx.lineTo(0,-22);ctx.lineTo(4,-14);ctx.lineTo(12,-16);ctx.lineTo(7,-8);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#55cada';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(7,-2);ctx.lineTo(17,-6+swing*5);ctx.lineTo(20,-12+swing*5);ctx.stroke();ctx.fillStyle='#a5eaff';ctx.beginPath();ctx.moveTo(20,-12+swing*5);ctx.lineTo(16,-7+swing*5);ctx.lineTo(22,-7+swing*5);ctx.fill()}
  ctx.fillStyle=trim;ctx.fillRect(-5,4,10,2);ctx.fillStyle=enemy?'#f2a273':'#f3d37e';ctx.fillRect(-2,-5,4,4);
  if(hit){ctx.globalAlpha=.75;ctx.fillStyle='#fff0c8';ctx.beginPath();ctx.moveTo(-9,-12);ctx.lineTo(-2,-7);ctx.lineTo(1,-15);ctx.lineTo(5,-7);ctx.lineTo(12,-11);ctx.lineTo(9,-2);ctx.lineTo(2,2);ctx.lineTo(-5,0);ctx.fill();ctx.globalAlpha=1}
  ctx.restore();
  if(!u.dead){let bw=26;ctx.fillStyle='#171319';ctx.fillRect(x-bw/2,y-31,bw,4);ctx.fillStyle=enemy?'#ed765b':'#83d9a9';ctx.fillRect(x-bw/2,y-31,bw*Math.max(0,u.hp/u.max),4)}
}
function impact(x,y,enemy=false){
  for(let i=0;i<12;i++)state.particles.push({x,y,max:.65,vx:(Math.random()-.5)*95,vy:(Math.random()-.7)*90,life:.65,r:2+Math.random()*3,color:enemy?'#f0aa59':'#a6d7ce'});
}
function killUnit(u){
  if(u.dead)return;u.dead=.7;state.deadUnits.push(u);
  if(u.side==='e'&&u.creditedKill)state.stats.kills++;
  log((u.side==='e'?'Enemy ':'Your ')+unitDefs[u.type].name+' collapsed.');
}
function damageEnemy(n){
  const dealt=Math.min(state.enemyHp,n);
  state.enemyHp=Math.max(0,state.enemyHp-n);
  state.stats.damage+=dealt;
  if(state.enemyHp===0&&!state.result)endBattle(true);
}
function fireShot(A){if(state.fireClock>0||state.result||state.paused)return;state.stats.shots++;state.shots.push({side:'p',A,splash:state.splash,x:EP.M.x,y:EP.M.y,elapsed:0,pos:{x:EP.M.x,y:EP.M.y,z:0},prev:{x:EP.M.x,y:EP.M.y,z:0},damage:state.damage});state.fireClock=state.reload;state.aim=null;if(navigator.vibrate)navigator.vibrate(12);beep(115,.22);log('Your cannon roars · powder shot away.');say('SHOT IN FLIGHT · '+state.reload.toFixed(1)+'s reload')}
let resultTimer=null;
function unit(side,type){
  let d=unitDefs[type],boost=side==='e'?1+.18*(state.battle-1):1;
  return{side,type,y:side==='p'?VH-120:120,anim:Math.random()*6,attack:0,hit:0,hurt:0,hp:Math.round(d.hp*boost),max:Math.round(d.hp*boost),atk:Math.round(d.atk*boost),range:d.range,speed:d.speed,rate:d.rate*(side==='e'?Math.max(.7,1-.08*(state.battle-1)):1),cool:0};
}
function send(type){
  if(!state.started||state.paused||state.result)return;
  let d=unitDefs[type];
  if(state.gold<d.cost){say('Need '+d.cost+' ember coins');return}
  state.gold-=d.cost;state.units.push(unit('p',type));beep(340,.08);log('Sent '+d.name+' to the front.');persist();
}
function upgrade(which){
  if(!state.started||state.paused||state.result)return;
  let price,effect;
  if(which==='income'){price=45+state.incTier*35;effect='Income +4 per 4 sec';if(state.gold<price)return say('Need '+price+' coins');state.gold-=price;state.income+=4;state.incTier++}
  if(which==='walls'){price=52+state.defTier*42;effect='Citadel +320 max health, repaired';if(state.gold<price)return say('Need '+price+' coins');state.gold-=price;state.defTier++;state.playerMax=playerMaxFor(state.battle,state.defTier);state.playerHp=Math.min(state.playerMax,state.playerHp+320)}
  if(which==='powder'){price=72+state.cannonTier*54;const stepDrop=Math.min(.3,Math.max(0,+(state.reload-2.8).toFixed(1)));effect='Splash +4px, '+(stepDrop>0?'Shot +22 damage, reload -'+stepDrop.toFixed(1)+'s':'Shot +22 damage (reload cap reached)');if(state.gold<price)return say('Need '+price+' coins');state.gold-=price;state.damage+=22;state.splash+=4;state.reload=Math.max(2.8,+(state.reload-.3).toFixed(1));state.cannonTier++}
  beep(520,.1);log('Upgrade forged: '+effect+'.');persist();
}
function endBattle(win){if(state.result)return;stopHold();state.result=win?'win':'loss';persist();showResult()}
function resetField(){
  const cfg=battles[state.battle-1];
  const pMax=playerMaxFor(state.battle,state.defTier);
  Object.assign(state,{playerMax:pMax,playerHp:pMax,enemyMax:cfg.hp,enemyHp:cfg.hp,units:[],shots:[],
    particles:[],deadUnits:[],enemyGold:38+(state.battle-1)*14,enemyIncome:cfg.enemyIncome,enemyIncTier:0,enemyClock:4,enemySpawnClock:2.5,enemyWaveClock:22,enemyWaveCount:0,enemyTechClock:28,incClock:0,fireClock:0,aim:null,lastShot:null,stats:{shots:0,hits:0,damage:0,kills:0,earned:0},result:null,paused:false});
  clearTimeout(feedbackTimer);
  $('#feedback').textContent='TAP OR DRAG TO AIM';
}
function showResult(delay=500){
  let win=state.result==='win';
  if(win)log('Citadel shattered. The field is yours.');else log('Your citadel fell. Regroup and try again.');
  const render=()=>{
    resultTimer=null;
    if(!state.result||!state.started)return;
    if(win&&state.battle===4){
      modal('The ember holds.','Battle summary · '+Math.round(state.stats.damage)+' damage · '+state.stats.shots+' shots · '+state.stats.hits+' hits · '+state.stats.kills+' enemies felled · '+state.stats.earned+' ember earned. The four-battle campaign is complete.',`<button class="primary" id="restart">New campaign</button>`);
      $('#restart').onclick=()=>{const seen=state.tutorialSeen;state=fresh();state.tutorialSeen=seen;state.started=true;renderLog();persist();log('A new campaign begins.');hideModal()};
    }else if(win){
      modal('Fortress claimed!','Battle summary · '+Math.round(state.stats.damage)+' damage · '+state.stats.shots+' shots · '+state.stats.hits+' hits · '+state.stats.kills+' enemies felled · '+state.stats.earned+' ember earned. Coins and upgrades carry into Battle '+(state.battle+1)+'.',`<button class="primary" id="next">Next battle</button>`);
      $('#next').onclick=()=>{state.battle++;resetField();log(battles[state.battle-1].name+' comes into view.');persist();hideModal()};
    }else{
      modal('Your walls have broken.','Battle summary · '+Math.round(state.stats.damage)+' damage · '+state.stats.shots+' shots · '+state.stats.hits+' hits · '+state.stats.kills+' enemies felled · '+state.stats.earned+' ember earned. Your upgrades and treasury are kept.',`<button class="primary" id="retry">Retry battle</button><button class="secondary" id="menu">Return to Main Menu</button>`);
      $('#retry').onclick=()=>{resetField();log('Fresh defenders take position.');persist();hideModal()};
      $('#menu').onclick=menu;
    }
  };
  if(resultTimer){clearTimeout(resultTimer);resultTimer=null}
  if(delay<=0)render();else resultTimer=setTimeout(render,delay);
}
function resolveBlast({A,damage,splash}){
  const tower=EP.towerHit(A);
  const distance=u=>Math.hypot(EP.lane(u.y)+16-A.x,u.y-A.y);
  const nearby=state.units.filter(u=>u.side==='e'&&u.hp>0&&!u.dead&&distance(u)<=splash);
  const direct=tower?null:nearby.filter(u=>distance(u)<20).sort((a,b)=>distance(a)-distance(b))[0];
  let unitDamage=0;
  for(const u of nearby){
    const dealt=Math.min(u.hp,u===direct?damage*.8:Math.round(damage*.45));
    u.hp-=dealt;unitDamage+=dealt;u.creditedKill=true;
    u.hit=.22;u.hurt=.3;
    if(u.hp<=0)killUnit(u);
  }
  if(unitDamage>0)state.stats.damage+=unitDamage;
  if(tower||unitDamage>0)state.stats.hits++;
  if(tower){
    $('#field').classList.remove('shake');void $('#field').offsetWidth;$('#field').classList.add('shake');
    damageEnemy(damage);
    log('Citadel impact · -'+damage+' health · stone erupts in sparks.');
    beep(240,.12);
  }else if(direct){
    log('Powder blast struck '+unitDefs[direct.type].name+'.');
  }else{
    say('GROUND BURST · '+Math.round(A.r)+'px');
    log('Cannonball burst on the field · miss distance '+Math.round(Math.hypot(A.x-EP.lane(102),A.y-102))+'px.');
  }
  state.lastShot={x:A.x,y:A.y};
  impact(A.x,A.y,true);
  const hit=tower?'tower':direct?'unit':'ground';
  canvas.dispatchEvent(new CustomEvent('ep-impact',{detail:{x:A.x,y:A.y,hit}}));
}
function update(dt){
  if(!state.started||state.result||state.paused)return;
  saveClock+=dt;if(saveClock>=3.5){saveClock=0;persist()}
  state.incClock+=dt;if(state.incClock>=4){state.incClock-=4;state.gold+=state.income;state.stats.earned+=state.income;state.enemyGold=(state.enemyGold||0)+(state.enemyIncome||cfg.enemyIncome)}
  state.fireClock=Math.max(0,state.fireClock-dt);
  const cfg=battles[state.battle-1];
  const pool=state.battle>=3?['guard','bow','wyrm','pike']:state.battle===2?['pike','bow','guard']:['pike','bow'];
  state.enemyClock-=dt;
  if(state.enemyClock<=0){
    state.enemyClock=cfg.interval;
    state.shots.push({x:EP.lane(102)-28,y:132,vx:(Math.random()-.5)*8,vy:650,side:'e',damage:cfg.shotDmg});
    log('Incoming cannon fire from '+cfg.name+'.');beep(190,.08);
  }
  const liveEnemies=state.units.filter(u=>u.side==='e'&&u.hp>0&&!u.dead).length;
  state.enemySpawnClock=(state.enemySpawnClock??2.5)-dt;
  if(state.enemySpawnClock<=0){
    state.enemySpawnClock=Math.max(2.4,3.6-(state.battle-1)*0.35);
    if(liveEnemies<cfg.regCap){
      let affordable=pool.filter(k=>(state.enemyGold||0)>=unitDefs[k].cost);
      if(affordable.length){
        let type=affordable[Math.floor(Math.random()*affordable.length)];
        state.enemyGold-=unitDefs[type].cost;
        state.units.push(unit('e',type));
        log(cfg.name+' deploys '+unitDefs[type].name+'.');
      }
    }
  }
  state.enemyWaveClock=(state.enemyWaveClock??22)-dt;
  if(state.enemyWaveClock<=0){
    state.enemyWaveCount=(state.enemyWaveCount||0)+1;
    state.enemyWaveClock=cfg.waveRepeat;
    const waveSize=state.battle>=3?3:(state.enemyWaveCount>=2?3:2);
    const wavePool=state.battle>=3?['guard','wyrm','bow','pike']:state.battle===2?['guard','bow','pike']:['pike','bow'];
    const curEnemies=state.units.filter(u=>u.side==='e'&&u.hp>0&&!u.dead).length;
    const canSpawn=Math.max(0,Math.min(waveSize,cfg.waveCap-curEnemies));
    const names=[];
    for(let wIdx=0;wIdx<canSpawn;wIdx++){
      const type=wavePool[wIdx%wavePool.length];
      state.units.push(unit('e',type));
      names.push(unitDefs[type].name);
    }
    if(names.length)log(cfg.name+' musters a wave · '+names.join(', ')+'!');
  }
  state.enemyTechClock=(state.enemyTechClock??28)-dt;
  if(state.enemyTechClock<=0){
    state.enemyTechClock=28;
    if((state.enemyIncTier||0)<5){
      const gain=state.battle>=3?4:3;
      state.enemyIncome=(state.enemyIncome||cfg.enemyIncome)+gain;
      state.enemyIncTier=(state.enemyIncTier||0)+1;
      log(cfg.name+' improves its forge (+'+gain+' ember/4s).');
    }
  }
  for(let i=state.shots.length-1;i>=0;i--){
    const s=state.shots[i];
    if(s.side==='p'&&s.A){
      s.elapsed=Math.min(s.A.T,s.elapsed+dt);
      s.prev=s.pos;
      s.pos=EP.sample(s.A,s.elapsed);
      s.x=s.pos.x;
      s.y=s.pos.y;
      if(s.elapsed<s.A.T)continue;
      resolveBlast(s);
      state.shots.splice(i,1);
      continue;
    }
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=(s.kind!=='unit'?430:0)*dt;
    if(s.kind==='unit'){
      if((s.vy<0&&s.y<=s.targetY)||(s.vy>0&&s.y>=s.targetY)){
        if(s.target&&s.target.hp>0){const dealt=Math.min(s.target.hp,s.damage);s.target.hp-=dealt;s.target.hit=.22;s.target.hurt=.3;if(s.side==='p'){state.stats.damage+=dealt;state.stats.hits++;s.target.creditedKill=true}else s.target.creditedKill=false;if(s.target.hp<=0)killUnit(s.target)}
        impact(s.x,s.y,s.side==='e');state.shots.splice(i,1);
      }
      continue;
    }
    if(s.side==='e'&&s.y>VH-80){
      state.playerHp=Math.max(0,state.playerHp-s.damage);impact(s.x,s.y,false);
      $('#field').classList.remove('shake');void $('#field').offsetWidth;$('#field').classList.add('shake');
      log('Enemy shot struck Emberhold · -'+s.damage+' health.');state.shots.splice(i,1);beep(90,.15);
      if(state.playerHp<=0)endBattle(false);continue;
    }
  }
  for(const u of state.units){
    if(u.hp<=0||u.dead)continue;
    u.anim+=dt;u.cool-=dt;u.attack=Math.max(0,(u.attack||0)-dt);u.hit=Math.max(0,(u.hit||0)-dt);u.hurt=Math.max(0,(u.hurt||0)-dt);
    let foes=state.units.filter(v=>v.side!==u.side&&v.hp>0);
    let foe=u.side==='p'?foes.filter(v=>v.y<=u.y+18).sort((a,b)=>b.y-a.y)[0]:foes.filter(v=>v.y>=u.y-18).sort((a,b)=>a.y-b.y)[0];
    let targetDist=foe?Math.abs(foe.y-u.y):999;
    if(foe&&targetDist<=u.range){
      if(u.cool<=0){
        u.attack=.42;u.cool=u.rate;
        if(u.range>45){
          let ux=EP.lane(u.y)+(u.side==='e'?16:-16),tx=EP.lane(foe.y)+(foe.side==='e'?16:-16),uv=foe.y>u.y?145:-145;
          state.shots.push({x:ux,y:u.y-2,vx:(tx-ux)*Math.abs(uv)/Math.max(1,Math.abs(foe.y-u.y)),vy:uv,targetY:foe.y,kind:'unit',side:u.side,damage:u.atk*.75,target:foe});
          impact(EP.lane(u.y)+(u.side==='e'?16:-16),u.y-2,u.side==='e');
        }else{
          const dealt=Math.min(foe.hp,u.atk);foe.hp-=dealt;foe.hit=.22;foe.hurt=.3;if(u.side==='p'){state.stats.damage+=dealt;state.stats.hits++;foe.creditedKill=true}else foe.creditedKill=false;impact(EP.lane(u.y)+(u.side==='e'?16:-16),u.y+(u.side==='p'?-5:5),u.side==='e');
          if(foe.hp<=0)killUnit(foe);
        }
      }
    }else if((u.side==='p'&&u.y<=116)||(u.side==='e'&&u.y>=VH-116)){
      u.y=u.side==='p'?116:VH-116;
      if(u.cool<=0){
        u.attack=.42;u.cool=u.rate;
        const siegeDmg=Math.max(5,Math.round(u.atk*.65));
        impact(EP.lane(u.y)+(u.side==='e'?16:-16),u.side==='p'?106:VH-106,u.side==='e');
        if(u.side==='p')damageEnemy(siegeDmg);
        else{state.playerHp=Math.max(0,state.playerHp-siegeDmg);if(state.playerHp<=0)endBattle(false)}
      }
    }else{
      u.y+=(u.side==='p'?-1:1)*u.speed*dt;
    }
  }
  state.units=state.units.filter(u=>u.hp>0&&!u.dead&&u.y>75&&u.y<VH-75);
  state.deadUnits=(state.deadUnits||[]).filter(d=>{d.dead-=dt;return d.dead>0});
  state.particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=90*dt;p.life-=dt});
  state.particles=state.particles.filter(p=>p.life>0);
}
let buttonSig='';
function buttons(){
  let sig=[Math.floor(state.gold),state.incTier,state.defTier,state.cannonTier,audioOn].join(':');
  if(sig===buttonSig)return;buttonSig=sig;
  let html='';
  for(const k of Object.keys(unitDefs)){
    let d=unitDefs[k];
    const siegeDmg=Math.max(5,Math.round(d.atk*.65));
    let dmgDesc=d.range>45?`${+(d.atk*.75).toFixed(1)} unit / ${siegeDmg} citadel damage`:`${d.atk} unit / ${siegeDmg} citadel damage`;
    html+=`<button class="card" ${state.gold<d.cost?'disabled':''} data-unit="${k}" title="${d.desc} · ${dmgDesc}"><span class="ico">${svgs[k]}</span><b>${d.name}</b><small>${d.speed>=12?'fast':'steady'} · ${d.hp} hp · <span class="coin"></span>${d.cost}</small></button>`;
  }
  const stepDrop=Math.min(.3,Math.max(0,+(state.reload-2.8).toFixed(1)));
  const powderPrice=72+state.cannonTier*54;
  html+=`<button class="card" ${state.gold<45+state.incTier*35?'disabled':''} data-up="income" title="Income +4 every four seconds"><span class="ico">${svgs.income}</span><b>Foundry</b><small>+4 / 4s · <span class="coin"></span>${45+state.incTier*35}</small></button>`;
  html+=`<button class="card" ${state.gold<52+state.defTier*42?'disabled':''} data-up="walls" title="+320 max health and repair"><span class="ico">${svgs.walls}</span><b>Wardwall</b><small>+320 HP · <span class="coin"></span>${52+state.defTier*42}</small></button>`;
  html+=`<button class="card" ${state.gold<powderPrice?'disabled':''} data-up="powder" title="+22 damage, +4px splash${stepDrop>0?', reload -'+stepDrop.toFixed(1)+' seconds':' (reload capped at 2.8s)'}"><span class="ico">${svgs.powder}</span><b>Powder</b><small>+22 DMG${stepDrop>0?' / -'+stepDrop.toFixed(1)+'s':' · reload cap'} · <span class="coin"></span>${powderPrice}</small></button>`;
  html+=`<button class="card" id="sound" title="Toggle synthesized sound"><span class="ico">${audioOn?svgs.soundOn:svgs.soundOff}</span><b>Sound</b><small>${audioOn?'On':'Muted'}</small></button>`;
  $('#actions').innerHTML=html;
  $('#actions').querySelectorAll('[data-unit]').forEach(b=>{b.onclick=()=>{if(holdRepeat){holdRepeat=false;return}send(b.dataset.unit)};b.onpointerdown=()=>{stopHold();holdRepeat=false;holdUnit=b.dataset.unit;holdTimeout=setTimeout(()=>{holdRepeat=true;send(holdUnit);holdInterval=setInterval(()=>send(holdUnit),650)},500)}});
  $('#actions').querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>upgrade(b.dataset.up));
  $('#sound').onclick=()=>{audioOn=!audioOn;try{localStorage.setItem(saveKey+':audio',audioOn?'1':'0')}catch(e){}if(audioOn)beep(500,.1);buttonSig='';buttons()};
}
window.addEventListener('pointerup',stopHold);window.addEventListener('pointercancel',stopHold);window.addEventListener('blur',stopHold);
function hud(){
  let ep=state.enemyMax?state.enemyHp/state.enemyMax:0,pp=state.playerHp/state.playerMax;
  $('#eh').style.width=Math.max(0,ep*100)+'%';$('#ph').style.width=Math.max(0,pp*100)+'%';
  $('#ehText').textContent=Math.ceil(state.enemyHp)+' / '+state.enemyMax;
  $('#phText').textContent=Math.ceil(state.playerHp)+' / '+state.playerMax;
  $('#gold').innerHTML='<span class="coin"></span>'+Math.floor(state.gold);
  $('#lap').textContent='BATTLE '+state.battle+' / 4';
  $('#enemyName').textContent=battles[state.battle-1].name;
  $('#enemyLabelText').textContent=battles[state.battle-1].name;
  $('#income').textContent='Income +'+state.income+' / 4s';
  $('#tier').textContent='DMG '+state.damage+' · RELOAD '+state.reload.toFixed(1)+'s';
  $('#reloadtxt').textContent=state.fireClock>0?'RELOADING '+state.fireClock.toFixed(1)+'s':'READY';
  $('#reloadbar').style.width=(1-state.fireClock/state.reload)*100+'%';
  $('.reload').classList.toggle('loading',state.fireClock>0);
  $('.reload').classList.toggle('readyState',state.fireClock<=0);
  $('#fire').disabled=state.fireClock>0||!!state.result;
  $('#fire').classList.toggle('ready',state.fireClock<=0);
  $('#fire').textContent=state.fireClock>0?'RELOADING · '+state.fireClock.toFixed(1)+'s':(state.aim?'AIMING · RELEASE TO FIRE':'HOLD · AIM · FIRE');
  $('#cannonstate').textContent=state.fireClock>0?'RELOADING '+state.fireClock.toFixed(1)+'s':'READY';
  let filled=Math.round(8*(1-state.fireClock/state.reload));
  let mHtml='';for(let i=0;i<8;i++)mHtml+=`<i${i<filled?' class="on"':''}></i>`;
  $('#cannonmeter').innerHTML=mHtml;
  buttons();
}
const renderHud=EP.mountHud($('#field'));const aimInput=EP.bindAim(canvas,$('#fire'),{getView:()=>V,canAim:()=>state.started&&!state.paused&&$('#modal').classList.contains('hidden')&&!state.result&&state.fireClock<=0,setAim:A=>{
  if(!!A!==!!state.aim){
    clearTimeout(feedbackTimer);
    $('#feedback').textContent=A?'AIMING · ESC TO CANCEL':'TAP OR DRAG TO AIM';
  }
  state.aim=A;
},fire:fireShot});
function frame(now){let dt=Math.min(.05,(now-last)/1000);last=now;update(dt);aimInput.tick();draw();hud();renderHud(ctx,V,state.aim,dt);requestAnimationFrame(frame)}
const observer=new ResizeObserver(fit);observer.observe(canvas);window.addEventListener('resize',fit);$('#rulesBtn').onclick=rules;$('#pauseBtn').onclick=()=>{if(!state.started||state.result)return;if(state.paused){state.paused=false;stopHold();$('#pauseBtn').textContent='Ⅱ Pause';hideModal()}else{state.paused=true;stopHold();aimInput.cancel();$('#pauseBtn').textContent='▶ Resume';showPause()}persist()};fit();if(!state.started)menu();else{hideModal();if(state.result)showResult(0)}requestAnimationFrame(frame);
})();
