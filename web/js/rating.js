'use strict';
/* =====================================================================
   RANG IGRAČA – OpenSkill (Weng–Lin, model Plackett–Luce)
   Isti izračun kao biblioteka openskill (MIT licenca), napisan za dva para:
   svaki igrač ima procjenu znanja mu i nesigurnost sigma. Pobjeda nad jačima
   donosi više, a dok je nesigurnost velika, rang se brže mijenja.
   Prikazuje se oprezna vrijednost mu − 3·sigma, pretvorena u bodove.
   ===================================================================== */
const Rating=(function(){
  const MU=25,SIGMA=25/3,BETA=SIGMA/2,KAPPA=0.0001,TAU=MU/300;
  const fresh=()=>({mu:MU,sigma:SIGMA});
  const num=(v,d)=>typeof v==='number'&&isFinite(v)?v:d;
  const norm=r=>({mu:num(r&&r.mu,MU),sigma:Math.max(0.5,num(r&&r.sigma,SIGMA))});
  // teams: [[r,r],[r,r]], winner: 0 ili 1 → nove procjene istim redom
  function rate(teams,winner){
    const T=teams.map(t=>t.map(r=>{const x=norm(r);return{mu:x.mu,sigma:Math.sqrt(x.sigma*x.sigma+TAU*TAU)};}));
    const rank=[winner===0?0:1,winner===0?1:0];
    const tm=T.map(t=>t.reduce((a,r)=>a+r.mu,0)),ts=T.map(t=>t.reduce((a,r)=>a+r.sigma*r.sigma,0));
    const c=Math.sqrt(ts.reduce((a,s)=>a+s+BETA*BETA,0));
    const sumQ=[0,1].map(q=>[0,1].reduce((a,i)=>rank[i]>=rank[q]?a+Math.exp(tm[i]/c):a,0));
    const A=[0,1].map(i=>[0,1].filter(q=>rank[q]===rank[i]).length);
    return T.map((team,i)=>{
      let omega=0,delta=0;
      for(const q of [0,1]){
        if(rank[q]>rank[i])continue;
        const quo=Math.exp(tm[i]/c)/sumQ[q];
        omega+=(q===i?1-quo:-quo)/A[q];
        delta+=quo*(1-quo)/A[q];
      }
      const gamma=Math.sqrt(ts[i])/c;
      omega*=ts[i]/c;delta*=gamma*ts[i]/(c*c);
      return team.map(r=>({mu:r.mu+r.sigma*r.sigma/ts[i]*omega,sigma:r.sigma*Math.sqrt(Math.max(1-r.sigma*r.sigma/ts[i]*delta,KAPPA))}));
    });
  }
  // bodovi za prikaz: novi igrač 1000
  const points=r=>{const x=norm(r);return Math.round(1000+40*(x.mu-3*x.sigma));};
  const QUALIFY=10;   // partija do ulaska na rang listu
  const TIERS=[{min:1950,icon:'👑',name:'Majstor bele'},{min:1800,icon:'💎',name:'Platina'},{min:1650,icon:'🥇',name:'Zlato'},{min:1450,icon:'🥈',name:'Srebro'},{min:-1e9,icon:'🥉',name:'Bronca'}];
  const tier=p=>TIERS.find(x=>p>=x.min);
  return{MU,SIGMA,fresh,norm,rate,points,tier,TIERS,QUALIFY};
})();
if(typeof module!=='undefined')module.exports=Rating;
