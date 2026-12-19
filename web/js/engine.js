'use strict';
/* =====================================================================
   BELOT – pravila igre i računalni igrači (bez sučelja)
   Sjedala: 0,1,2,3 u smjeru igre (suprotno od kazaljke na satu).
   Par 0 = sjedala 0 i 2, par 1 = sjedala 1 i 3.
   ===================================================================== */
const SUITS=['H','C','D','S'];
const SUIT_SYM={H:'♥',D:'♦',S:'♠',C:'♣'};
const SUIT_NAME={H:'Herc',D:'Karo',S:'Pik',C:'Tref'};
const RANKS=['7','8','9','10','J','Q','K','A'];
const RANK_GEN={J:'dečka','9':'devetke',A:'asa','10':'desetke',K:'kralja',Q:'dame'};
const TRUMP_ORDER=['7','8','Q','K','10','A','9','J'];
const PLAIN_ORDER=['7','8','9','J','Q','K','10','A'];
const SEQ_ORDER=['7','8','9','10','J','Q','K','A'];
const PTS_T={J:20,'9':14,A:11,'10':10,K:4,Q:3,'8':0,'7':0};
const PTS_P={A:11,'10':10,K:4,Q:3,J:2,'9':0,'8':0,'7':0};
const FOUR_PTS={J:200,'9':150,A:100,'10':100,K:100,Q:100};
const FOUR_STR={J:6,'9':5,A:4,'10':3,K:2,Q:1};
const SEAT_NAMES=['Ti','Desni','Partner','Lijevi'];
const TEAM_NAMES=['MI','ONI'];
// prijevod i znak boje (i18n.js i sučelje ih definiraju; u testovima vrijedi hrvatski tekst)
const _t=(s,v)=>typeof t==='function'?t(s,v):String(s).replace(/\{(\w+)\}/g,(m,k)=>v&&v[k]!==undefined?v[k]:m);
const _sym=s=>typeof suitSym==='function'?suitSym(s):SUIT_SYM[s];

const DECK=[];for(const s of SUITS)for(const r of RANKS)DECK.push(s+r);
// Pravila koja se mogu birati (u igri protiv računala i u sobi)
const DEFAULT_RULES={limit:1001,zvanja:true,bela:true,stiglja:true,overtrump:true,trumpPriority:false,level:'hard',turnTime:20};

const rankOf=c=>c.slice(1), teamOf=p=>p%2;
const ordIn=(c,T)=>(c[0]===T?TRUMP_ORDER:PLAIN_ORDER).indexOf(c.slice(1));
const ptsOf=(c,T)=>c[0]===T?PTS_T[c.slice(1)]:PTS_P[c.slice(1)];
function power(c,T,led){const s=c[0];if(s===T)return 100+ordIn(c,T);if(s===led)return ordIn(c,T);return -1;}
function winnerIdx(trick,T){const led=trick[0][0];let b=0,bp=power(trick[0],T,led);for(let i=1;i<trick.length;i++){const p=power(trick[i],T,led);if(p>bp){bp=p;b=i;}}return b;}
/* Pravedna slučajnost za dijeljenje: kriptografski generator (crypto.getRandomValues),
   bez pristranosti (odbacivanje vrijednosti koje bi neke brojeve favorizirale). */
const _rng=(typeof crypto!=='undefined'&&crypto.getRandomValues)?crypto:(typeof require==='function'?require('crypto').webcrypto:null);
function fairInt(n){
  const buf=new Uint32Array(1),lim=Math.floor(0x100000000/n)*n;
  if(!_rng)return Math.floor(Math.random()*n);
  let x;do{_rng.getRandomValues(buf);x=buf[0];}while(x>=lim);
  return x%n;
}
function fairShuffle(a){for(let i=a.length-1;i>0;i--){const j=fairInt(i+1);const t=a[i];a[i]=a[j];a[j]=t;}return a;}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=a[i];a[i]=a[j];a[j]=t;}return a;}
const sum=(a,f=x=>x)=>a.reduce((s,x)=>s+f(x),0);
function minBy(a,f){let b=a[0],bv=f(b);for(let i=1;i<a.length;i++){const v=f(a[i]);if(v<bv){bv=v;b=a[i];}}return b;}
function maxBy(a,f){let b=a[0],bv=f(b);for(let i=1;i<a.length;i++){const v=f(a[i]);if(v>bv){bv=v;b=a[i];}}return b;}
const clone=o=>JSON.parse(JSON.stringify(o));

/* ---------- dopuštene karte ----------
   ot = obavezno nadrezivanje (kad je već bačen adut, moraš jačim adutom ako ga imaš) */
function legalMoves(hand,trick,T,ot){
  if(!trick.length)return hand.slice();
  const led=trick[0][0];
  const win=trick[winnerIdx(trick,T)];
  const winT=win[0]===T;
  const follow=hand.filter(c=>c[0]===led);
  if(follow.length){
    if(led!==T&&winT)return follow;            // boja presječena adutom: ne mora se ibrati
    const hi=follow.filter(c=>ordIn(c,T)>ordIn(win,T));
    return hi.length?hi:follow;                // iber
  }
  const trumps=hand.filter(c=>c[0]===T);
  if(trumps.length){
    if(winT&&ot!==false){const hi=trumps.filter(c=>ordIn(c,T)>ordIn(win,T));return hi.length?hi:trumps;}
    return trumps;                             // nema boje -> mora adut
  }
  return hand.slice();
}
function illegalReason(hand,trick,T,card){
  const led=trick[0][0];
  if(card[0]!==led&&hand.some(c=>c[0]===led))return _t('Moraš poštivati boju ({s}).',{s:_sym(led)+' '+SUIT_NAME[led]});
  if(card[0]===led)return _t('Moraš baciti jaču kartu (iber).');
  if(hand.some(c=>c[0]===T)){
    if(card[0]===T)return _t('Moraš baciti jači adut.');
    return _t('Nemaš boju – moraš baciti adut ({s}).',{s:_sym(T)});
  }
  return _t('Ta karta nije dopuštena.');
}

