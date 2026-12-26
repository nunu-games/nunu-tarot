(function(root){
'use strict';
const major=['愚者','魔術師','女教皇','女帝','皇帝','教皇','恋人','戦車','力','隠者','運命の輪','正義','吊るされた男','死神','節制','悪魔','塔','星','月','太陽','審判','世界'];
const files=['Fool','Magician','High_Priestess','Empress','Emperor','Hierophant','Lovers','Chariot','Strength','Hermit','Wheel_of_Fortune','Justice','Hanged_Man','Death','Temperance','Devil','Tower','Star','Moon','Sun','Judgement','World'];
const two=n=>String(n).padStart(2,'0');
const cards=major.map((name,i)=>({id:'m'+i,name,file:'RWS_Tarot_'+two(i)+'_'+files[i]+'.jpg'}));
for(const [suit,ja] of [['Wands','ワンド'],['Cups','カップ'],['Swords','ソード'],['Pents','ペンタクル']])for(let i=1;i<=14;i++)cards.push({id:suit+i,name:ja+'の'+(['エース',2,3,4,5,6,7,8,9,10,'ペイジ','ナイト','クイーン','キング'][i-1]),file:suit+two(i)+'.jpg'});
const byId=Object.fromEntries(cards.map(c=>[c.id,c]));
const clone=o=>JSON.parse(JSON.stringify(o));
function rand(n){if(!Number.isInteger(n)||n<1)throw Error('範囲エラー');if(root.crypto?.getRandomValues){const a=new Uint32Array(1),limit=4294967296-(4294967296%n);do{root.crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%n}return Math.floor(Math.random()*n)}
function shuffle(deck,reversed){for(let i=deck.length-1;i>0;i--){const j=rand(i+1);[deck[i],deck[j]]=[deck[j],deck[i]]}if(reversed)deck.forEach(c=>c.rev=!!rand(2));return deck}
function fresh(reversed=true){return shuffle(cards.map(c=>({id:c.id,rev:false})),reversed)}
function draw(deck,n){if(!Number.isInteger(n)||n<1||n>deck.length)return null;return deck.splice(n-1,1)[0]}
function cut(deck,n){if(!Number.isInteger(n)||n<1||n>deck.length)return false;deck.push(...deck.splice(0,n-1));return true}
const line=(id,name,cat,roles,cols=roles.length,desc='',choice=false)=>({id,name,cat,cols,rows:Math.ceil(roles.length/cols),desc,choice,slots:roles.map((role,i)=>({role,x:i%cols,y:Math.floor(i/cols),turn:0}))});
function shape(id,name,roles,cols,rows,coords,desc){return {id,name,cat:'伝統の占い方',cols,rows,desc,choice:false,slots:roles.map((role,i)=>({role,x:coords[i][0],y:coords[i][1],turn:coords[i][2]||0}))}}
const spreads=[
line('free','自由に占う','自由に占う',['','','','',''],5,'自由に枠を追加して鑑定できます'),
line('one','ワンオラクル','伝統の占い方',['メッセージ']),
line('two','ツーオラクル','伝統の占い方',['現状','対策']),
line('three','スリーカード','伝統の占い方',['過去','現在','未来']),
line('five','5枚引き','伝統の占い方',['','','','','']),
shape('diamond','ダイヤモンドクロス',['自分','相手','関係','今後'],3,3,[[1,0],[0,1],[2,1],[1,2]],'人間関係の読み解き（配置例）'),
shape('binary','二者択一法',['現状','Aの途中','Aの結果','Bの途中','Bの結果'],3,2,[[0,0],[1,0],[2,0],[1,1],[2,1]],'二つの道を比較'),
shape('hex','ヘキサグラム',['過去','現在','未来','対策','相手・周囲','自分の気持ち','最終結果'],5,3,[[2,0],[4,1],[2,2],[0,1],[1,0],[3,2],[2,1]],'7枚で状況を多角的に読み解く（配置例）'),
shape('horse','ホースシュー',['過去','現在','隠れた影響','障害','周囲','助言','結果'],7,3,[[0,0],[1,1],[2,2],[3,2],[4,2],[5,1],[6,0]],'状況の流れと対策'),
shape('celtic','ケルト十字',['現状','障害','潜在意識','過去','顕在意識','近未来','自分','周囲','希望・恐れ','結果'],5,4,[[1,1],[1,1,90],[1,3],[0,1],[1,0],[2,1],[4,3],[4,2],[4,1],[4,0]],'十字と右側の4枚で読み解く（重なりあり）'),
shape('horo','ホロスコープ',['自分','金銭','学び','家庭','楽しみ','健康・日常','対人','深い関係','探求','仕事','仲間','潜在意識','総合'],5,5,[[0,2],[0,3],[1,4],[2,4],[3,4],[4,3],[4,2],[4,1],[3,0],[2,0],[1,0],[0,1],[2,2]],'12分野＋総合（流派により異なる）'),
line('mirror','表裏の鏡','ぬぬのオリジナル',['過去','現在','願望','行動','未来','原点','本心','恐れ','潜在力','可能性'],5,'上段は表層、下段は深層。各段を読み、上下の組み合わせを比較する'),
line('resonance','魂の共鳴','ぬぬのオリジナル',[...['第一印象','現在の想い','求めるもの','不安','望む未来'],...['第一印象','現在の想い','求めるもの','不安','望む未来']],5,'上段：自分、下段：相手。相手の内面は象徴的な可能性として読む'),
line('dig','魂の発掘','ぬぬのオリジナル',['才能','情熱','個性','経験','願い','きっかけ','環境','出会い','克服','実践'],5,'上段：眠る可能性、下段：それを目覚めさせるもの'),
line('months','運命の十二月','ぬぬのオリジナル',Array.from({length:12},(_,i)=>(i+1)+'月'),6,'各月の流れと半年ごとの比較'),
line('soul','魂の輪郭（自由設定）','ぬぬのオリジナル',['','','','',''],5,'暫定5枠。質問に合わせて役割を設定してください')
];
function validSpread(s){return s&&typeof s.name==='string'&&s.name.trim()&&Number.isInteger(s.cols)&&s.cols>=1&&s.cols<=8&&Number.isInteger(s.rows)&&s.rows>=1&&s.rows<=12&&Array.isArray(s.slots)&&s.slots.length>=1&&s.slots.length<=78&&s.slots.every(p=>typeof p.role==='string'&&Number.isInteger(p.x)&&p.x>=0&&p.x<s.cols&&Number.isInteger(p.y)&&p.y>=0&&p.y<s.rows&&[0,90].includes(p.turn||0))&&(!s.choice||s.rows===2)}
root.Tarot={cards,byId,clone,rand,shuffle,fresh,draw,cut,spreads,validSpread,line};
})(typeof window!=='undefined'?window:globalThis);
