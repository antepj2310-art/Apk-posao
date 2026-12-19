const fs=require('fs'),vm=require('vm');const c={console,Date,Math,JSON,crypto:require('crypto').webcrypto};vm.createContext(c);
vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../web/js/engine.js'),'utf8')+';this.E={newMatch,knowledgeMove,aiBid,bidVeto};',c);const E=c.E;
function g0(o){const g=E.newMatch({level:'easy'});Object.assign(g,{phase:'play',trump:'H',dealer:3,bids:['H',null,null,null],caller:0,callerSeat:0,trick:[],trickSeats:[],played:[],log:[],known:[[],[],[],[]],lastTrick:null,hands:[[],[],[],[]],cardPts:[0,0],tricksWon:[0,0],trickNo:0},o);return g;}
let ok=0,bad=0;const t=(name,got,exp)=>{const pass=Array.isArray(exp)?exp.includes(got):got===exp;pass?ok++:bad++;console.log((pass?'OK  ':'GREŠKA ')+name+': '+got+(pass?'':' (očekivano '+exp+')'));};
// 1) partner (0) izvlači adute, ja (2) nemam aduta: čuvam pik s asom, odbacujem iz boje bez asa
{const g=g0({hands:[['HJ','H9','HA','H10','HK','HQ','H8','H7'],[],['SA','S8','D7','D8','C7','C9','CQ','DK'],[]],trick:['HJ','H8'],trickSeats:[0,1]});
 g.hands[2]=['SA','S8','D7','D8','C7','C9','CQ','DK'];g.played=['HJ','H8'];
 const k=E.knowledgeMove(g,2,g.hands[2]);t('odbacivanje čuva boju s asom (pik)',k[0]!=='S'?'ne-pik':'pik','ne-pik');}
// 2) bez aseva: miješa boje – nakon što je odbacio karo, sljedeće odbacuje drugu boju
{const g=g0({trick:['HA','H8'],trickSeats:[0,1]});g.hands[2]=['S8','S9','D8','C7','C9','CQ','DK'];g.played=['HJ','H7','HK','HQ','D7','HA','H8'];
 g.log=[{seat:0,card:'HJ',before:[]},{seat:1,card:'H7',before:['HJ']},{seat:2,card:'D7',before:['HJ','H7']},{seat:3,card:'HK',before:['HJ','H7','D7']}];
 const k=E.knowledgeMove(g,2,g.hands[2]);t('bez aseva: druga boja nakon karo',k[0]==='D'?'karo opet':'druga','druga');}
// 3) partner zvao, ja prvi na štihu, solo 7 aduta -> podigravam
{const g=g0({});g.hands[2]=['H7','SA','S8','D7','D8','C7','C9','CQ'];t('solo 7 se podigrava',E.knowledgeMove(g,2,g.hands[2]),'H7');}
// 4) solo 9 bez poznatog dečka -> ne podigrava
{const g=g0({});g.hands[2]=['H9','SA','S8','D7','D8','C7','C9','CQ'];t('solo 9 bez dečka se ne podigrava',E.knowledgeMove(g,2,g.hands[2])==='H9'?'H9':'ne','ne');}
// 5) solo 9, partner pokazao dečka zvanjem -> podigrava
{const g=g0({});g.known[0]=['HJ','HQ','HK'];g.hands[2]=['H9','SA','S8','D7','D8','C7','C9','CQ'];t('solo 9 uz partnerovog dečka',E.knowledgeMove(g,2,g.hands[2]),'H9');}
// 6) partner zvao na mus -> podigravam aduta
{const g=g0({dealer:0,bids:['H','pass','pass','pass']});g.hands[2]=['H8','HQ','SA','S8','D7','C7','C9','CQ'];t('na mus se podigrava adut',E.knowledgeMove(g,2,g.hands[2])[0],'H');}
// 7) partner otvorio pik, ja pokupio -> vraćam pik
{const g=g0({callerSeat:1,caller:1,bids:[null,'H',null,null]});g.hands[2]=['S7','SQ','D7','D8','C7','C9','CQ'];g.played=['SK','S8','SA','S9'];
 g.lastTrick={cards:['SK','S8','SA','S9'],seats:[0,1,2,3],winner:2,pts:15};t('vraćanje partnerove boje',E.knowledgeMove(g,2,g.hands[2])[0],'S');}
// 8) zvanje: A,10,Q u adutu bez drugih aseva -> ne zove; 7,8,9 bez pratnje -> ne zove; dečko+2 mala+2 strana asa -> zove
{const g=g0({phase:'bid',trump:null,bidTurn:1,dealer:0,opts:Object.assign(E.newMatch().opts,{level:'easy'})});
 g.hands[1]=['HA','H10','HQ','S7','D8','C9'];t('ne zove se na asa (A,10,Q)',String(E.aiBid(g,1)),['null']);
 g.hands[1]=['H7','H8','H9','S7','D8','C9'];t('7,8,9 bez pratnje',String(E.aiBid(g,1)),['null']);
 g.hands[1]=['HJ','H7','H8','SA','DA','C9'];t('dečko+2 mala+2 strana asa',String(E.aiBid(g,1)),'H');
 g.opts.level='hard';t('isto na razini Jako',String(E.aiBid(g,1)),'H');
 g.hands[1]=['HA','H10','HQ','S7','D8','C9'];t('Jako: ne zove na asa',String(E.aiBid(g,1)),'null');}
console.log(`\n${ok} prošlo, ${bad} palo`);
// 9) štiglja: zvanje para bez ijednog štiha upisuje protivnik
{const c2={console,Date,Math,JSON,crypto:require('crypto').webcrypto};vm.createContext(c2);
 vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../web/js/engine.js'),'utf8')+';this.F={confirmDecl,scoreHand};',c2);
 const d=c2.F.confirmDecl([0,20],[8,0]);t('štiglja: protivničko zvanje ide nama',d.join('/'),'20/0');
 t('štiglja: ukupno 272',c2.F.scoreHand([162,0],d,[0,0],[90,0],0).final.join('/'),'272/0');
 t('štiglja: protivnička bela ide nama',c2.F.confirmDecl([0,20],[8,0]).join('/'),'20/0');
 t('zvanje s jednim štihom ostaje',c2.F.confirmDecl([0,20],[7,1]).join('/'),'0/20');
 console.log(`\n${ok} prošlo, ${bad} palo`);}