/* ---------- zvanja ---------- */
function findDeclarations(hand){
  const res=[];
  for(const r in FOUR_PTS)if(SUITS.every(s=>hand.includes(s+r)))res.push({type:'four',rank:r,pts:FOUR_PTS[r],cards:SUITS.map(s=>s+r)});
  for(const s of SUITS){
    const idx=[];SEQ_ORDER.forEach((r,i)=>{if(hand.includes(s+r))idx.push(i);});
    let start=0;
    for(let k=1;k<=idx.length;k++){
      if(k===idx.length||idx[k]!==idx[k-1]+1){
        const len=k-start;
        if(len>=3){
          const top=idx[k-1];
          res.push({type:len===8?'belot':'seq',suit:s,len,top,pts:len===3?20:len===4?50:len<8?100:1001,cards:idx.slice(start,k).map(i=>s+SEQ_ORDER[i])});
        }
        start=k;
      }
    }
  }
  return res;
}
function declKey(d){if(d.type==='belot')return[9999,0,0,0];if(d.type==='four')return[d.pts,1,FOUR_STR[d.rank],0];return[d.pts,0,d.len,d.top];}
function cmpKey(a,b){for(let i=0;i<a.length;i++){if(a[i]!==b[i])return a[i]-b[i];}return 0;}
function declText(d){
  if(d.type==='four')return _t('4 {r} ({p})',{r:RANK_GEN[d.rank],p:d.pts});
  if(d.type==='belot')return _t('BELOT – 8 u nizu');
  if(d.type==='hidden')return _t('zvanje ({p})',{p:d.pts});
  return _t('{n} u nizu {s} do {r} ({p})',{n:d.len,s:_sym(d.suit),r:SEQ_ORDER[d.top],p:d.pts});
}
const NO_DECL=()=>({team:-1,pts:[0,0],per:[[],[],[],[]],bestP:-1});
function resolveDecl(hands,dealer,T,trumpPriority){
  return resolveFromPer([0,1,2,3].map(p=>findDeclarations(hands[p])),dealer,T,trumpPriority);
}
// per = zvanja koja su igrači stvarno zvali (igrač smije prešutjeti svoje zvanje)
function resolveFromPer(per,dealer,T,trumpPriority){
  const order=[1,2,3,4].map(k=>(dealer+k)%4);
  let best=null,bestP=-1;
  for(const p of order){
    for(const d of per[p]){
      if(d.type==='belot')return{belot:p,per,team:teamOf(p),pts:[0,0],bestP:p};
      if(!best){best=d;bestP=p;continue;}
      const c=cmpKey(declKey(d),declKey(best));
      if(c>0||(c===0&&trumpPriority&&d.suit===T&&best.suit!==T)){best=d;bestP=p;}
    }
  }
  if(bestP<0)return{team:-1,pts:[0,0],per,bestP:-1};
  const team=teamOf(bestP),pts=[0,0];
  for(let p=0;p<4;p++)if(teamOf(p)===team)pts[team]+=sum(per[p],d=>d.pts);
  return{team,pts,per,bestP};
}

/* ---------- bodovanje dijeljenja ---------- */
// zvanje i bela vrijede samo ako par odnese barem jedan štih; inače (štiglja) te bodove upisuje protivnik
function confirmDecl(declPts,tw){
  const d=declPts.slice();
  for(const t of [0,1])if(tw[t]===0&&d[t]){d[1-t]+=d[t];d[t]=0;}
  return d;
}
function scoreHand(cardPts,declPts,belaPts,stig,caller){
  const tot=[0,1].map(t=>cardPts[t]+declPts[t]+belaPts[t]+stig[t]);
  const total=tot[0]+tot[1];
  const passed=tot[caller]*2>total;           // pola + 1
  const final=passed?tot.slice():(caller===0?[0,total]:[total,0]);
  return{tot,total,passed,final};
}

