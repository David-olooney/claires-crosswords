// Game configuration and crossword generation. No external dependencies.
const $=id=>document.getElementById(id), shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
let config={bank:DEFAULT_WORDS,count:5,revealCount:3};try{Object.assign(config,JSON.parse(localStorage.getItem('claire-settings')||'{}'))}catch{};
config.revealCount=Math.max(1,Math.min(5,Math.round(Number(config.revealCount)||3)));
let bonusWords=new Set();
let score=0, scoreTimer;
const wordPoints={2:2,3:3,4:4,5:10,6:20};
function resetScore(){score=0;clearTimeout(scoreTimer);$("scoreValue").textContent="0";$("scoreGain").textContent="";$("scoreGain").classList.remove("earned");}
function awardPoints(points){score+=points;$("scoreValue").textContent=score.toLocaleString("en-IE");const gain=$("scoreGain");gain.textContent=`+${points} points!`;gain.classList.remove("earned");void gain.offsetWidth;gain.classList.add("earned");clearTimeout(scoreTimer);scoreTimer=setTimeout(()=>{gain.textContent="";gain.classList.remove("earned")},1500);}

let level=0,seen=new Set(),entries=[],cells=new Map(),selected=-1,picked=[],letters=[],drag=false;
const key=(r,c)=>`${r},${c}`;const coords=(e,i)=>[e.r+(e.d?i:0),e.c+(e.d?0:i)];
function inventory(es){let max={};for(let e of es){let counts={};for(let l of e.w)counts[l]=(counts[l]||0)+1;for(let l in counts)max[l]=Math.max(max[l]||0,counts[l])}return Object.entries(max).flatMap(([l,n])=>Array(n).fill(l))}
// Keep the full teaching bank for bonus answers; filter only crossword targets.
const pluralForms=new Set(`PEOPLE MEN WOMEN CHILDREN FEET TEETH MICE GEESE OXEN LICE DICE FISHES SHEEP DEER CATTLE COATS HATS SOCKS BOOTS STARS TREES PINES HILLS ROBINS BIRDS NESTS TWIGS CLOUDS FLAKES LOGS FIRES SOUPS STORMS BALLS BATS GOALS TEAMS RACES TRACKS KICKS PASSES SCORES SPORTS PLAYS GAMES WINS DRAWS COURTS NETS POOLS DIVES JUMPS HOPS SKIPS ROPES BIKES CYCLES RIDES WALKS THROWS HITS SHOTS CLUBS MEDALS CUPS LINES LANES SKATES BOOKS PENS DESKS CHAIRS TABLES SCHOOLS CLASSES WORDS PAGES PAPERS RULERS BAGS BELLS BOARDS PAINTS BRUSHES STICKS CUTS COUNTS SUMS SHAPES MAPS GLOBES CLOCKS TIMES PUPILS TESTS SONGS POEMS RHYMES STORIES LEAVES WOLVES KNIVES LIVES LOAVES THIEVES BABIES CITIES LADIES BODIES BOXES FOXES DISHES WISHES BUSHES BUSES POTATOES TOMATOES`.split(/\s+/));
const singularS=new Set(`AS IS WAS HIS HAS ITS THIS US YES BUS GAS CLASS GRASS GLASS PASS MASS BASS MESS MISS KISS LOSS CROSS DRESS PRESS LESS PLUS NEWS MATHS MEANS ALWAYS DOES CHAOS ATLAS BONUS FOCUS VIRUS STATUS TENNIS SERIES SPECIES`.split(/\s+/));
function isPlural(w,bank){if(singularS.has(w))return false;if(pluralForms.has(w))return true;if(!w.endsWith('S')||w.endsWith('SS'))return false;return [w.slice(0,-1),w.endsWith('ES')?w.slice(0,-2):'',w.endsWith('IES')?w.slice(0,-3)+'Y':'',w.endsWith('VES')?w.slice(0,-3)+'F':'',w.endsWith('VES')?w.slice(0,-3)+'FE':''].some(x=>x&&bank.has(x));}
function related(a,b){if(a===b)return true;let [short,long]=a.length<=b.length?[a,b]:[b,a];if(short.length<3)return false;return ['S','ES','ER','ERS','ED','ING','LY','Y'].some(x=>long===short+x|| (short.endsWith('E')&&long===short.slice(0,-1)+x)||long===short+short.slice(-1)+x);}
function crosswordBank(raw){let all=new Set(raw.map(w=>w.trim().toUpperCase()));return [...all].filter(w=>/^[A-Z]{2,6}$/.test(w)&&!isPlural(w,all));}
function generate(){let bank=crosswordBank(config.bank);let best=[];for(let attempt=0;attempt<1200;attempt++){let pool=shuffle(bank).sort((a,b)=>Number(seen.has(a))-Number(seen.has(b)));let first=pool.find(w=>w.length>=3&&w.length<=8)||pool[0];if(!first)break;let es=[{w:first,r:0,c:0,d:0}],map=new Map();function add(e){for(let i=0;i<e.w.length;i++){let k=key(...coords(e,i)),v=map.get(k)||{l:e.w[i],dirs:[]};v.dirs.push(e.d);map.set(k,v)}}add(es[0]);for(let w of pool){if(es.length>=config.count)break;if(es.some(e=>related(e.w,w))||inventory([...es,{w}]).length>8)continue;let options=[];for(let [k,v] of map){let [r,c]=k.split(',').map(Number);for(let i=0;i<w.length;i++){if(w[i]!==v.l)continue;for(let d of [0,1]){if(v.dirs.includes(d))continue;let e={w,r:r-(d?i:0),c:c-(d?0:i),d};let valid=true, fresh=0;for(let j=-1;j<=w.length;j++){let [y,x]=coords(e,j),old=map.get(key(y,x));if(j<0||j===w.length){if(old)valid=false;continue}if(old){if(old.l!==w[j]||old.dirs.includes(d))valid=false}else{fresh++;if(map.has(key(y+(d?0:1),x+(d?1:0)))||map.has(key(y-(d?0:1),x-(d?1:0))))valid=false}}if(valid&&fresh>0){let occupied=new Set([...w].map((_,i)=>key(...coords(e,i))));if(es.every(old=>[...old.w].some((_,i)=>{let k=key(...coords(old,i));return map.get(k).dirs.length===1&&!occupied.has(k)})))options.push(e)}}}}if(options.length){let e=shuffle(options)[0];es.push(e);add(e)}}if(es.length>best.length)best=es;if(best.length>=config.count)break}return best}
// Reveal distinct random squares, leaving at least one hidden square in each word.
function revealStartingLetters(es, map, count){
 const candidates=shuffle([...map.keys()]);
 const paths=es.map(e=>[...e.w].map((_,i)=>key(...coords(e,i))));
 const chosen=new Set();
 function search(from){
  if(chosen.size===count)return true;
  for(let i=from;i<candidates.length;i++){
   const k=candidates[i];chosen.add(k);
   if(paths.every(path=>path.some(x=>!chosen.has(x)))&&search(i+1))return true;
   chosen.delete(k);
  }
  return false;
 }
 // Restrictive custom banks may not permit the full count without giving away a word.
 while(count>0&&!search(0))count--;
 for(const k of chosen)map.get(k).show=true;
}
function start(){entries=generate();if(!entries.length){$('message').textContent='Add some words in teacher settings.';return}level++;selected=-1;bonusWords.clear();renderBonus();$('feedback').textContent='';cells=new Map();entries.forEach((e,n)=>{e.done=false;for(let i=0;i<e.w.length;i++){let k=key(...coords(e,i)),v=cells.get(k)||{l:e.w[i],show:false,ids:[]};v.ids.push(n);cells.set(k,v)}});revealStartingLetters(entries,cells,config.revealCount);letters=shuffle(inventory(entries));buildWheel();picked=[];update();render();$('message').textContent='Find any word, or tap a crossword word for a hint!'}
function render(){let points=[...cells.keys()].map(k=>k.split(',').map(Number)),rs=points.map(p=>p[0]),cs=points.map(p=>p[1]),minR=Math.min(...rs),maxR=Math.max(...rs),minC=Math.min(...cs),maxC=Math.max(...cs);$('grid').style.setProperty('--cols',maxC-minC+1);$('grid').style.setProperty('--rows',maxR-minR+1);$('grid').style.gridTemplateColumns=`repeat(${maxC-minC+1},minmax(0,var(--tile)))`;$('grid').replaceChildren();for(let r=minR;r<=maxR;r++)for(let c=minC;c<=maxC;c++){let v=cells.get(key(r,c)),b=document.createElement('button');b.className='cell';if(!v){b.classList.add('empty');b.disabled=true}else{let done=v.ids.some(i=>entries[i].done);b.textContent=v.show||done?v.l:'';if(v.show)b.classList.add('filled');if(done)b.classList.add('done');if(v.ids.includes(selected))b.classList.add('active');b.onclick=()=>{let ids=v.ids;let pos=ids.indexOf(selected);selected=ids[(pos+1)%ids.length];render()};b.setAttribute('aria-label',`Crossword square ${r-minR+1}, ${c-minC+1}`)}$('grid').append(b)}$('level').textContent=`Level ${level}`;$('progress').textContent=`⭐ ${entries.filter(e=>e.done).length} of ${entries.length} words found`;updateProgression();}
function choose(i){selected=i;picked=[];$('prompt').textContent='Find a crossword word';update();render()}
// Keep the same letter buttons when shuffling so CSS can animate their positions.
let shuffleTimer;
function positionLetter(b,j){
 b.dataset.i=j;
 let a=2*Math.PI*j/letters.length-Math.PI/2;
 b.style.left=`${50+36*Math.cos(a)}%`;
 b.style.top=`${50+36*Math.sin(a)}%`;
}
function buildWheel(){
 clearTimeout(shuffleTimer);
 const wheel=$('wheel');wheel.classList.remove('shuffling');wheel.replaceChildren();
 letters.forEach((l,j)=>{
  let b=document.createElement('button');b.type='button';b.className='letter';b.textContent=l;
  positionLetter(b,j);
  b.style.width=b.style.height=`${Math.min(54,220/Math.max(4,letters.length)*1.5)}px`;
  b.onclick=e=>{if(e.detail===0&&!drag)pick(+b.dataset.i)};
  wheel.append(b);
 });
 const control=document.createElement('button');control.type='button';control.id='shuffleLetters';
 control.setAttribute('aria-label','Shuffle letters');control.title='Shuffle the existing letters';
 control.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h3c5 0 7 12 12 12h3M17 14l4 4-4 4M3 18h3c2 0 4-3 6-6s4-6 6-6h3M17 2l4 4-4 4"/></svg><span>Shuffle</span>';
 control.onclick=shuffleWheel;wheel.append(control);update();
}
function shuffleWheel(){
 const wheel=$('wheel'),control=$('shuffleLetters');
 if(drag||wheel.classList.contains('shuffling')||new Set(letters).size<2)return;
 const buttons=[...wheel.querySelectorAll('.letter')].sort((a,b)=>+a.dataset.i-+b.dataset.i);
 let order=shuffle(buttons);
 // With duplicate letters, a random permutation can look unchanged. Guarantee a visible change.
 if(order.every((b,i)=>b.textContent===letters[i]))order=[...buttons.slice(1),buttons[0]];
 picked=[];drag=false;letters=order.map(b=>b.textContent);update();
 $('feedback').textContent='';
 wheel.classList.add('shuffling');control.disabled=true;
 order.forEach((b,i)=>positionLetter(b,i));
 shuffleTimer=setTimeout(()=>{wheel.classList.remove('shuffling');control.disabled=false;},420);
}
function pick(i){if($('wheel').classList.contains('shuffling'))return;if(!picked.includes(i)){$('feedback').textContent='';picked.push(i);update()}}
function update(){$('answer').textContent=picked.map(i=>letters[i]).join('')||'• • •';$('wheel').querySelectorAll('.letter').forEach(b=>b.classList.toggle('used',picked.includes(+b.dataset.i)))}
$('wheel').addEventListener('pointerdown',e=>{if(e.target.dataset.i!==undefined&&!$('wheel').classList.contains('shuffling')){drag=true;pick(+e.target.dataset.i);e.preventDefault()}});window.addEventListener('pointermove',e=>{if(drag){let b=document.elementFromPoint(e.clientX,e.clientY);if(b?.classList.contains('letter'))pick(+b.dataset.i)}});window.addEventListener('pointerup',()=>{if(drag){drag=false;let word=picked.map(i=>letters[i]).join('');if(entries.some(e=>!e.done&&e.w===word)&&!entries.some(e=>!e.done&&e.w!==word&&e.w.startsWith(word)))check()}});window.addEventListener('pointercancel',()=>drag=false);
function renderBonus(){ $('bonus').textContent=`🎁 Bonus words: ${bonusWords.size}`; $('bonusList').textContent=[...bonusWords].sort().join(' • ')||'No bonus words yet. Keep exploring!'; }
function feedback(message,kind){$('feedback').textContent=message;$('feedback').dataset.kind=kind;}
function check(){
 let word=picked.map(i=>letters[i]).join('');
 if(!word){feedback('Choose some letters first!','try');return;}
 let e=entries.find(e=>e.w===word&&!e.done);
 if(e){e.done=true;awardPoints(wordPoints[word.length]||0);selected=-1;seen.add(e.w);let n=entries.findIndex(x=>!x.done);if(n>=0){render();feedback('Maith thú! Word found!','good');}else{render();feedback('🎉 Crossword complete!','good');}}
 else if(entries.some(e=>e.w===word&&e.done)||bonusWords.has(word)){feedback('You already found that word!','try');}
 else if((typeof BONUS_DICTIONARY !== 'undefined' && BONUS_DICTIONARY.has(word))||config.bank.some(w=>w.toUpperCase()===word)){bonusWords.add(word);awardPoints(5);renderBonus();feedback('⭐ Brilliant! Bonus word: '+word,'good');}
 else {feedback('Not quite. Try another word!','try');}
 picked=[];update();
}
$('bonus').onclick=()=>{renderBonus();$('bonusDialog').showModal();};
// Click/tap mode: each tap adds a letter; dragging also works.
let wheel=$('wheel'); // Override pointer handling for taps: preserve selection between gestures.
wheel.addEventListener('pointerdown',e=>{},true);
$('clear').onclick=()=>{picked=[];update()};$('check').onclick=check;function targetWord(){return entries[selected]||entries.find(e=>!e.done)||entries[0]}
$('hint').onclick=()=>{let e=targetWord();if(!e||e.done)e=entries.find(e=>!e.done);if(!e)return;let v=[...e.w].map((_,i)=>cells.get(key(...coords(e,i)))).find(v=>!v.show&&!v.ids.some(i=>entries[i].done));if(v)v.show=true;render()};
function updateProgression(){const remaining=entries.filter(e=>!e.done).length;const complete=entries.length>0&&remaining===0;$('next').disabled=!complete;$('next').textContent=complete?'Next puzzle →':`${remaining} word${remaining===1?'':'s'} remaining`;if(complete)$('message').textContent='🎉 Fantastic work! You unlocked the next puzzle!';}
$('next').onclick=()=>{if(entries.length&&entries.every(e=>e.done))start()};
let activeTheme='woodland', playing=false, generalBank=config.bank, customBanks={};
try{customBanks=JSON.parse(localStorage.getItem('claire-theme-banks')||'{}')}catch{}
function bankFor(id){return id==='woodland'?generalBank:(customBanks[id]||THEMES[id].words)}
function home(){$("scoreboard").hidden=true;playing=false;document.body.dataset.theme='woodland';document.body.classList.add('welcome-mode');$('welcome').hidden=false;document.querySelector('main').hidden=true;$('homeButton').hidden=true;$('themeTitle').hidden=true;}
function enter(id){resetScore();$("scoreboard").hidden=false;activeTheme=id;config.bank=bankFor(id);seen.clear();level=0;playing=true;document.body.dataset.theme=id;document.body.classList.remove('welcome-mode');$('welcome').hidden=true;document.querySelector('main').hidden=false;$('homeButton').hidden=false;$('themeTitle').hidden=false;$('themeTitle').textContent=THEMES[id].title+' • '+THEMES[id].label;start();}
for(const [id,t] of Object.entries(THEMES)){let b=document.createElement('button');b.className='theme-card';let img=document.createElement('img');img.src='assets/themes/'+id+'-card.jpg';img.alt='';let title=document.createElement('strong');title.textContent=t.title;let sub=document.createElement('span');sub.textContent=t.label;b.append(img,title,sub);b.onclick=()=>enter(id);$('themeCards').append(b)}
$('homeButton').onclick=home;
$('settings').onclick=()=>{let id=playing?activeTheme:'woodland';$('editTheme').textContent=THEMES[id].title;$('bank').value=bankFor(id).join('\n');$('count').value=config.count;$('reveal').value=config.revealCount;$('percent').value=config.revealCount;$('error').textContent='';$('teacher').showModal()};
$('reveal').oninput=()=> $('percent').value=$('reveal').value;
$('save').onclick=()=>{let id=playing?activeTheme:'woodland';let bank=[...new Set($('bank').value.toLowerCase().split(/[\s,;]+/).filter(w=>/^[a-z]{2,}$/.test(w)))];if(crosswordBank(bank).length<Number($('count').value)){$('error').textContent='Enter enough eligible crossword words (2–6 letters, no plurals). Longer words and plurals can still be bonus words.';return}if(id==='woodland')generalBank=bank;else customBanks[id]=bank;config={bank,count:+$('count').value,revealCount:+$('reveal').value};try{localStorage.setItem('claire-settings',JSON.stringify({...config,bank:generalBank}));localStorage.setItem('claire-theme-banks',JSON.stringify(customBanks))}catch{}$('teacher').close();if(playing)enter(id);};home();
