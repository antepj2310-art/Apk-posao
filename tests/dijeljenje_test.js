// Provjera pravednosti dijeljenja: svaka karta mora jednako često završiti kod svakog igrača
// (hi-kvadrat test), a jaki adutski dečki ne smiju češće dolaziti nijednom mjestu.
const fs=require('fs'),vm=require('vm');const c={console,Date,Math,JSON,crypto:require('crypto').webcrypto};vm.createContext(c);
vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../web/js/engine.js'),'utf8')+';this.E={newMatch,dealHand,DECK};',c);
const {newMatch,dealHand,DECK}=c.E;const N=200000;
const cnt={};for(const k of DECK)cnt[k]=[0,0,0,0];const jacks=[0,0,0,0];
const g=newMatch({});
for(let n=0;n<N;n++){g.dealer=n%4;dealHand(g);
  for(let p=0;p<4;p++){for(const k of g.hands[p].concat(g.talon[p]))cnt[k][p]++;jacks[p]+=g.hands[p].concat(g.talon[p]).filter(k=>k[1]==='J').length;}}
let chi=0;for(const k of DECK)for(let p=0;p<4;p++){const e=N/4;chi+=(cnt[k][p]-e)**2/e;}
// 32 karte x 3 stupnja slobode = 96; granica p=0.001 je ~140
console.log('hi-kvadrat',chi.toFixed(1),'(očekivano ~96, granica 140)');
console.log('dečki po mjestu (očekivano 1.000):',jacks.map(j=>(j/N).toFixed(3)).join(' '));
if(chi>140){console.log('PALO');process.exit(1);}console.log('PROŠLO');