/* ---------- stanje partije ---------- */
function newMatch(opts,names){
  return{v:4,mid:Math.random().toString(36).slice(2,9),opts:Object.assign({},DEFAULT_RULES,opts||{}),names:(names||SEAT_NAMES).slice(),
    scores:[0,0],history:[],dealer:fairInt(4),phase:'idle',handNo:0,winner:null,ev:{id:0},ready:[false,false,false,false],deadline:0};
}
function dealHand(g){
  if(g.nextOpts){g.opts=g.nextOpts;delete g.nextOpts;}
  const d=fairShuffle(DECK.slice());
  g.hands=[[],[],[],[]];g.talon=[[],[],[],[]];
  for(let i=0;i<4;i++){const p=(g.dealer+1+i)%4;g.hands[p]=d.slice(i*6,i*6+6);g.talon[p]=d.slice(24+i*2,26+i*2);}
  g.phase='bid';g.bidTurn=(g.dealer+1)%4;g.bids=[null,null,null,null];g.trump=null;g.caller=-1;g.callerSeat=-1;
  g.trick=[];g.trickSeats=[];g.cardPts=[0,0];g.tricksWon=[0,0];g.trickNo=0;g.played=[];g.log=[];
  g.lastTrick=null;g.decl=null;g.belaPts=[0,0];g.belaPlayer=-1;g.belaCalled=false;g.known=[[],[],[],[]];
  g.handNo++;g.result=null;g.turn=-1;g.ready=[false,false,false,false];g.deadline=0;
}
function applyBid(g,seat,suit){
  if(g.phase!=='bid'||seat!==g.bidTurn)return false;
  if(suit&&!SUITS.includes(suit))return false;
  if(!suit&&seat===g.dealer)return false;     // mus – djelitelj mora zvati
  g.deadline=0;
  g.bids[seat]=suit||'pass';
  if(!suit){g.bidTurn=(seat+1)%4;return true;}
  const mus=seat===g.dealer&&g.bids.filter(b=>b==='pass').length===3;
  g.ev={id:g.ev.id+1,seat,kind:'call',suit,mus};
  g.trump=suit;g.caller=teamOf(seat);g.callerSeat=seat;
  for(let p=0;p<4;p++){g.hands[p]=g.hands[p].concat(g.talon[p]);g.talon[p]=[];}
  if(g.opts.bela)for(let p=0;p<4;p++)if(g.hands[p].includes(suit+'K')&&g.hands[p].includes(suit+'Q'))g.belaPlayer=p;
  g.turn=(g.dealer+1)%4;g.ready=[false,false,false,false];
  const per=g.opts.zvanja?[0,1,2,3].map(p=>findDeclarations(g.hands[p])):[[],[],[],[]];
  const full=resolveFromPer(per,g.dealer,suit,g.opts.trumpPriority);
  if(full.belot!==undefined){                  // belot (8 u nizu) se uvijek zove – odmah dobivena partija
    const r=full;g.decl=r;
    g.phase='matchEnd';g.winner=teamOf(r.belot);
    g.result={belot:true,seat:r.belot,decl:r.per[r.belot].find(d=>d.type==='belot')};
    g.history.push({belot:true,team:teamOf(r.belot),mi:0,vi:0,pad:-1,caller:g.caller,callerSeat:seat,trump:suit});
    return true;
  }
  // Zvanja: svaki igrač sam pronađe svoje zvanje i označi karte (ili ne zove).
  // Pitaju se svi igrači, da se po pitanju ne vidi tko ima zvanje.
  g.declMade=[[],[],[],[]];
  if(!g.opts.zvanja){finishDecl(g);return true;}
  g.declPending=[true,true,true,true];g.phase='declChoice';
  return true;
}
// zvanja iz označenih karata; null ako označene karte nisu (samo) zvanje
function declFromCards(hand,cards){
  if(!cards||!cards.length)return [];
  if(!cards.every(c=>hand.includes(c))||new Set(cards).size!==cards.length)return null;
  const ds=findDeclarations(cards),cov=new Set();
  ds.forEach(d=>d.cards.forEach(c=>cov.add(c)));
  if(!ds.length||cards.some(c=>!cov.has(c)))return null;
  return ds.filter(d=>d.type!=='belot');
}
// cards: označene karte (prazno = ne zovem); true = sva zvanja iz ruke (računalo)
function applyDeclChoice(g,seat,cards){
  if(g.phase!=='declChoice'||!g.declPending[seat])return false;
  if(cards===true)cards=[...new Set(findDeclarations(g.hands[seat]).flatMap(d=>d.cards))];
  const ds=declFromCards(g.hands[seat],cards===false?[]:cards);
  if(ds===null)return false;
  g.declMade[seat]=ds;g.declPending[seat]=false;g.deadline=0;
  if(!g.declPending.some(x=>x))finishDecl(g);
  return true;
}
function finishDecl(g){
  const per=g.declMade||[[],[],[],[]];
  const r=resolveFromPer(per,g.dealer,g.trump,g.opts.trumpPriority);
  g.decl=r;g.deadline=0;g.ready=[false,false,false,false];
  if(r.team>=0)for(let p=0;p<4;p++)if(teamOf(p)===r.team)for(const d of r.per[p])for(const c of d.cards)if(!g.known[p].includes(c))g.known[p].push(c);
  g.phase=r.per.some(x=>x.length)?'declare':'play';
}
// računalo uvijek zove svoje zvanje
function aiDeclare(g,seat){return true;}
// slabiji potez kad igraču istekne vrijeme
function weakMove(g,seat){
  if(g.phase==='bid')return{type:'bid',suit:seat===g.dealer?maxBy(SUITS,s=>bidScore(g.hands[seat],s)):null};
  if(g.phase==='declChoice')return{type:'decl',cards:[]};
  const legal=legalMoves(g.hands[seat],g.trick,g.trump,g.opts.overtrump);
  return{type:'play',card:legal[Math.floor(Math.random()*legal.length)]};
}
function applyWeakMove(g,seat){
  const m=weakMove(g,seat);
  if(m.type==='bid')return applyBid(g,seat,m.suit);
  if(m.type==='decl')return applyDeclChoice(g,seat,m.cards);
  return !!applyPlay(g,seat,m.card,false);
}
function startPlay(g){if(g.phase!=='declare')return false;g.phase='play';g.deadline=0;g.ready=[false,false,false,false];return true;}
// bela: false = igrač ne želi zvati belu (gubi tih 20 bodova); inače se bela zove
function applyPlay(g,seat,card,bela){
  if(g.phase!=='play'||seat!==g.turn||g.trick.length>=4)return null;
  if(!legalMoves(g.hands[seat],g.trick,g.trump,g.opts.overtrump).includes(card))return null;
  const ev={};g.deadline=0;
  g.log.push({seat,card,before:g.trick.slice()});
  g.hands[seat]=g.hands[seat].filter(c=>c!==card);
  g.known[seat]=g.known[seat].filter(c=>c!==card);
  g.trick.push(card);g.trickSeats.push(seat);g.played.push(card);
  const r=rankOf(card);
  if(seat===g.belaPlayer&&!g.belaCalled&&card[0]===g.trump&&(r==='K'||r==='Q')){
    g.belaCalled=true;
    if(bela!==false){
      g.belaPts[teamOf(seat)]+=20;ev.bela=true;
      g.ev={id:g.ev.id+1,seat,kind:'bela'};
      const other=g.trump+(r==='K'?'Q':'K');if(g.hands[seat].includes(other))g.known[seat].push(other);
    }
  }
  if(g.trick.length<4)g.turn=(seat+1)%4;
  return ev;
}
function collectTrick(g){
  const wi=winnerIdx(g.trick,g.trump),w=g.trickSeats[wi],t=teamOf(w);
  let pts=sum(g.trick,c=>ptsOf(c,g.trump));
  g.trickNo++;
  if(g.trickNo===8)pts+=10;                    // zadnji štih
  g.cardPts[t]+=pts;g.tricksWon[t]++;
  g.lastTrick={cards:g.trick.slice(),seats:g.trickSeats.slice(),winner:w,pts};
  g.trick=[];g.trickSeats=[];g.turn=w;g.deadline=0;
  if(g.trickNo===8)finishHand(g);
  return w;
}
function finishHand(g){
  const stig=[0,0];
  if(g.opts.stiglja){if(g.tricksWon[0]===8)stig[0]=90;if(g.tricksWon[1]===8)stig[1]=90;}
  const declPts=confirmDecl(g.decl?g.decl.pts:[0,0],g.tricksWon);
  const belaPts=confirmDecl(g.belaPts,g.tricksWon);
  const sc=scoreHand(g.cardPts,declPts,belaPts,stig,g.caller);
  g.result=Object.assign({},sc,{cardPts:g.cardPts.slice(),declPts,belaPts,stig,caller:g.caller,callerSeat:g.callerSeat,trump:g.trump,tricksWon:g.tricksWon.slice()});
  g.scores[0]+=sc.final[0];g.scores[1]+=sc.final[1];
  g.history.push({mi:sc.final[0],vi:sc.final[1],pad:sc.passed?-1:g.caller,caller:g.caller,callerSeat:g.callerSeat,trump:g.trump});
  g.ready=[false,false,false,false];g.deadline=0;
  const L=g.opts.limit;
  if(g.scores[0]>=L||g.scores[1]>=L){g.phase='matchEnd';g.winner=g.scores[0]===g.scores[1]?'draw':(g.scores[0]>g.scores[1]?0:1);}
  else g.phase='handEnd';
}
function nextHand(g){g.dealer=(g.dealer+1)%4;dealHand(g);}

