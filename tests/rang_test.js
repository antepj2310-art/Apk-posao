// Rang (OpenSkill): izračun mora odgovarati službenoj biblioteci openskill 5.2.0
const R=require('../web/js/rating.js');
let ok=0,bad=0;const t=(n,got,exp)=>{const p=got===exp;p?ok++:bad++;console.log((p?'OK  ':'GREŠKA ')+n+': '+got+(p?'':' (očekivano '+exp+')'));};
const f=x=>JSON.stringify(x.map(tm=>tm.map(r=>[+r.mu.toFixed(4),+r.sigma.toFixed(4)])));
const a=[{mu:25,sigma:25/3},{mu:30,sigma:4}],b=[{mu:20,sigma:6},{mu:27,sigma:2}];
// vrijednosti izračunate bibliotekom openskill 5.2.0 (os.rate)
t('pobjeda prvog para kao openskill',f(R.rate([a,b],0)),'[[[26.9043,8.0292],[30.4389,3.9676]],[[19.0127,5.9237],[26.8901,1.9989]]]');
t('pobjeda drugog para kao openskill',f(R.rate([a,b],1)),'[[[21.417,8.0292],[29.1742,3.9676]],[[21.8576,5.9237],[27.2067,1.9989]]]');
t('novi igrač ima 1000 bodova',R.points(R.fresh()),1000);
t('nepostojeći zapis = novi igrač',R.points(null),1000);
t('rangovi',[1000,1450,1650,1800,1950].map(p=>R.tier(p).name).join(','),'Bronca,Srebro,Zlato,Platina,Majstor bele');
const n=R.rate([[R.fresh(),R.fresh()],[R.fresh(),R.fresh()]],0);
t('pobjeda podiže, poraz spušta',R.points(n[0][0])>1000&&R.points(n[1][0])<1000,true);
console.log(`\n${ok} prošlo, ${bad} palo`);process.exitCode=bad?1:0;
