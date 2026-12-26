'use strict';
const T=Tarot,$=id=>document.getElementById(id),el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const store={get(k,f){try{return JSON.parse(localStorage.getItem('nunuTarot:'+k))??f}catch{return f}},set(k,v){try{localStorage.setItem('nunuTarot:'+k,JSON.stringify(v));return true}catch{return false}}};
let custom=store.get('custom',[]).filter(T.validSpread),history=store.get('history',[]),state,selected=0,move=false,undo=[],editId=null,editSlots=[],broadcast=false,shuffling=false,shuffleTimer=null,shuffleElapsed=0,animating=false,flipSet=new Set(),lastTap=-1,lastTapTime=0;
const prefs={help:true,meaning:true,sound:true,anim:true,reversed:true,time:10};
const savedPrefs=store.get('prefs',{});
for(const k of Object.keys(prefs))if(typeof savedPrefs[k]===typeof prefs[k])prefs[k]=savedPrefs[k];
const meaning=c=>TAROT_MEANINGS[c.id]?.[c.rev?1:0]||'';
const all=()=>[...T.spreads,...custom];
function setStatus(s){$('status').textContent=s;if($('results').contains(document.activeElement))$('copyNote').textContent=s}
function savePoint(){undo.push({state:T.clone(state),selected});if(undo.length>100)undo.shift()}
function download(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
function populate(id){const s=$('spread');s.replaceChildren();for(const cat of [...new Set(all().map(x=>x.cat))]){const g=el('optgroup');g.label=cat;all().filter(v=>v.cat===cat).forEach(v=>{const o=el('option','',v.name);o.value=v.id;g.append(o)});s.append(g)}s.value=id||'free'}
function start(id,keepTopic=false){$('copyNote').textContent='';$('roleEdit').open=false;const sp=T.clone(all().find(s=>s.id===id)||T.spreads[0]);state={sp,choiceLock:true,choiceMode:'blind',reversed:prefs.reversed,deck:T.fresh(prefs.reversed),cards:sp.slots.map(()=>null),shuffles:1,topic:keepTopic?$('topic').value:'',choice:null,options:['','']};$('topic').value=state.topic;$('optionA').value='';$('optionB').value='';$('spread').value=sp.id;selected=0;move=false;undo=[];lastTap=-1;lastTapTime=0;if(sp.id==='months'){const d=new Date();$('startMonth').value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');updateMonths();}$('choiceMode').value='blind';$('template').replaceChildren();for(const [i,t] of (sp.templates||[]).entries()){const o=el('option','',t.name);o.value=i;$('template').append(o)}if(sp.templates){$('template').value='0';sp.templates[0].roles.forEach((r,i)=>sp.slots[i].role=r)}$('position').value=1;refreshExamples();render();setStatus('山札をシャッフルしました。カードを引いてください')}
function slotRow(p){return p.choiceRow??p.y}
function permitted(i,s=state){return !!s.sp.slots[i]&&(!s.sp.choice||s.choice===null||slotRow(s.sp.slots[i])===s.choice)}
function blank(){return state.cards.findIndex((c,i)=>!c&&permitted(i))}
function visibleIndices(s){return s.sp.slots.map((p,i)=>i).filter(i=>permitted(i,s))}
function rowName(i){return i===0?'上段':'下段'}
function selectionText(s){return s.sp.choice&&s.choice!==null?'選択した未来：'+rowName(s.choice)+(s.options?.[s.choice]?'（'+s.options[s.choice]+'）':'')+' ／ '+rowName(1-s.choice)+'は裏向き':''}
function choiceReady(){return state.choiceMode==='fixed'||!state.cards.some((c,i)=>!c&&state.sp.slots[i].y<2)}

function available(){return !shuffling&&!animating&&state.deck.length&&blank()>=0}
function role(i){return state.sp.slots[i].role||'役割未設定'}
function permitReveal(i){return !shuffling&&!animating&&(!state.sp.choice||state.choice!==null)&&(i===undefined||permitted(i))}
function catMarker(){const cat=el('span','cat-marker');cat.setAttribute('aria-hidden','true');cat.append(el('i','cat-tail'),el('i','cat-body'),el('i','cat-head'),el('i','cat-ear left'),el('i','cat-ear right'),el('i','cat-eye left'),el('i','cat-eye right'),el('i','cat-nose'),el('i','cat-paw left'),el('i','cat-paw right'),el('i','cat-bell'));return cat}
function updateMonths(){const v=$('startMonth').value;if(!v)return;const [y,m]=v.split('-').map(Number);state.sp.slots.forEach((p,i)=>{if(i<12){const d=new Date(y,m-1+i,1);p.role=d.getFullYear()+'年'+(d.getMonth()+1)+'月'}})}
function decorateBack(art){const decoration=el('div','back-decoration');decoration.setAttribute('aria-hidden','true');decoration.append(el('i','back-moon top'),el('i','back-stars top'),el('i','back-seal'),el('i','back-stars bottom'),el('i','back-moon bottom'));art.prepend(decoration);return art}
function updateCatHelp(){
 const c=state.cards[selected],hint=shuffling?'好きなところで止められます':move?'移動先を選んでください':!c?'黒猫のいる場所にカードを置きます。別の場所も選べます':!c.open?'カードを素早く2回押してもめくれます':'';
 $('catHelp').textContent=hint;$('catHelp').hidden=!hint||!prefs.help
}
function render(){
 $('copyNote').textContent='';
 const s=state.sp;state.choiceMode??='blind';$('templateBar').hidden=!s.templates;$('monthBar').hidden=s.id!=='months';$('choiceMode').disabled=state.cards.some(Boolean);$('selectedLabel').textContent='選択中：'+(selected+1)+'番 '+role(selected);$('catHelp').hidden=!prefs.help;updateCatHelp();$('spreadTitle').textContent=s.name;$('spreadType').textContent=s.cat;$('shownTopic').textContent=state.topic||'';$('spreadDesc').textContent=s.desc||'';$('remaining').textContent=state.deck.length;$('shuffleCount').textContent='混ぜた回数 '+state.shuffles+' 回（初回は自動）';$('position').max=state.deck.length||1;if(+$('position').value>state.deck.length)$('position').value=state.deck.length||1;
 $('progress').textContent=state.cards.filter(Boolean).length+' / '+s.slots.length+' 枚';$('choice').hidden=!s.choice||state.choice!==null;
 $('choiceSummary').textContent=selectionText(state);$('choiceSummary').classList.toggle('choice-confirmed',s.choice&&state.choice!==null);$('choiceHint').textContent=choiceReady()?'上段か下段を選択してください。選んだ段だけめくれます。':'上下のカードを伏せて配置してください。配置後、どちらかの段を選びます';$('revealAll').textContent=s.choice?'選択した段を全部めくる':'全部めくる';
 for(const id of ['draw','fan','drawAll','randomDraw','manual'])$(id).disabled=!available();
 $('quickDraw').disabled=!available();$('zoomSelected').disabled=!state.cards[selected]?.open;$('shuffle').disabled=!shuffling&&state.deck.length<2;$('shuffle').textContent=shuffling?'混ぜるのを止める':'混ぜる';document.body.classList.toggle('shuffling',shuffling);$('cut').disabled=state.deck.length<2;$('undo').disabled=!undo.length;$('revealAll').disabled=!permitReveal()||!state.cards.some((c,i)=>c&&!c.open&&permitted(i));$('toggleSelected').disabled=animating||!permitReveal(selected)||!state.cards[selected]||state.cards[selected].open;$('returnCard').disabled=shuffling||animating||!state.cards[selected]||!permitted(selected)||!!(s.choice&&state.choice!==null);$('moveMode').classList.toggle('primary',move);$('addSlot').disabled=s.slots.length>=78||!Array.from({length:12*s.cols},(_,i)=>i).some(i=>!s.slots.some(p=>p.x===i%s.cols&&p.y===Math.floor(i/s.cols)));$('removeSlot').disabled=s.slots.length<=1||!!state.cards[selected]||s.choice;
 const board=$('board');board.style.setProperty('--cols',s.cols);board.style.setProperty('--rows',s.rows);board.replaceChildren();const cells=new Map();
 s.slots.forEach((p,i)=>{
 const allowed=permitted(i),c=allowed?state.cards[i]:null,b=el('button','slot'+(selected===i&&allowed?' selected':'')+(!allowed?' row-locked':''));b.type='button';b.style.gridColumn=p.x+1;b.style.gridRow=p.y+1;b.dataset.index=i;b.setAttribute('aria-label',(i+1)+' '+role(i)+(c?.open?' '+T.byId[c.id].name:' 裏向き／空き枠'));
 if(p.turn===90){b.classList.add('horizontal');if(s.slots.some((q,j)=>j!==i&&q.x===p.x&&q.y===p.y)){b.classList.add('crossed')}}
 let art;
 if(!allowed){art=decorateBack(el('div','art back locked-art'));art.append(el('span','locked-label','未選択'))}else if(!c){art=el('div','art empty','＋')}
 else if(!c.open){art=decorateBack(el('div','art back'))}
 else{art=el('div','art');const im=el('img',c.rev?'rev':'');im.src=TAROT_IMAGES[T.byId[c.id].file];im.alt=T.byId[c.id].name;if(p.turn===90)im.style.transform='translate(-50%,-50%) rotate('+(c.rev?270:90)+'deg)';art.append(im)}
 const heading=el('span','slotlabel');heading.append(el('span','slotnumber',String(i+1)),el('span','slotrole',p.role||'役割未設定'));const frame=el('div','card-frame');if(allowed&&selected===i&&!flipSet.has(i))frame.append(catMarker());if(flipSet.has(i))art.classList.add('flipping');frame.append(art);b.append(heading,frame);
 if(c?.open)b.append(el('span','cardname',T.byId[c.id].name),el('span','orientation'+(c.rev?' rev':''),c.rev?'逆位置':'正位置'));if(c?.open&&prefs.meaning)b.append(el('span','keyword',meaning(c)));
 b.disabled=!allowed;b.draggable=allowed&&!!c&&!broadcast&&!shuffling&&!animating;b.addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain',String(i)));b.addEventListener('dragover',e=>e.preventDefault());b.addEventListener('drop',e=>{e.preventDefault();const j=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(j)&&j>=0&&j<state.cards.length&&j!==i&&state.cards[j])swap(j,i)});
 b.onclick=e=>{if(!permitted(i)||shuffling||animating)return;if(move){if(selected!==i){swap(selected,i);move=false;render()}else setStatus('移動先の枠を選んでください');return}const now=performance.now(),double=(e.detail>=2||(lastTap===i&&now-lastTapTime<550));lastTap=i;lastTapTime=now;selectSlot(i);if(double&&c&&!c.open){lastTap=-1;requestReveal(i)}};
 b.ondblclick=e=>{e.preventDefault();if(permitted(i)&&state.cards[i]&&!state.cards[i].open)requestReveal(i)};const hasOverlap=s.slots.some((q,j)=>j!==i&&q.x===p.x&&q.y===p.y);if(hasOverlap){const key=p.x+','+p.y;let cell=cells.get(key);if(!cell){cell=el('div','paired-cards');cell.style.gridColumn=p.x+1;cell.style.gridRow=p.y+1;cells.set(key,cell);board.append(cell)}cell.append(b)}else board.append(b)
 });
 const roles=$('roles');roles.replaceChildren();s.slots.forEach((p,i)=>{const row=el('div','roleitem'),inp=el('input');inp.value=p.role;inp.placeholder='役割名';inp.maxLength=60;inp.setAttribute('aria-label','カードの役割 '+(i+1));inp.onchange=()=>{if(!permitted(i))return;savePoint();p.role=inp.value;render()};const btn=el('button','','選択');btn.onclick=()=>{if(!permitted(i))return;selectSlot(i)};row.append(el('span','',i+1),inp,btn);roles.append(row)});
 const locked=shuffling||animating;document.querySelectorAll('#roles .roleitem').forEach((r,i)=>r.querySelectorAll('input,button').forEach(e=>e.disabled=locked||!permitted(i)));$('reversals').disabled=shuffling;$('shuffle').disabled=animating||(!shuffling&&state.deck.length<2);
 for(const id of ['spread','newReading','guideCurrent','goGuide','goEditor','goHistory','goSettings','cut','undo','moveMode','addSlot','removeSlot','revealAll','toggleSelected','returnCard','template','startMonth','chooseTop','chooseBottom','choiceMode','manual','fan','draw','drawAll','randomDraw','quickDraw','save','png','copy','copyAI','resultPreview','zoomSelected'])if(locked)$(id).disabled=true;else if(['spread','newReading','guideCurrent','goGuide','goEditor','goHistory','goSettings','template','startMonth','chooseTop','chooseBottom','save','png','copy','copyAI','resultPreview'].includes(id))$(id).disabled=false;
 if(s.choice&&state.choice===null){$('chooseTop').disabled=locked||!choiceReady()||!s.slots.some(p=>slotRow(p)===0);$('chooseBottom').disabled=locked||!choiceReady()||!s.slots.some(p=>slotRow(p)===1)}else if(s.choice){$('chooseTop').disabled=true;$('chooseBottom').disabled=true}
 refreshSelection();
}
function refreshSelection(){const c=state.cards[selected];$('selectedLabel').textContent='選択中：'+(selected+1)+'番 '+role(selected);$('toggleSelected').disabled=!c||c.open||shuffling||animating||(!permitReveal(selected)&&!(state.sp.choice&&state.choice===null&&choiceReady()));$('zoomSelected').disabled=shuffling||animating||!permitted(selected)||!c?.open;$('returnCard').disabled=shuffling||animating||!permitted(selected)||!c||!!(state.sp.choice&&state.choice!==null);$('removeSlot').disabled=state.sp.slots.length<=1||!!c||state.sp.choice||shuffling||animating;syncActions()}
function selectSlot(i){if(!permitted(i))return;selected=i;document.querySelectorAll('#board .slot').forEach(b=>{const j=Number(b.dataset.index);b.classList.toggle('selected',j===i);b.querySelector('.cat-marker')?.remove();if(j===i)b.querySelector('.card-frame').prepend(catMarker())});refreshSelection();updateCatHelp();setStatus(state.cards[i]?(state.cards[i].open?'めくったカードを選択しました':'もう一度素早く押すか、「このカードをめくる」でめくれます'):'この空き枠にカードを引けます')}
function requestReveal(i){if(!permitted(i)||!state.cards[i]||state.cards[i].open||shuffling||animating)return;if(state.sp.choice&&state.choice===null){if(!choose(slotRow(state.sp.slots[i]),i))return}reveal([i])}
function swap(a,b){if(a===b||shuffling||animating||!permitted(a)||!permitted(b))return;savePoint();[state.cards[a],state.cards[b]]=[state.cards[b],state.cards[a]];selected=b;render();setStatus('カードを移動しました')}
function target(){return permitted(selected)&&!state.cards[selected]?selected:blank()}
function place(c,i){state.cards[i]={...c,open:false};selected=blank()>=0?blank():i}
function drawAt(n){if(!available())return;const i=target();if(!Number.isInteger(n)||n<1||n>state.deck.length){setStatus('1〜'+state.deck.length+' の整数を指定してください');return}savePoint();place(T.draw(state.deck,n),i);render();setStatus('山札の上から '+n+' 枚目を引きました')}
function choose(i,first=null){if(!state.sp.choice||state.choice!==null||![0,1].includes(i)||shuffling||animating)return false;if(!state.sp.slots.some(p=>slotRow(p)===i))return false;if(!choiceReady()){setStatus('先に上下のカードを裏向きで引いてください');return false}state.options=[$('optionA').value.trim(),$('optionB').value.trim()];state.choice=i;undo=[];move=false;selected=first??state.sp.slots.findIndex(p=>slotRow(p)===i);if(selected<0)selected=0;lastTap=-1;render();setStatus(rowName(i)+'を確定しました。反対側はロック済みです');return true}
function modal(title){$('modalTitle').textContent=title;$('modalBody').replaceChildren();if(!$('modal').open)$('modal').showModal();return $('modalBody')}
function closeModal(){if($('modal').open)$('modal').close();$('modalClose').disabled=false}
function view(name){if(broadcast)toggleBroadcast();$('share').hidden=name!=='table';for(const v of ['table','guide','editor','history','settings']){$(v+'View').hidden=v!==name;$('go'+v[0].toUpperCase()+v.slice(1)).classList.toggle('active',v===name)}if(name==='history')renderHistory();if(name==='guide'){$('question').value=state.topic;renderGuide()}window.scrollTo(0,0);if(name==='editor')renderEditor()}
function toggleBroadcast(){broadcast=!broadcast;document.body.classList.toggle('broadcast',broadcast);$('share').textContent=broadcast?'操作画面に戻る':'配信表示';if(broadcast){$('goGuide').classList.remove('active');$('goTable').classList.add('active');['guide','editor','history','settings'].forEach(v=>$(v+'View').hidden=true);$('tableView').hidden=false;}render()}
$('goGuide').onclick=()=>view('guide');$('goSettings').onclick=()=>view('settings');$('guideCurrent').onclick=()=>showGuide(state.sp);$('goTable').onclick=()=>view('table');$('goEditor').onclick=()=>view('editor');$('goHistory').onclick=()=>view('history');$('share').onclick=toggleBroadcast;
$('topic').oninput=()=>{state.topic=$('topic').value;$('shownTopic').textContent=state.topic||'';$('shownTopic').hidden=!state.topic};
$('spread').onchange=()=>{const id=$('spread').value;if(state.cards.some(Boolean)&&!confirm('現在の占いを終了し、占い方を変更しますか？')){$('spread').value=state.sp.id;return}start(id,true)};
$('newReading').onclick=()=>{if(!state.cards.some(Boolean)||confirm('今のカードを山札に戻して、最初から始めますか？')){start('free');theme=-1;$('question').value='';view('guide')}};
$('position').onkeydown=e=>{if(e.key==='Enter')drawAt(+$('position').value)};
$('draw').onclick=()=>drawAt(+$('position').value);
$('shuffle').onclick=()=>shuffling?stopShuffle():startShuffle();
let audioCtx;function sound(kind){if(!prefs.sound)return;try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume();const duration=kind==='shuffle'?.14:.075,n=Math.floor(audioCtx.sampleRate*duration),buf=audioCtx.createBuffer(1,n,audioCtx.sampleRate),data=buf.getChannelData(0);for(let i=0;i<n;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/n,2)*.24;const src=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),gain=audioCtx.createGain();src.buffer=buf;filter.type='highpass';filter.frequency.value=kind==='shuffle'?750:1200;gain.gain.value=.28;src.connect(filter);filter.connect(gain);gain.connect(audioCtx.destination);src.start()}catch{}}
function startShuffle(){if(shuffling||animating||state.deck.length<2)return;savePoint();shuffling=true;shuffleElapsed=0;state.shuffles++;T.shuffle(state.deck,state.reversed);sound('shuffle');render();setStatus('山札をシャッフルしています');shuffleTimer=setInterval(()=>{shuffleElapsed++;if(state.deck.length>1)T.shuffle(state.deck,state.reversed);sound('shuffle');render();if(prefs.time>0&&shuffleElapsed>=prefs.time||state.deck.length===0)stopShuffle()},1000)}
function stopShuffle(){if(!shuffling)return;clearInterval(shuffleTimer);shuffleTimer=null;shuffling=false;T.shuffle(state.deck,state.reversed);render();setStatus('シャッフルを停止しました')}
$('cut').onclick=()=>{const n=+$('position').value;if(!Number.isInteger(n)||n<1||n>state.deck.length){setStatus('正しい位置を指定してください');return}savePoint();T.cut(state.deck,n);render();setStatus(n+' 枚目が山札の先頭になりました')};
$('drawAll').onclick=()=>{if(!available())return;savePoint();while(available())place(T.draw(state.deck,1),target());render();setStatus('空き枠に裏向きでカードを配置しました')};
$('randomDraw').onclick=()=>{if(!available())return;const n=T.rand(state.deck.length)+1;drawAt(n);setStatus('ランダムに引きました：山札の '+n+' 枚目を引きました')};
$('fan').onclick=()=>{const body=modal('裏向きのカードから選ぶ'),g=el('div','fan-grid'),notice=el('p','muted','カードを選んでから引くボタンを押してください'),confirmDraw=el('button','primary','選んだカードを引く');let picked=-1;confirmDraw.disabled=true;state.deck.forEach((_,i)=>{const b=el('button','fan-pick');const art=decorateBack(el('div','art back'));b.append(art,el('small','',i+1));b.onclick=()=>{picked=i;g.querySelectorAll('button').forEach(x=>{x.classList.remove('fan-selected');x.querySelector('.cat-marker')?.remove()});b.classList.add('fan-selected');b.append(catMarker());notice.textContent='選択中：山札の上から '+(i+1)+' 枚目';confirmDraw.disabled=false};g.append(b)});confirmDraw.onclick=()=>{if(picked>=0){drawAt(picked+1);closeModal()}};body.append(notice,confirmDraw,g)};
$('manual').onclick=()=>{const body=modal('実物カードを入力'),s=el('select'),r=el('select');T.cards.filter(c=>state.deck.some(d=>d.id===c.id)).forEach(c=>{const o=el('option','',c.name);o.value=c.id;s.append(o)});for(const [v,n] of [['0','正位置'],['1','逆位置']]){const o=el('option','',n);o.value=v;r.append(o)}const b=el('button','primary','登録（裏向き）');b.onclick=()=>{if(!available())return;const i=state.deck.findIndex(c=>c.id===s.value);if(i<0)return;savePoint();const c=T.draw(state.deck,i+1);c.rev=r.value==='1';place(c,target());closeModal();render();setStatus('実物カードを登録しました')};body.append(s,r,b)};
$('undo').onclick=()=>{const old=undo.pop();if(!old)return;if(state.sp.choice&&state.choice!==null&&old.state.choice!==state.choice)return;state=old.state;selected=old.selected;$('topic').value=state.topic;$('optionA').value=state.options[0];$('optionB').value=state.options[1];$('choiceMode').value=state.choiceMode||'blind';render();setStatus('直前の操作を戻しました')};
$('choiceMode').onchange=()=>{state.choiceMode=$('choiceMode').value;render()};$('chooseTop').onclick=()=>choose(0);$('chooseBottom').onclick=()=>choose(1);$('optionA').oninput=()=>state.options[0]=$('optionA').value;$('optionB').oninput=()=>state.options[1]=$('optionB').value;
function reveal(indices){if(!permitReveal()||animating)return;indices=indices.filter(i=>permitted(i)&&state.cards[i]&&!state.cards[i].open);if(!indices.length)return;savePoint();animating=true;flipSet=new Set(indices);render();sound('flip');const finish=()=>{for(const i of indices)if(permitted(i)&&state.cards[i])state.cards[i].open=true;flipSet.clear();animating=false;render();if(prefs.anim)for(const i of indices)document.querySelector('#board .slot[data-index="'+i+'"]')?.querySelector('.art')?.classList.add('flip-in');setStatus(indices.length===1?'カードをめくりました':'カードをめくりました（'+indices.length+'枚）')};if(prefs.anim)setTimeout(finish,380);else finish()}
$('revealAll').onclick=()=>reveal(state.cards.map((c,i)=>c&&!c.open?i:-1).filter(i=>i>=0));
$('toggleSelected').onclick=()=>requestReveal(selected);
$('returnCard').onclick=()=>{const c=state.cards[selected];if(!c||!permitted(selected)||(state.sp.choice&&state.choice!==null)||!confirm(c.open?'めくったカードを山札に戻しますか？ 引き直しになります。':'選択カードを山札に戻しますか？'))return;savePoint();state.deck.splice(T.rand(state.deck.length+1),0,{id:c.id,rev:c.rev});state.cards[selected]=null;render();setStatus('カードを山札へ戻しました')};
$('moveMode').onclick=()=>{move=!move;render();setStatus(move?'選択中の枠から移動先を選択してください':'カード移動を解除しました')};
$('addSlot').onclick=()=>{if(state.sp.slots.length>=78)return;const s=state.sp;let x,y;outer:for(y=0;y<12;y++)for(x=0;x<s.cols;x++){if(!s.slots.some(p=>p.x===x&&p.y===y))break outer}if(y>=12){setStatus('最大配置数です');return}savePoint();s.rows=Math.max(s.rows,y+1);s.slots.push({x,y,role:'補足：'+role(selected),turn:0,...(s.choice?{choiceRow:s.choice??slotRow(s.slots[selected])}:{})});state.cards.push(null);selected=state.cards.length-1;render();setStatus('空き枠を追加しました。ここに1枚引けます')};
$('quickDraw').onclick=()=>drawAt(1);
$('zoomSelected').onclick=()=>{const c=state.cards[selected];if(!c?.open||!permitted(selected))return;const body=modal(T.byId[c.id].name+' ／ '+(c.rev?'逆位置':'正位置'));const im=el('img','zoomcard');im.src=TAROT_IMAGES[T.byId[c.id].file];im.alt=T.byId[c.id].name;if(c.rev)im.style.transform='rotate(180deg)';body.append(im,el('p','zoomMeaning',meaning(c)),el('p','muted','代表的な象徴です。質問や位置によって解釈は変わります'))};
$('removeSlot').onclick=()=>{if(state.sp.slots.length<=1||state.cards[selected]||state.sp.choice)return;savePoint();state.sp.slots.splice(selected,1);state.cards.splice(selected,1);selected=Math.min(selected,state.cards.length-1);state.sp.rows=Math.max(...state.sp.slots.map(p=>p.y))+1;render();setStatus('空き枠を削除しました')};
$('modalClose').onclick=closeModal;
function result(s=state){const lines=['【愚者ぬぬの占い屋さん】','質問：'+(s.topic||'未設定'),'占い方：'+s.sp.name];if(s.sp.desc)lines.push('読み方：'+s.sp.desc);if(s.sp.choice&&s.choice!==null)lines.push(selectionText(s));lines.push('');s.sp.slots.forEach((p,i)=>{if(!permitted(i,s))return;const c=s.cards[i];lines.push((i+1)+'. '+(p.role||'役割未設定')+'（'+(p.y+1)+'段目・'+(p.x+1)+'列目'+(p.turn===90?'・横向き':'')+'）: '+(!c?'まだ引いていません':!c.open?'まだめくっていません':T.byId[c.id].name+'（'+(c.rev?'逆位置':'正位置')+'）｜意味：'+meaning(c)))});return lines.join('\n')}
function showResult(s=state,override=null){const body=modal('占いの結果'),area=el('textarea');area.value=override??result(s);area.readOnly=true;const b=el('button','primary','テキストを選択');b.onclick=()=>{area.focus();area.select()};body.append(area,b);return area}
async function copy(s=state,override=null){
 const note=override?'コピーしました。いつものAIを開いて貼り付けてください':'結果をコピーしました';
 try{await navigator.clipboard.writeText(override??result(s))}
 catch{const a=showResult(s,override);a.focus();a.select();let done=false;try{done=document.execCommand('copy')}catch{}if(!done){$('modalTitle').textContent='選択した文章を手動でコピーしてください';return}closeModal()}
 $('copyNote').textContent=note;setStatus(note)
}
$('copy').onclick=()=>copy();$('resultPreview').onclick=()=>showResult();
async function png(s=state){
 const canvas=el('canvas'),cols=Math.min(6,s.sp.cols),cw=230,ch=405,margin=28,top=180,indices=visibleIndices(s),layout=indices.map((_,j)=>({x:j%cols,y:Math.floor(j/cols)})),rows=Math.ceil(layout.length/cols);
 canvas.width=margin*2+cw*cols;canvas.height=top+rows*ch+60;const ctx=canvas.getContext('2d');ctx.fillStyle='#21152e';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#c8aa73';ctx.lineWidth=2;ctx.strokeRect(10,10,canvas.width-20,canvas.height-20);ctx.textAlign='center';const font='sans-serif';function txt(t,x,y,size,color,max){ctx.font=size+'px '+font;ctx.fillStyle=color;ctx.fillText(t,x,y,max)}
 txt('愚者ぬぬの占い屋さん',canvas.width/2,44,25,'#d6b67e',canvas.width-35);txt(s.sp.name,canvas.width/2,83,30,'#f4e5c9',canvas.width-35);txt('質問：'+(s.topic||'未設定'),canvas.width/2,116,20,'#eee3ef',canvas.width-35);if(s.sp.choice&&s.choice!==null)txt(selectionText(s),canvas.width/2,147,18,'#dcc18d',canvas.width-35);
 for(let j=0;j<indices.length;j++){const i=indices[j],c=s.cards[i],p=s.sp.slots[i],l=layout[j],x=margin+l.x*cw+cw/2,y=top+l.y*ch;txt((i+1)+' '+(p.role||'役割未設定'),x,y+14,21,'#f4e5c9',cw-10);txt((p.y+1)+'段 '+(p.x+1)+'列',x,y+34,13,'#bba9c4',cw-10);if(c?.open){const im=new Image();im.src=TAROT_IMAGES[T.byId[c.id].file];await im.decode();const h=236,w=h*im.width/im.height;ctx.save();ctx.translate(x,y+45+h/2);if(c.rev)ctx.rotate(Math.PI);ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();txt(T.byId[c.id].name,x,y+306,19,'#f4e5c9',cw-10);txt(c.rev?'逆位置':'正位置',x,y+330,17,c.rev?'#ecaac9':'#d8ba82',cw-10);const words=meaning(c).split('・');let line='',yy=y+352;for(const w of words){if((line+'・'+w).length>15&&line){txt(line,x,yy,15,'#e1cde8',cw-10);yy+=18;line=w}else line+=(line?'・':'')+w}if(line)txt(line,x,yy,15,'#e1cde8',cw-10);}else{ctx.strokeStyle='#a88ac5';ctx.strokeRect(x-67,y+45,134,236);txt(c?'まだめくっていません':'まだ引いていません',x,y+170,18,'#c8b5d8',cw-10)}}
 txt('カード配置・抽選結果 ／ 占いは別途',canvas.width/2,canvas.height-24,15,'#bba9c4',canvas.width-30);canvas.toBlob(b=>{if(b)download(b,'占い結果_'+Date.now()+'.png')},'image/png')
}
$('png').onclick=()=>png().catch(e=>setStatus('画像保存に失敗しました：'+e.message));
$('save').onclick=()=>{if(!state.cards.some(Boolean)){setStatus('カードを引いてから保存してください');return}history.unshift({date:new Date().toISOString(),data:historySnapshot(state)});if(history.length>100)history.length=100;if(store.set('history',history))setStatus('過去の占いに保存しました');else setStatus('端末への保存ができませんでした')};
function historySnapshot(s){const snap=T.clone(s);snap.deck=[];snap.cards=snap.cards.map((c,i)=>c&&c.open&&permitted(i,snap)?c:c?{open:false,redacted:true}:null);return snap}
function renderHistory(){const list=$('historyList');list.replaceChildren();if(!history.length){list.append(el('p','muted','過去の占いはまだありません'));return}history.forEach((h,i)=>{const row=el('div','listentry'),info=el('div'),actions=el('div','inline');info.append(el('p','',h.data.topic||''),el('small','',h.data.sp.name+' ／ '+new Date(h.date).toLocaleString('ja-JP')));for(const [n,f] of [['確認',()=>showResult(h.data)],['画像',()=>png(h.data)],['削除',()=>{if(confirm('この記録を削除しますか？')){history.splice(i,1);store.set('history',history);renderHistory()}}]]){const b=el('button','',n);b.onclick=f;actions.append(b)}row.append(info,actions);list.append(row)})}
function dimensions(){return [Math.max(1,Math.min(8,Math.round(+($('edCols').value)||1))),Math.max(1,Math.min(8,Math.round(+($('edRows').value)||1)))]}
function renderEditor(){const [cols,rows]=dimensions();editSlots=editSlots.filter(p=>p.x<cols&&p.y<rows);const g=$('editGrid');g.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';g.replaceChildren();for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const i=editSlots.findIndex(p=>p.x===x&&p.y===y),b=el('button',i>=0?'on':'',i>=0?String(i+1):'＋');b.onclick=()=>{if(i>=0)editSlots.splice(i,1);else editSlots.push({x,y,role:'',turn:0});renderEditor()};g.append(b)}const r=$('editRoles');r.replaceChildren();editSlots.forEach((p,i)=>{const row=el('div','roleitem'),inp=el('input');inp.value=p.role;inp.placeholder='役割';inp.maxLength=60;inp.oninput=()=>p.role=inp.value;const b=el('button','',p.turn?'横向き':'縦向き');b.onclick=()=>{p.turn=p.turn?0:90;renderEditor()};row.append(el('span','',i+1),inp,b);r.append(row)});const list=$('customList');list.replaceChildren();if(!custom.length)list.append(el('p','muted','まだ登録されていません'));custom.forEach(s=>{const row=el('div','listentry'),info=el('div'),a=el('div','inline');info.append(el('p','',s.name),el('small','',s.slots.length+' 枚'));for(const [n,f] of [['編集',()=>loadEdit(s,true)],['使う',()=>{if(state.cards.some(Boolean)&&!confirm('現在の占いを終了しますか？'))return;populate(s.id);start(s.id,true);view('table')}],['削除',()=>{if(confirm('この占い方を削除しますか？')){custom=custom.filter(c=>c.id!==s.id);store.set('custom',custom);populate(state.sp.id);if(editId===s.id)clearEdit();renderEditor()}}]]){const b=el('button','',n);b.onclick=f;a.append(b)}row.append(info,a);list.append(row)})}
function loadEdit(s,keep=false){editId=keep?s.id:null;$('edName').value=s.name+(keep?'':'（コピー）');$('edDesc').value=s.desc||'';$('edPurpose').value=s.purpose||'';$('edExamples').value=s.examples||'';$('edHow').value=s.how||'';$('edAI').value=s.ai||'';$('edCols').value=s.cols;$('edRows').value=Math.min(8,s.rows);$('edChoice').checked=!!s.choice;editSlots=T.clone(s.slots);renderEditor()}
function clearEdit(){editId=null;$('edName').value='';$('edDesc').value='';for(const id of ['edPurpose','edExamples','edHow','edAI'])$(id).value='';$('edCols').value=5;$('edRows').value=2;$('edChoice').checked=false;editSlots=[];renderEditor()}
function editorValue(){const [cols,rows]=dimensions();return {id:editId||'custom-'+Date.now()+'-'+T.rand(10000),name:$('edName').value.trim(),cat:'自分の占い方',desc:$('edDesc').value,purpose:$('edPurpose').value,examples:$('edExamples').value,how:$('edHow').value,ai:$('edAI').value,cols,rows,choice:$('edChoice').checked,slots:T.clone(editSlots)}}
$('loadCurrent').onclick=()=>loadEdit(state.sp);$('edCols').onchange=$('edRows').onchange=renderEditor;$('edClear').onclick=clearEdit;
$('edSave').onclick=()=>{const s=editorValue();if(!T.validSpread(s)){alert('名称・カード枠を設定してください。上下選択は2段のみです');return}custom=custom.filter(c=>c.id!==s.id);custom.push(s);if(!store.set('custom',custom))alert('端末保存に失敗しました。JSONを保存してください');editId=s.id;populate(state.sp.id);renderEditor()};
$('edExport').onclick=()=>{const s=editorValue();if(!T.validSpread(s)){alert('有効な占い方を設定してください');return}download(new Blob([JSON.stringify(s,null,2)],{type:'application/json'}),'占い方.json')};
$('edImport').onchange=async e=>{try{const s=JSON.parse(await e.target.files[0].text());if(!T.validSpread(s)||s.rows>8)throw Error('無効な占い方データ');loadEdit({...s,name:s.name},false);$('edName').value=s.name}catch(e){alert('読み込み失敗：'+e.message)}finally{$('edImport').value=''}};
function startFromGuide(sp){
 if(state.cards.some(Boolean)&&!confirm('今のカードを山札に戻して、新しく占いますか？'))return;
 closeModal();$('topic').value=$('question').value.trim();populate(sp.id);start(sp.id,true);
 if(sp.templates&&theme>=0){$('template').value=String(themes[theme][2]);$('template').dispatchEvent(new Event('change'));undo=[];render()}
 view('table')
}
function guideContent(sp){const box=el('div','guide-content');box.append(el('p','guide-meta',sp.slots.length+'枚 ｜ '+sp.cat));const purpose=el('section','guide-section');purpose.append(el('h3','','どんな占い？'),el('p','',sp.purpose||sp.desc||'自由にカードの役割を設定して占います'));const examples=el('section','guide-section');examples.append(el('h3','','こんな質問におすすめ'));const list=el('ul','guide-examples');for(const example of (sp.examples||'気になることを自由に設定').split('／'))list.append(el('li','',example));examples.append(list);const g=el('div','guide-grid');g.style.gridTemplateColumns='repeat('+sp.cols+',minmax(0,1fr))';const guideCells=new Map();sp.slots.forEach((p,i)=>{const item=el('div','guide-slot');item.style.gridColumn=p.x+1;item.style.gridRow=p.y+1;item.append(el('b','',i+1),el('span','',p.role||'役割未設定'));if(p.turn)item.classList.add('guide-cross');if(sp.slots.some((q,j)=>j!==i&&q.x===p.x&&q.y===p.y)){const key=p.x+','+p.y;let cell=guideCells.get(key);if(!cell){cell=el('div','guide-pair');cell.style.gridColumn=p.x+1;cell.style.gridRow=p.y+1;guideCells.set(key,cell);g.append(cell)}cell.append(item)}else g.append(item)});const roles=el('section','guide-section');roles.append(el('h3','','カードの配置と役割'),g);const how=el('section','guide-section');how.append(el('h3','','読み方'),el('p','',sp.how||sp.desc||'各カードの意味を、カード上の役割に合わせて読みます。'));const steps=el('section','guide-section guide-steps');steps.append(el('h3','','操作の流れ'));const ol=el('ol');for(const step of [sp.templates?'占いのテーマを選び、占いたいことを入力する':'占いたいことを入力する','空き枠を選んで山札からカードを引く（または一括で引く）','カードを2回押してめくり、各役割に合わせて読む'])ol.append(el('li','',step));steps.append(ol);box.append(purpose,examples,roles,how,steps);const action=el('button','primary','この占い方で始める');if(!$('guideView').hidden)action.onclick=()=>startFromGuide(sp);else{action.textContent='占いに戻る';action.onclick=closeModal};box.append(action);return box}
function showGuide(sp){const body=modal(sp.name);body.append(guideContent(sp))}
const themes=[
 ['恋愛・人間関係',['resonance','five','diamond','three'],1,['気になる人ともっと仲良くなるには？','今の関係を良くするには？']],
 ['仕事',['five','three','horse','hex'],2,['仕事で今何を大切にすべき？','自分の強みを仕事に活かすには？']],
 ['自分自身',['soul','dig','mirror','five'],3,['今の自分が本当に求めているものは？','自分の強みを知りたい']],
 ['今後の運勢',['one','three','months','horo'],0,['今日のヒントは？','これからの1年はどんな年？']],
 ['迷っていること',['binary','two','hex','celtic'],0,['AとB、私に合うのはどちら？','今の悩みにどう向き合えばいい？']],
 ['自由に占う',['free','five','one'],4,['今の私に必要なことは？','今日のテーマは？']]
];
let theme=-1;
function preview(sp){
 const layout=el('div','preview');layout.setAttribute('aria-hidden','true');
 layout.style.gridTemplateColumns='repeat('+sp.cols+',1fr)';layout.style.gridTemplateRows='repeat('+sp.rows+',1fr)';
 layout.style.aspectRatio=String(sp.cols*.62/sp.rows);
 for(const p of sp.slots){const tile=el('i');tile.style.gridArea=(p.y+1)+' / '+(p.x+1);if(p.turn)tile.style.transform='rotate(90deg)';layout.append(tile)}
 return layout
}
function renderGuide(){
 const box=$('themes'),list=$('guideList'),example=$('examples');box.replaceChildren();list.replaceChildren();example.replaceChildren(new Option('質問の例から選ぶ',''));
 themes.forEach(([name],i)=>{const b=el('button','',name);b.setAttribute('aria-pressed',theme===i);b.onclick=()=>{if(themes.some(t=>t[3].includes($('question').value)))$('question').value='';theme=i;renderGuide()};box.append(b)});
 const t=themes[theme];
 for(const q of (t?t[3]:themes.map(t=>t[3][0])))example.append(new Option(q,q));
 example.onchange=()=>{if(example.value)$('question').value=example.value;example.value=''};
 $('listTitle').textContent=t?'おすすめの占い方':'占い方を選ぶ';
 $('allMethods').hidden=!t;$('allMethods').onclick=()=>{theme=-1;renderGuide()};
 const ordered=['one','three','five','soul','dig','resonance','mirror','months','two','binary','diamond','hex','horse','celtic','horo','free'];
 const items=[...(t?t[1]:ordered).map(id=>T.spreads.find(sp=>sp.id===id)),...(!t||theme===5?custom:[])].filter(Boolean);
 for(const sp of items){
 const card=el('article','method'),fig=el('div','figure'),info=el('div','info'),buttons=el('div','methodbuttons');
 fig.append(preview(sp));info.append(el('small','',sp.slots.length+'枚'),el('h3','',sp.name),el('p','',sp.purpose||sp.desc||'自分で作った占い方'));
 const use=el('button','primary','これで占う'),more=el('button','quiet','詳しく見る');
 use.onclick=()=>startFromGuide(sp);more.onclick=()=>showGuide(sp);
 buttons.append(use,more);info.append(buttons);card.append(fig,info);list.append(card)
 }
}
function alignRoles(){
 const board=$('board');if(!board.clientWidth)return;
 const rows=new Map();
 for(const b of board.querySelectorAll('.slot')){
 const h=b.querySelector('.slotlabel');h.style.removeProperty('--roleHeight');
 const row=state.sp.slots[Number(b.dataset.index)].y;
 if(!rows.has(row))rows.set(row,[]);rows.get(row).push(h)
 }
 for(const group of rows.values()){
 const height=Math.ceil(Math.max(...group.map(h=>h.getBoundingClientRect().height)));
 group.forEach(h=>h.style.setProperty('--roleHeight',height+'px'))
 }
}
if(window.ResizeObserver)new ResizeObserver(alignRoles).observe($('board'));else window.addEventListener('resize',alignRoles);
function syncActions(){
 $('counts').textContent='山札の残り '+state.deck.length+' / 78 枚　｜　混ぜた回数 '+state.shuffles+' 回';
 requestAnimationFrame(alignRoles);
 const c=state.cards[selected],ready=state.cards.some((v,i)=>v?.open&&permitted(i)),done=visibleIndices(state).every(i=>state.cards[i]?.open);
 $('mainDraw').hidden=!!c;$('mainDraw').disabled=!available();$('toggleSelected').hidden=!c||c.open;$('zoomSelected').hidden=!c?.open;
 $('revealAll').hidden=!state.cards.some((v,i)=>v&&!v.open&&permitted(i));
 $('results').hidden=$('toResult').hidden=!ready;$('toResult').classList.toggle('primary',done);
 $('toResult').disabled=$('share').disabled=$('goTable').disabled=shuffling||animating;
 $('progress').textContent=state.cards.filter(Boolean).length+' / '+state.cards.length+' 枚';
 $('shownTopic').hidden=!state.topic;
 if(!ready)$('copyNote').textContent='';
 updateCatHelp()
}
$('mainDraw').onclick=()=>drawAt(1);
$('toResult').onclick=()=>{$('results').focus();$('results').scrollIntoView({block:'center'})};
const themeExamples={'総合':['これからの運勢は？','今の私に必要なことは？'],'恋愛・人間関係':['気になる人との今後の関係は？','もっと仲良くなるには？','人間関係の悩みを改善するには？'],'仕事':['仕事で今何を大切にすべき？','これからの仕事の可能性は？'],'自己分析':['今の自分が本当に求めているものは？','自分の強みをどう活かせる？']};
function refreshExamples(){const sel=$('topicExample'),template=state.sp.templates?.[Number($('template').value)],examples=themeExamples[template?.name]||(state.sp.examples||'今の自分に必要なメッセージは？').split('／');sel.replaceChildren();const opt=el('option','','例文を選ぶ（任意）');opt.value='';sel.append(opt);for(const t of examples){const o=el('option','',t);o.value=t;sel.append(o)}$('topic').placeholder=examples[0]||'何について占いますか？'}
$('topicExample').onchange=()=>{if(!$('topicExample').value)return;$('topic').value=$('topicExample').value;$('topic').dispatchEvent(new Event('input'));$('topicExample').value=''};
$('template').onchange=()=>{refreshExamples();const t=state.sp.templates?.[Number($('template').value)];if($('template').value===''||!t)return;savePoint();t.roles.forEach((r,i)=>{if(state.sp.slots[i])state.sp.slots[i].role=r});render()};
$('startMonth').onchange=()=>{savePoint();updateMonths();render()};
function aiText(s=state){
 const detail={special:'各カードを順番に解説し、最後に全体をまとめてください',simple:'各カードの要点と全体の流れを短くまとめてください',detail:'一枚ずつ、絵柄の象徴、役割に沿った意味、他のカードとのつながりを詳しく説明し、全体をまとめてください'};
 return [result(s),'','【AIへのお願い】','タロットの象徴を使って、初心者にも分かる日本語で読み解いてください。質問と各カードの役割を尊重し、まだ引いていないカードや伏せたカードは解釈しないでください。',s.sp.choice?'選んだ段だけを読んでください。':'',s.sp.ai||'',detail[$('aiStyle').value],$('tone').selectedIndex?$('tone').value+'伝えてください。':'','未来や性格、相手の気持ちは断定せず、最後に具体的なアドバイスをお願いします。医療・法律・金銭などの重要な判断は占いだけで決めないようにしてください。'].filter(Boolean).join('\n')
}
$('copyAI').onclick=()=>copy(state,aiText());
const prefFields={help:'helpSetting',meaning:'meaningSetting',sound:'soundSetting',anim:'animSetting',reversed:'reversals',time:'shuffleTime'};
function initPrefs(){
 for(const [k,id] of Object.entries(prefFields)){
 const field=$(id),check=field.type==='checkbox';
 if(check)field.checked=prefs[k];else field.value=prefs[k];
 field.onchange=()=>{prefs[k]=check?field.checked:Math.max(0,Math.min(120,Math.round(+field.value||0)));if(!check)field.value=prefs[k];store.set('prefs',prefs);document.body.classList.toggle('no-anim',!prefs.anim);render()}
 }
 document.body.classList.toggle('no-anim',!prefs.anim)
}
$('backup').onclick=()=>download(new Blob([JSON.stringify({custom,history:history.map(h=>({...h,data:historySnapshot(h.data)})),prefs},null,2)],{type:'application/json'}),'タロット_バックアップ.json');
$('restore').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(!Array.isArray(d.custom)||!d.custom.every(T.validSpread)||!Array.isArray(d.history)||!d.history.every(h=>h?.data&&T.validSpread({...h.data.sp,choice:false})&&Array.isArray(h.data.cards)&&h.data.cards.every(c=>!c||T.byId[c.id]||(c.redacted===true&&!c.open))))throw Error('形式が違います');if(!confirm('このブラウザの保存済み占い方・記録を置き換えますか？'))return;custom=d.custom;history=d.history;store.set('custom',custom);store.set('history',history);if(d.prefs&&typeof d.prefs==='object'){for(const k of ['help','meaning','sound','anim','reversed'])if(typeof d.prefs[k]==='boolean')prefs[k]=d.prefs[k];for(const [k,min,max] of [['time',0,120]])if(Number.isFinite(d.prefs[k]))prefs[k]=Math.max(min,Math.min(max,d.prefs[k]));store.set('prefs',prefs);initPrefs()}populate(state.sp.id);alert('読み込みました')}catch(e){alert('読み込み失敗：'+e.message)}finally{$('restore').value=''}};
document.querySelectorAll('.deck .back').forEach(decorateBack);initPrefs();populate('free');start('free');clearEdit();view('guide');