/* ---------- javni dio stanja (ono što smiju vidjeti svi igrači) ---------- */
function publicOf(g){
  let decl=null;const d=g.decl;
  if(d)decl={team:d.team,pts:d.pts,bestP:d.bestP,belot:d.belot===undefined?null:d.belot,
    per:d.per.map((list,p)=>teamOf(p)===d.team?list:(list.length?[{type:'hidden',pts:sum(list,x=>x.pts)}]:[]))};
  return clone({v:g.v,mid:g.mid,opts:g.opts,names:g.names,scores:g.scores,history:g.history,dealer:g.dealer,phase:g.phase,handNo:g.handNo,winner:g.winner,
    bidTurn:g.bidTurn,bids:g.bids,trump:g.trump,caller:g.caller,callerSeat:g.callerSeat,turn:g.turn,trick:g.trick,trickSeats:g.trickSeats,
    cardPts:g.cardPts,tricksWon:g.tricksWon,trickNo:g.trickNo,lastTrick:g.lastTrick,belaPts:g.belaPts,result:g.result,ev:g.ev,ready:g.ready,
    deadline:g.deadline||0,decl,declPending:g.phase==='declChoice'?g.declPending:null,counts:g.phase==='bid'?[6,6,6,6]:(g.hands||[[],[],[],[]]).map(h=>h.length)});
}
/* Pogled za igrača na sjedalu m: sva sjedala se okrenu tako da je on uvijek dolje (0),
   a „MI“ je uvijek njegov par. */
function toView(pub,m,myHand){
  const V=clone(pub);
  const rs=p=>(p===null||p===undefined||p<0)?p:(p-m+4)%4;
  const odd=m%2===1;
  const rt=t=>(t===null||t===undefined||t==='draw'||t<0)?t:(odd?1-t:t);
  const sa=a=>a?[0,1,2,3].map(i=>a[(i+m)%4]):a;
  const ta=a=>a?(odd?[a[1],a[0]]:a.slice()):a;
  V.mySeat=m;
  V.dealer=rs(V.dealer);V.bidTurn=rs(V.bidTurn);V.turn=rs(V.turn);V.callerSeat=rs(V.callerSeat);V.caller=rt(V.caller);V.winner=rt(V.winner);
  V.bids=sa(V.bids);V.declPending=sa(V.declPending);V.ready=sa(V.ready);V.counts=sa(V.counts);V.names=sa(V.names);
  if(V.names)V.names[0]='Ti';
  V.trickSeats=(V.trickSeats||[]).map(rs);V.trick=V.trick||[];
  V.scores=ta(V.scores);V.cardPts=ta(V.cardPts);V.tricksWon=ta(V.tricksWon);V.belaPts=ta(V.belaPts);
  V.history=(V.history||[]).map(h=>Object.assign({},h,{mi:odd?h.vi:h.mi,vi:odd?h.mi:h.vi,pad:rt(h.pad),caller:rt(h.caller),callerSeat:rs(h.callerSeat),team:rt(h.team)}));
  if(V.lastTrick){V.lastTrick.seats=V.lastTrick.seats.map(rs);V.lastTrick.winner=rs(V.lastTrick.winner);}
  if(V.result){const r=V.result;
    if(r.belot)r.seat=rs(r.seat);
    else{['tot','final','cardPts','declPts','belaPts','stig','tricksWon'].forEach(k=>{r[k]=ta(r[k]);});r.caller=rt(r.caller);r.callerSeat=rs(r.callerSeat);}}
  if(V.decl){V.decl.per=sa(V.decl.per).map(x=>x||[]);V.decl.team=rt(V.decl.team);V.decl.pts=ta(V.decl.pts);V.decl.bestP=rs(V.decl.bestP);}
  if(V.ev&&V.ev.seat!==undefined)V.ev.seat=rs(V.ev.seat);
  // vlastite karte; karte koje su već na stolu se maknu (ako je ruka stigla prije stanja)
  const out=new Set((V.trick||[]).concat(V.lastTrick?V.lastTrick.cards:[]));
  let h=(myHand||[]).slice();
  if(V.counts&&h.length>V.counts[0])h=h.filter(c=>!out.has(c));
  V.hands=[h,[],[],[]];
  return V;
}

/* =====================================================================
   RAČUNALNI IGRAČI
   ===================================================================== */
function heuristicMove(seat,hand,trick,seats,T,caller,played,legal){
  if(legal.length===1)return legal[0];
  const my=teamOf(seat);
  const P=c=>ptsOf(c,T);
  const gone=c=>played.has(c)||hand.includes(c);
  const isMaster=c=>{const s=c[0],O=s===T?TRUMP_ORDER:PLAIN_ORDER;for(let i=ordIn(c,T)+1;i<8;i++){if(!gone(s+O[i]))return false;}return true;};
  if(!trick.length){
    const tr=legal.filter(c=>c[0]===T);
    const trOut=TRUMP_ORDER.filter(r=>!gone(T+r)).length;
    if(my===caller&&tr.length&&trOut>0){const m=tr.filter(isMaster);if(m.length)return maxBy(m,c=>ordIn(c,T));}
    const side=legal.filter(c=>c[0]!==T);
    const sm=side.filter(isMaster);
    if(sm.length)return maxBy(sm,P);
    if(side.length)return minBy(side,c=>P(c)*10+ordIn(c,T)+(rankOf(c)==='10'?60:0));
    return minBy(legal,c=>P(c)*10+ordIn(c,T));
  }
  const led=trick[0][0],wi=winnerIdx(trick,T),win=trick[wi],ws=seats[wi];
  const partner=teamOf(ws)===my,last=trick.length===3;
  const tp=sum(trick,P);
  const winners=legal.filter(c=>power(c,T,led)>power(win,T,led));
  const low=()=>minBy(legal,c=>P(c)*10+ordIn(c,T)+(c[0]===T?40:0));
  if(partner){
    if(last||isMaster(win)){
      const nonT=legal.filter(c=>c[0]!==T);const pool=nonT.length?nonT:legal;
      return maxBy(pool,c=>P(c)-(isMaster(c)&&c[0]!==led?6:0)-(c[0]===T?100:0));
    }
    return low();
  }
  if(winners.length){
    if(last)return minBy(winners,c=>P(c)*10+power(c,T,led));
    const mw=winners.filter(c=>isMaster(c)&&(c[0]===T||c[0]===led));
    if(mw.length){const ns=mw.filter(c=>c[0]!==T);if(ns.length)return minBy(ns,c=>power(c,T,led));if(tp>=10)return minBy(mw,c=>power(c,T,led));}
    if(tp>=10||winners.length===legal.length)return minBy(winners,c=>P(c)*10+power(c,T,led));
  }
  return low();
}
// što se zna o tuđim kartama iz tijeka igre (nije poštivao boju, nije ibrao...)
function deriveMax(g){
  const mx=[0,1,2,3].map(()=>({H:7,D:7,S:7,C:7}));
  const T=g.trump,ot=g.opts.overtrump!==false;
  for(const e of g.log){
    if(!e.before.length)continue;
    const led=e.before[0][0],win=e.before[winnerIdx(e.before,T)],s=e.card[0],m=mx[e.seat],winT=win[0]===T;
    if(s!==led){
      m[led]=-1;
      if(s!==T)m[T]=-1;
      else if(ot&&winT&&ordIn(e.card,T)<ordIn(win,T))m[T]=Math.min(m[T],ordIn(win,T));
    }else if(led===T){
      if(ordIn(e.card,T)<ordIn(win,T))m[T]=Math.min(m[T],ordIn(win,T));
    }else if(!winT&&ordIn(e.card,T)<ordIn(win,T))m[led]=Math.min(m[led],ordIn(win,T));
  }
  return mx;
}
/* ---------- čitanje protivnika (i partnera) iz zvanja i odigranih karata ----------
   Ne zna se točno tko što ima, ali se procjenjuje vjerojatnost:
   – tko je zvao adut, vjerojatno ima dečka/devetku i asa sa strane;
   – tko je rekao „dalje”, teže ima dečka i devetku te boje;
   – tko odbacuje iz neke boje, u njoj obično nema asa ni desetke (čuva boju s asom);
   – tko otvori boju malom kartom, a as te boje još nije izašao, vjerojatno nema asa;
   – tko vuče adute, vjerojatno ih ima još. */
let AI_READ=[true,true,true,true];   // za testove: koja mjesta čitaju igru
let READ_K=2;                        // jačina zaključaka (za testove)
function readWeights(g,me){
  const T=g.trump,w=[0,1,2,3].map(()=>({}));
  if(!T)return w;
  const mul=(p,c,f)=>{w[p][c]=(w[p][c]||1)*Math.pow(f,READ_K);};
  const cs=g.callerSeat,mus=isMusCall(g);
  for(let p=0;p<4;p++){
    if(p===me)continue;
    if(p===cs){
      mul(p,T+'J',mus?1.8:4);mul(p,T+'9',mus?1.4:2.5);
      for(const r of ['A','10','K','Q','8','7'])mul(p,T+r,mus?1.2:1.6);
      if(!mus)for(const s of SUITS)if(s!==T)mul(p,s+'A',1.4);
    }else if(g.bids&&g.bids[p]==='pass'){mul(p,T+'J',0.6);mul(p,T+'9',0.75);}
    const pd=discardsBy(g,p);
    for(const s of Object.keys(pd)){
      const highGiven=g.log.some(e=>e.seat===p&&e.before.length&&e.card[0]===s&&e.before[0][0]!==s&&(rankOf(e.card)==='A'||rankOf(e.card)==='10'));
      if(!highGiven){mul(p,s+'A',0.35);mul(p,s+'10',0.5);}
    }
    let trumpLeads=0;
    for(const e of g.log){
      if(e.seat!==p||e.before.length)continue;
      const s=e.card[0],r=rankOf(e.card);
      if(s===T){trumpLeads++;continue;}
      if(r!=='A'&&!g.log.some(x=>x.card===s+'A'&&g.log.indexOf(x)<g.log.indexOf(e)))mul(p,s+'A',0.5);
    }
    if(trumpLeads&&teamOf(p)===g.caller)for(const r of TRUMP_ORDER)mul(p,T+r,1.3);
  }
  return w;
}
function sampleWorld(g,me,mx){
  const rw=AI_READ[me]?readWeights(g,me):[{},{},{},{}];
  const hands=[[],[],[],[]];hands[me]=g.hands[me].slice();
  const used=new Set(g.played.concat(g.hands[me]));
  for(let p=0;p<4;p++)if(p!==me)for(const c of g.known[p])if(!used.has(c)){hands[p].push(c);used.add(c);}
  const unknown=DECK.filter(c=>!used.has(c));
  const need=[0,1,2,3].map(p=>p===me?0:g.hands[p].length-hands[p].length);
  const ok=(c,p)=>ordIn(c,g.trump)<=mx[p][c[0]];
  for(let att=0;att<40;att++){
    const res=hands.map(h=>h.slice()),nd=need.slice();let fail=false;
    const cards=shuffle(unknown.slice()).map(c=>({c,el:[0,1,2,3].filter(p=>p!==me&&ok(c,p))}));
    cards.sort((a,b)=>a.el.length-b.el.length);
    for(const {c,el} of cards){
      const cand=el.filter(p=>nd[p]>0);
      if(!cand.length){fail=true;break;}
      const wt=p=>nd[p]*(rw[p][c]||1);
      let r=Math.random()*sum(cand,wt),pick=cand[0];
      for(const p of cand){r-=wt(p);if(r<0){pick=p;break;}}
      res[pick].push(c);nd[pick]--;
    }
    if(!fail)return res;
  }
  const res=hands.map(h=>h.slice()),cs=shuffle(unknown.slice());let i=0;
  for(let p=0;p<4;p++)for(let k=0;k<need[p];k++)res[p].push(cs[i++]);
  return res;
}
function simFrom(ctx,hands,firstCard){
  const T=ctx.trump,ot=ctx.opts.overtrump;
  const st={hands:hands.map(h=>h.slice()),trick:ctx.trick.slice(),seats:ctx.trickSeats.slice(),turn:ctx.turn,pts:ctx.cardPts.slice(),tw:ctx.tricksWon.slice(),tn:ctx.trickNo,played:new Set(ctx.played)};
  let card=firstCard;
  for(;;){
    const p=st.turn;
    if(card===null){const legal=legalMoves(st.hands[p],st.trick,T,ot);card=heuristicMove(p,st.hands[p],st.trick,st.seats,T,ctx.caller,st.played,legal);}
    const h=st.hands[p];h.splice(h.indexOf(card),1);
    st.trick.push(card);st.seats.push(p);st.played.add(card);card=null;
    if(st.trick.length===4){
      const wi=winnerIdx(st.trick,T),w=st.seats[wi],t=w%2;
      let pts=0;for(const c of st.trick)pts+=ptsOf(c,T);
      st.tn++;if(st.tn===8)pts+=10;
      st.pts[t]+=pts;st.tw[t]++;st.trick=[];st.seats=[];st.turn=w;
      if(st.tn===8)break;
    }else st.turn=(p+1)%4;
  }
  return st;
}
function evalEnd(ctx,st,me,declPts,belaPts){
  const stig=[0,0];
  if(ctx.opts.stiglja){if(st.tw[0]===8)stig[0]=90;if(st.tw[1]===8)stig[1]=90;}
  const sc=scoreHand(st.pts,confirmDecl(declPts,st.tw),confirmDecl(belaPts,st.tw),stig,ctx.caller);
  const t=me%2;return sc.final[t]-sc.final[1-t];
}
function mcMove(g,me,legal,rule){
  const W=legal.length>4?32:40;
  const tot=new Array(legal.length).fill(0);
  const bp=g.belaPts.slice();if(g.belaPlayer===me&&!g.belaCalled)bp[me%2]+=20;
  const dp=g.decl?g.decl.pts:[0,0];
  const mx=deriveMax(g);
  for(let w=0;w<W;w++){
    const hands=sampleWorld(g,me,mx);
    for(let i=0;i<legal.length;i++)tot[i]+=evalEnd(g,simFrom(g,hands,legal[i]),me,dp,bp);
  }
  const h=heuristicMove(me,g.hands[me],g.trick,g.trickSeats,g.trump,g.caller,new Set(g.played),legal);
  tot[legal.indexOf(h)]+=W*0.5;
  if(rule&&legal.includes(rule))tot[legal.indexOf(rule)]+=W*3;
  let bi=0;for(let i=1;i<tot.length;i++)if(tot[i]>tot[bi])bi=i;
  return legal[bi];
}
/* =====================================================================
   ZNANJE ISKUSNIH IGRAČA
   Zvanje: zove se tek s otprilike 70 % izgleda za prolaz; ne zove se na asa,
   asevi sa strane su vrlo važni, puno malih aduta bez pratnje je rizik.
   Igra: brojanje aduta, pravilno odbacivanje (čuva se boja s asom; bez aseva
   se boje miješaju po jedna karta), vraćanje partnerove boje, otvaranje boje
   koju je partner sačuvao, podigravanje aduta partneru koji je zvao.
   ===================================================================== */
const partnerOf=s=>(s+2)%4;
const isMusCall=g=>g.callerSeat===g.dealer&&g.bids.filter(b=>b==='pass').length===3;
// aduti koje igrač ne vidi: nisu odigrani i nisu u njegovoj ruci (moguće ih imaju drugi)
function trumpsOut(g,seat){return TRUMP_ORDER.filter(r=>{const c=g.trump+r;return !g.played.includes(c)&&!g.hands[seat].includes(c);}).length;}
// karta je najjača preostala u svojoj boji (sve jače su odigrane ili u mojoj ruci)
function isMasterFor(g,seat,c){
  const s=c[0],O=s===g.trump?TRUMP_ORDER:PLAIN_ORDER;
  for(let i=O.indexOf(rankOf(c))+1;i<8;i++){const x=s+O[i];if(!g.played.includes(x)&&!g.hands[seat].includes(x))return false;}
  return true;
}
// što je igrač odbacio (nije imao traženu boju i nije rezao) i u kojim bojama je pokazao da nema karata
function discardsBy(g,seat){
  const out={};
  for(const e of g.log){if(e.seat!==seat||!e.before.length)continue;const led=e.before[0][0],s=e.card[0];if(s!==led&&s!==g.trump)out[s]=(out[s]||0)+1;}
  return out;
}
function voidSuits(g,seat){
  const v=new Set();
  for(const e of g.log){if(e.seat!==seat||!e.before.length)continue;const led=e.before[0][0];if(e.card[0]!==led)v.add(led);}
  return v;
}
const lowest=(cards,T)=>minBy(cards,c=>ptsOf(c,T)*10+ordIn(c,T));

/* ---------- pravilno odbacivanje ---------- */
function signalDiscard(g,seat,legal){
  const T=g.trump,hand=g.hands[seat];
  const bySuit={};for(const c of legal)(bySuit[c[0]]=bySuit[c[0]]||[]).push(c);
  const suits=Object.keys(bySuit);
  const keep=s=>hand.some(c=>c[0]===s&&isMasterFor(g,seat,c));          // boja s asom (ili najjačom kartom) se čuva
  const strength=s=>sum(hand.filter(c=>c[0]===s),c=>PTS_P[rankOf(c)]+PLAIN_ORDER.indexOf(rankOf(c)));
  let pool=suits.filter(s=>!keep(s));
  if(!pool.length)return minBy(legal,c=>(isMasterFor(g,seat,c)?1000:0)+PTS_P[rankOf(c)]*10+PLAIN_ORDER.indexOf(rankOf(c))-bySuit[c[0]].length*5);
  const hasAce=SUITS.some(s=>s!==T&&hand.some(c=>c[0]===s&&isMasterFor(g,seat,c)));
  let suit;
  if(hasAce)suit=minBy(pool,strength);                                  // najprije boje bez štihova
  else{const mine=discardsBy(g,seat);suit=minBy(pool,s=>(mine[s]||0)*100+strength(s));}  // bez aseva: po jedna karta iz svake boje
  const cards=bySuit[suit];
  // partner sigurno nosi štih: smije se dati i puna karta iz boje u kojoj ionako nema štiha
  const t=g.trick,wi=winnerIdx(t,T),w=t[wi];
  const partnerWins=teamOf(g.trickSeats[wi])===teamOf(seat)&&(t.length===3||isMasterFor(g,seat,w)&&!(w[0]!==T&&trumpsOut(g,seat)>0&&t.length<3));
  if(partnerWins)return maxBy(cards,c=>PTS_P[rankOf(c)]*10-PLAIN_ORDER.indexOf(rankOf(c)));
  return lowest(cards,T);
}

/* ---------- izbor karte za početak štiha ---------- */
function ruleLead(g,seat,legal){
  const T=g.trump,p=partnerOf(seat),hand=g.hands[seat];
  const tr=hand.filter(c=>c[0]===T),out=trumpsOut(g,seat);
  const ledTrumpBefore=g.log.some(e=>e.seat===seat&&!e.before.length&&e.card[0]===T);
  // 1) podigravanje aduta partneru koji je zvao
  if(g.callerSeat===p&&out>0&&tr.length&&!ledTrumpBefore&&!voidSuits(g,p).has(T)){
    if(isMusCall(g)){                                                 // na mus se podigrava adut
      const m=tr.filter(c=>isMasterFor(g,seat,c));if(m.length)return m[0];
      const no9=tr.filter(c=>rankOf(c)!=='9'||g.known[p].includes(T+'J'));
      return lowest(no9.length?no9:tr,T);
    }
    if(tr.length===1){
      const r=rankOf(tr[0]);
      if(r==='J'||r==='7'||r==='8')return tr[0];                       // solo 7 (i 8) se podigrava
      if(r==='9'&&g.known[p].includes(T+'J'))return tr[0];             // solo 9 samo ako partner sigurno ima dečka
    }
  }
  // 2) vraćanje boje koju je partner otvorio, a ja sam pokupio štih
  const lt=g.lastTrick;
  if(lt&&lt.seats[0]===p&&lt.winner===seat&&lt.cards[0][0]!==T){
    const s=lt.cards[0][0],mine=hand.filter(c=>c[0]===s);
    const drawing=g.callerSeat===seat&&out>0&&tr.some(c=>isMasterFor(g,seat,c));
    if(mine.length&&!drawing)return lowest(mine,T);
  }
  // 3) kad sam odigrao svoje jake karte: otvori partneru boju koju je sačuvao
  const pd=discardsBy(g,p);
  if(Object.keys(pd).length){
    const masters=hand.filter(c=>isMasterFor(g,seat,c)&&(c[0]!==T||out>0));
    if(!masters.length){
      const pv=voidSuits(g,p);
      const kept=SUITS.filter(s=>s!==T&&!pd[s]&&!pv.has(s)&&hand.some(c=>c[0]===s));
      if(kept.length){const s=maxBy(kept,s=>-hand.filter(c=>c[0]===s).length);return lowest(hand.filter(c=>c[0]===s),T);}
    }
  }
  return null;
}
function knowledgeMove(g,seat,legal){
  if(!g.trick.length)return ruleLead(g,seat,legal);
  const led=g.trick[0][0];
  if(legal.every(c=>c[0]!==led&&c[0]!==g.trump))return signalDiscard(g,seat,legal);
  return null;
}
function aiChooseCard(g,seat){
  const legal=legalMoves(g.hands[seat],g.trick,g.trump,g.opts.overtrump);
  if(legal.length===1)return legal[0];
  const k=knowledgeMove(g,seat,legal);
  if(g.opts.level==='easy'){
    if(k&&legal.includes(k))return k;
    return heuristicMove(seat,g.hands[seat],g.trick,g.trickSeats,g.trump,g.caller,new Set(g.played),legal);
  }
  // Jako: potez po pravilima iskusnih igrača dobiva veliku prednost u simulaciji,
  // a igra se drugi samo ako je prema simulaciji jasno bolji
  return mcMove(g,seat,legal,k);
}

/* ---------- zvanje aduta ---------- */
function bidScore(hand,s){
  const tr=hand.filter(c=>c[0]===s).map(rankOf);let v=tr.length;
  if(tr.includes('J'))v+=3;
  if(tr.includes('9'))v+=tr.includes('J')?2.5:1.5;
  if(tr.includes('A'))v+=1.2;
  if(tr.includes('10'))v+=0.8;
  if(tr.includes('K')&&tr.includes('Q'))v+=1.5;else if(tr.includes('K')||tr.includes('Q'))v+=0.3;
  for(const o of SUITS)if(o!==s){const r=hand.filter(c=>c[0]===o).map(rankOf);if(r.includes('A'))v+=1.6;if(r.includes('10'))v+=r.includes('A')?0.7:0.2;}
  return v;
}
// kada se NE zove (osim na mus)
function bidVeto(hand,s){
  const tr=hand.filter(c=>c[0]===s).map(rankOf);
  const J=tr.includes('J'),N=tr.includes('9');
  const sideA=hand.filter(c=>c[0]!==s&&rankOf(c)==='A').length;
  if(!J&&!N)return true;                 // ne zove se na asa
  if(!J&&sideA===0)return true;          // npr. 7,8,9 bez ikakve pratnje
  return false;
}
// procjena simulacijom: prosječna razlika i udio prolaza
function simBid(g,seat,suit,W){
  let total=0,pass=0;const known=g.hands[seat];const rest0=DECK.filter(c=>!known.includes(c));
  for(let w=0;w<W;w++){
    const rest=shuffle(rest0.slice());const hands=[[],[],[],[]];let i=0;
    for(let p=0;p<4;p++){if(p===seat){hands[p]=known.concat(rest.slice(i,i+2));i+=2;}else{hands[p]=rest.slice(i,i+8);i+=8;}}
    const dec=g.opts.zvanja?resolveDecl(hands,g.dealer,suit,g.opts.trumpPriority):NO_DECL();
    if(dec.belot!==undefined){const mine=teamOf(dec.belot)===teamOf(seat);total+=mine?300:-300;if(mine)pass++;continue;}
    const bp=[0,0];if(g.opts.bela)for(let p=0;p<4;p++)if(hands[p].includes(suit+'K')&&hands[p].includes(suit+'Q'))bp[p%2]+=20;
    const ctx={trump:suit,caller:teamOf(seat),trick:[],trickSeats:[],turn:(g.dealer+1)%4,cardPts:[0,0],tricksWon:[0,0],trickNo:0,played:[],opts:g.opts};
    const st=simFrom(ctx,hands,null);
    total+=evalEnd(ctx,st,seat,dec.pts,bp);
    const stig=[0,0];if(g.opts.stiglja){if(st.tw[0]===8)stig[0]=90;if(st.tw[1]===8)stig[1]=90;}
    if(scoreHand(st.pts,confirmDecl(dec.pts,st.tw),confirmDecl(bp,st.tw),stig,ctx.caller).passed)pass++;
  }
  return{avg:total/W,pass:pass/W};
}
const BID_PASS=0.7;   // zove se kad su izgledi za prolaz barem oko 70 %
function aiBid(g,seat){
  const hand=g.hands[seat],mus=seat===g.dealer;
  if(g.opts.level==='easy'){
    const ok=SUITS.filter(s=>!bidVeto(hand,s));
    const best=maxBy(mus||!ok.length?SUITS:ok,s=>bidScore(hand,s));
    return(mus||(ok.includes(best)&&bidScore(hand,best)>=8))?best:null;
  }
  const res={};for(const s of SUITS)res[s]=simBid(g,seat,s,32);
  if(mus)return maxBy(SUITS,s=>res[s].pass*100+res[s].avg/10);
  const ok=SUITS.filter(s=>!bidVeto(hand,s)&&res[s].pass>=BID_PASS);
  if(!ok.length)return null;
  return maxBy(ok,s=>res[s].pass*100+res[s].avg/10);
}

/* ---------- testovi bez sučelja ---------- */
function autoPlayHand(g){
  while(g.phase==='bid'){const s=aiBid(g,g.bidTurn);if(!applyBid(g,g.bidTurn,s))throw new Error('bid');}
  if(g.phase==='matchEnd')return;
  for(let p=0;p<4;p++)if(g.phase==='declChoice'&&g.declPending[p])applyDeclChoice(g,p,aiDeclare(g,p));
  startPlay(g);
  while(g.phase==='play'){
    if(g.trick.length===4){
      if(g.trickNo===7){const t=g.cardPts[0]+g.cardPts[1]+sum(g.trick,c=>ptsOf(c,g.trump))+10;if(t!==162)throw new Error('zbroj '+t);}
      collectTrick(g);continue;
    }
    const c=aiChooseCard(g,g.turn);
    if(!applyPlay(g,g.turn,c))throw new Error('nedopušteno '+c);
  }
}
const BelotTest={autoPlayHand,
  runMatches(n,opts){
    const st={matches:0,hands:0,falls:0,winsMI:0,stiglja:0,belot:0,draws:0,decl:0,bela:0};const t0=Date.now();
    for(let i=0;i<n;i++){
      const g=newMatch(opts);dealHand(g);
      for(;;){autoPlayHand(g);st.hands++;
        if(g.result&&!g.result.belot){if(!g.result.passed)st.falls++;if(g.result.stig[0]||g.result.stig[1])st.stiglja++;if(g.result.declPts[0]||g.result.declPts[1])st.decl++;if(g.result.belaPts[0]||g.result.belaPts[1])st.bela++;}
        if(g.phase==='matchEnd')break;nextHand(g);}
      st.matches++;if(g.result&&g.result.belot)st.belot++;if(g.winner===0)st.winsMI++;if(g.winner==='draw')st.draws++;
    }
    st.ms=Date.now()-t0;st.fallRate=(st.falls/st.hands).toFixed(3);return st;
  }
};
