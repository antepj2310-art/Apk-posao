'use strict';
/* =====================================================================
   ONLINE BELOT
   - Soba: kod od 5 znakova. U čekaonici se bira mjesto, domaćin bira pravila.
   - Domaćin (mobitel koji je napravio sobu) drži cijelu partiju, provjerava
     poteze i igra za prazna mjesta i za igrače koji su se odspojili.
   - Ostali šalju poteze u rooms/{kod}/actions i vide samo javno stanje i svoje karte.
   Podaci u bazi:
     rooms/{kod}/meta              {host, status:'lobby'|'playing', created, rules, seats:{s0..s3:{uid,name}}}
     rooms/{kod}/state             javno stanje (JSON tekst) – publicOf()
     rooms/{kod}/hands/{uid}       karte jednog igrača (JSON tekst), čita ih samo on
     rooms/{kod}/hostdata          cijela partija (JSON tekst), samo za domaćina
     rooms/{kod}/actions/{id}      potezi igrača {uid,type,...}
     rooms/{kod}/presence/{uid}    tko je spojen (briše se sam kad se veza prekine)
   ===================================================================== */
const Online=(function(){
  const CODE_CHARS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const OFFLINE_MS=5000;          // nakon toliko sekundi bez veze za igrača igra računalo
  const DECLARE_MS=15000;         // najdulje gledanje zvanja prije početka igre
  const ROOM_TTL=24*3600*1000;    // starija soba se smije ponovno iskoristiti
  const RULE_KEYS=['limit','level','stiglja','overtrump','trumpPriority','turnTime'];

  const store=()=>NetDB.isLocal()?sessionStorage:localStorage;
  const getName=()=>store().getItem('belot.name')||'';
  const setName=n=>store().setItem('belot.name',n);
  const getReg=()=>store().getItem('belot.reg')||'';      // ime prijavljenog igrača (prazno = nije prijavljen)
  const setReg=n=>{if(n){store().setItem('belot.reg',n);setName(n);}else store().removeItem('belot.reg');if(UI.home&&typeof renderHome==='function')renderHome();};
  const saveRoom=c=>{if(c)store().setItem('belot.room',c);else store().removeItem('belot.room');};
  const clean=o=>JSON.parse(JSON.stringify(o));

  let db=null;      // veza s bazom (NetDB)
  let R=null;       // trenutna soba
  let SOLO=null;    // igra protiv računala, vraća se nakon izlaska iz sobe

  let dbP=null;   // jedno spajanje za sve (inače bi se istovremeno napravile dvije prijave)
  async function connect(){if(db)return db;if(!dbP)dbP=NetDB.connect().then(d=>(db=d),e=>{dbP=null;throw e;});return dbP;}
  const seatsOf=m=>[0,1,2,3].map(i=>(m&&m.seats&&m.seats['s'+i])||null);
  const seatOfUid=(m,uid)=>seatsOf(m).findIndex(s=>s&&s.uid===uid);
  // Računalni igrači imaju različita imena (po sjedalu), da se zna tko je što zvao.
  // U stanje se upisuje oznaka #bot0..#bot3, a svaki igrač vidi ime na svom jeziku.
  const namesOf=m=>seatsOf(m).map((s,i)=>s?String(s.name||t('Igrač')).slice(0,16):'#bot'+i);
  const PLAYER=()=>getName()||t('Igrač');
  function randCode(){let c='';for(let i=0;i<5;i++)c+=CODE_CHARS[Math.floor(Math.random()*CODE_CHARS.length)];return c;}
  function errText(e){
    const m=String(e&&e.message||e);
    if(/permission/i.test(m))return t('Baza je odbila zahtjev (sigurnosna pravila). Možda je mjesto upravo zauzeto – pokušaj ponovno.');
    if(/network|offline|failed to fetch|učitati/i.test(m))return t('Nema veze s internetom.');
    return m;
  }
  function emptyView(){
    const g=newMatch(DEFAULT_RULES,['Ti','','','']);
    Object.assign(g,{mid:'',hands:[[],[],[],[]],counts:[0,0,0,0],trick:[],trickSeats:[],bids:[null,null,null,null],dealer:-1,cardPts:[0,0],decl:null,trump:null,auto:[false,false,false,false]});
    return g;
  }

  /* ---------------- početni prozor ---------------- */
  function showHome(msg){
    if(!NetDB.available()){
      openModal('<h2>'+t('Igraj online')+'</h2><p>'+t('Online igra još nije podešena: vlasnik aplikacije treba napraviti besplatni Firebase projekt i upisati podatke u web/firebase-config.js (upute su u README.md).')+'</p>'+
        '<p style="font-size:13px;color:#666">'+t('Za probu na jednom računalu otvori igru s dodatkom ?local=1 u adresi, u više kartica preglednika.')+'</p>'+
        '<div class="btns"><button class="btn" data-m="close">'+t('Zatvori')+'</button></div>',()=>closeModal(),true);
      return;
    }
    openModal('<h2>'+t('Igraj online')+'</h2>'+
      (NetDB.isLocal()?'<p class="note">'+t('Lokalni test: svaka kartica preglednika je jedan igrač.')+'</p>':'')+
      (msg?'<div class="verdict bad" style="font-size:14px">'+esc(msg)+'</div>':'')+
      '<label class="fld">'+t('Tvoje ime')+'<input id="onName" maxlength="16" autocomplete="off" value="'+esc(getName())+'"'+(getReg()?' readonly':'')+' placeholder="'+esc(t('npr. {n}',{n:NAMES[langCode()].example}))+'"></label>'+
      (getReg()?'<p class="note" style="margin-top:-4px">'+t('Prijavljen si – ime je vezano uz tvoj račun.')+'</p>':'')+
      '<div class="btns"><button class="btn gold" data-m="list">🏛 '+t('Lobby – dostupne sobe')+'</button>'+
      '<div class="row2"><button class="btn" data-m="createPub">'+t('Napravi javnu sobu')+'</button><button class="btn" data-m="createPriv">'+t('Napravi privatnu sobu')+'</button></div></div>'+
      '<p class="note" style="margin-top:6px">'+t('Javna soba se vidi u lobbyju i svatko može ući. U privatnu se ulazi samo kodom.')+'</p>'+
      '<div class="or">'+t('ili uđi u privatnu sobu kodom')+'</div>'+
      '<label class="fld">'+t('Kod sobe')+'<input id="onCode" class="codein" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="ABCDE"></label>'+
      '<div class="btns"><button class="btn" data-m="join">'+t('Uđi kodom')+'</button><button class="btn ghost" style="color:#0a4f33" data-m="close">'+t('Odustani')+'</button></div>',
    a=>{
      if(a==='close'){closeModal();return;}
      const name=$('#onName').value.trim().slice(0,16);
      if(!name){toast(t('Upiši svoje ime.'));$('#onName').focus();return;}
      setName(name);
      if(a==='createPub'||a==='createPriv')createRoom(name,a==='createPub');
      else if(a==='list')showRoomList();
      else if(a==='join'){
        const code=$('#onCode').value.trim().toUpperCase();
        if(!/^[A-Z0-9]{5}$/.test(code)){toast(t('Kod sobe ima 5 znakova.'));return;}
        joinRoom(code,name);
      }
    },true);
  }
  function busy(title){openModal('<h2>'+title+'</h2><p style="text-align:center">'+t('Pričekaj trenutak…')+'</p>',null,false,'busy');}

  /* ---------------- lobby: popis javnih soba ---------------- */
  let listOff=null;
  function stopList(){if(listOff){listOff();listOff=null;}}
  async function showRoomList(){
    busy(t('Učitavanje soba…'));
    try{await connect();}catch(e){showHome(errText(e));return;}
    stopList();
    let last=null;
    const draw=list=>{
      last=list;
      if(UI.modalKind!=='roomlist'&&UI.modalKind!=='busy'){stopList();return;}
      const rooms=Object.entries(list||{}).map(([code,r])=>Object.assign({code},r))
        .filter(r=>r&&r.host&&db.now()-(r.created||0)<ROOM_TTL)
        .sort((a,b)=>(a.status==='lobby'?0:1)-(b.status==='lobby'?0:1)||(b.created||0)-(a.created||0));
      const TIERS=[['all',t('Sve'),()=>true],['0',t('Bez uloga'),x=>!x],['low',t('Početnici'),x=>x>0&&x<=100],['mid',t('Kafana'),x=>x>=200&&x<=500],['high',t('Majstori'),x=>x>=1000]];
      const tier=TIERS.find(x=>x[0]===(UI.roomTier||'all'))||TIERS[0];
      const chips='<div class="tchips">'+TIERS.map(([id,l,f])=>{const n=rooms.filter(r=>f(+r.stake||0)).length;return '<button class="'+(id===tier[0]?'on':'')+'" data-m="tier:'+id+'">'+l+' <small>'+n+'</small></button>';}).join('')+'</div>'+
        '<p class="note" style="font-size:12px;margin-top:-2px">'+t('Početnici: ulog 50–100 · Kafana: 200–500 · Majstori: 1000 i više')+'</p>';
      let rows='';
      for(const r of rooms.filter(r=>tier[2](+r.stake||0))){
        const free=4-(r.players||0);
        rows+='<div class="lroom"><div><b>'+esc(r.host)+'</b><small>'+t('{n}/4 igrača',{n:r.players||0})+' · '+(r.status==='lobby'?t('čeka igrače'):t('igra u tijeku'))+
          ' · '+t('do {n}',{n:r.limit||1001})+(r.turnTime?' · '+r.turnTime+' s':'')+(r.stake?' · 🪙 '+r.stake:'')+'</small></div>'+
          (free>0?'<button class="btn" data-m="join:'+esc(r.code)+'">'+t('Uđi')+'</button>':'<span class="full">'+t('puna')+'</span>')+'</div>';
      }
      if(!rows)rows='<p class="note" style="text-align:center;padding:14px 0">'+t('Trenutno nema javnih soba.')+'<br>'+t('Napravi svoju javnu sobu pa će je drugi vidjeti ovdje.')+'</p>';
      const sc=UI.modalKind==='roomlist'?($('#modal .modal')||{}).scrollTop:0;
      openModal('<h2>🏛 Lobby</h2><p class="note">'+t('Javne sobe – popis se sam osvježava. U sobu u tijeku ulaziš na mjesto računala.')+'</p>'+chips+rows+
        '<div class="btns"><button class="btn gold" data-m="createPub">'+t('Napravi javnu sobu')+'</button><button class="btn ghost" style="color:#0a4f33" data-m="back">'+t('Natrag')+'</button></div>',
        a=>{
          if(a.startsWith('tier:')){UI.roomTier=a.slice(5);draw(last);}
          else if(a.startsWith('join:')){stopList();joinRoom(a.slice(5),PLAYER());}
          else if(a==='createPub'){stopList();createRoom(PLAYER(),true);}
          else{stopList();showHome();}
        },true,'roomlist');
      if(sc)$('#modal .modal').scrollTop=sc;
    };
    listOff=db.on('lobby',draw);
  }

  async function createRoom(name,isPublic){
    busy(t('Spajanje…'));
    try{
      await connect();
      let code=null;
      for(let i=0;i<12&&!code;i++){
        const c=randCode(),m=await db.get('rooms/'+c+'/meta');
        if(!m||db.now()-(m.created||0)>ROOM_TTL)code=c;
      }
      if(!code)throw new Error(t('Pokušaj ponovno.'));
      const rules={};const src=Object.assign({},DEFAULT_RULES,SETTINGS);
      for(const k of RULE_KEYS)rules[k]=src[k];
      await walletGet().catch(()=>null);
      await db.set('rooms/'+code+'/meta',{host:db.uid,status:'lobby',created:db.now(),public:!!isPublic,rules,stake:0,seats:{s0:mySeat(name)}});
      await db.update('rooms/'+code,{state:null,hands:null,hostdata:null,actions:null});
      await enterRoom(code);
    }catch(e){showHome(errText(e));}
  }
  async function joinRoom(code,name){
    busy(t('Ulazak u sobu {c}…',{c:code}));
    try{
      await connect();
      for(let attempt=0;;attempt++){
        const m=await db.get('rooms/'+code+'/meta');
        if(!m)throw new Error(t('Soba {c} ne postoji.',{c:code}));
        const s=seatOfUid(m,db.uid);
        if(s>=0){if(m.seats['s'+s].name!==name)await db.set('rooms/'+code+'/meta/seats/s'+s,mySeat(name));break;}
        const S=+m.stake||0;
        if(S>0){const w=await walletGet().catch(()=>null);if(!w||w.coins<2*S)throw new Error(t('Za ovu sobu trebaš barem {n} zlatnika (ulog {s} smije biti najviše pola tvojih zlatnika).',{n:2*S,s:S}));}
        const free=[2,1,3,0].filter(i=>!seatsOf(m)[i]);
        if(!free.length)throw new Error(t('Soba {c} je puna.',{c:code}));
        try{await db.set('rooms/'+code+'/meta/seats/s'+free[0],mySeat(name));break;}
        catch(e){if(attempt>=2)throw e;}   // netko je istovremeno sjeo na to mjesto
      }
      await enterRoom(code);
    }catch(e){showHome(errText(e));}
  }

  /* ---------------- soba ---------------- */
  async function enterRoom(code){
    if(R)stop();
    if(!NET)SOLO=G;
    const P='rooms/'+code+'/';
    R={code,P,uid:db.uid,meta:null,presence:{},pubStr:null,handStr:null,offs:[],host:null,evId:undefined,pending:null};
    saveRoom(code);
    socialUpdate();
    NET=API;
    hideHome();
    clearTimeout(UI.timer);UI.timer=null;
    G=emptyView();UI.resultKey=null;$('#trick').innerHTML='';
    closeModal();render();
    const r=R;
    r.offs.push(db.presence(P+'presence/'+r.uid,{name:PLAYER(),t:db.now()}));
    r.offs.push(db.on(P+'meta',m=>{if(R===r)onMeta(m);}));
    r.offs.push(db.on(P+'presence',p=>{if(R===r){r.presence=p||{};onPresence();}}));
    r.offs.push(db.on(P+'state',s=>{if(R===r&&typeof s==='string'&&s!==r.pubStr){r.pubStr=s;rebuild();}}));
    r.offs.push(db.on(P+'hands/'+r.uid,h=>{if(R===r&&typeof h==='string'&&h!==r.handStr){r.handStr=h;rebuild();}}));
    r.tickIv=setInterval(()=>{if(R===r&&G&&G.deadline>0&&r.meta&&r.meta.status==='playing'){render();if(G.phase==='declare'||G.phase==='declChoice')renderPanel();}},1000);
  }
  function stop(){
    const r=R;if(!r)return;
    R=null;NET=null;
    clearInterval(r.tickIv);
    if(r.host)clearTimeout(r.host.timer);
    r.offs.forEach(f=>{try{f();}catch(e){}});
    return r;
  }
  async function leave(byUser,msg){
    const r=stop();if(!r)return;
    saveRoom(null);
    socialUpdate();
    G=SOLO||G;SOLO=null;UI.resultKey=null;UI.collecting=false;$('#trick').innerHTML='';
    closeModal();showHomeScreen();
    if(msg)toast(msg,3000);
    try{
      await db.remove(r.P+'presence/'+r.uid);
      if(byUser&&r.meta){
        if(r.meta.host===r.uid){await db.remove('lobby/'+r.code).catch(()=>{});await db.remove('rooms/'+r.code);}
        else{const s=seatOfUid(r.meta,r.uid);if(s>=0)await db.remove(r.P+'meta/seats/s'+s);}
      }
    }catch(e){}
  }
  function onMeta(m){
    if(!m){leave(false,t('Soba {c} je zatvorena.',{c:R.code}));return;}
    const old=R.meta;R.meta=m;
    const wasHost=!!R.host;
    if(seatOfUid(m,R.uid)<0){leave(false,t('Više nisi za stolom u sobi {c}.',{c:R.code}));return;}
    if(m.host===R.uid)hostOnMeta(old,m,wasHost);
    if(m.status==='lobby'){
      if(old&&old.status==='playing'){R.pubStr=null;R.handStr=null;G=emptyView();UI.resultKey=null;$('#trick').innerHTML='';render();}
      showLobby();
    }else{
      if(UI.modalKind==='lobby')closeModal();
      rebuild();
    }
  }
  function onPresence(){
    if(!R.meta)return;
    if(R.host)hostChanged();
    if(R.meta.status==='lobby')showLobby();
    else render();
  }

  /* ---------------- čekaonica ---------------- */
  function showLobby(){
    const m=R.meta,seats=seatsOf(m),my=seatOfUid(m,R.uid),host=m.host===R.uid;
    const seatBtn=i=>{
      const s=seats[i],me=i===my;let av,nm,sub;
      if(s){
        const on=s.uid===R.uid||R.presence[s.uid];
        av='<span class="lav'+(me?' me':'')+(s.av&&/^k/.test(s.av)?' ch':'')+'">'+(s.av&&avHTML(s.av)?avHTML(s.av):esc(String(s.name||'?').trim().charAt(0).toUpperCase()))+'</span>';
        nm=esc(s.name)+(s.uid===m.host?' 👑':'');
        sub=me?t('ti'):on?'':t('nije spojen');
      }else{av='<span class="lav free">+</span>';nm=esc(displayName('#bot'+i,i));sub=t('računalo');}
      return '<button class="lsl'+(s?'':' free')+(me?' me':'')+'" data-m="seat'+i+'">'+av+'<span class="lnm"><b>'+nm+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span></button>';
    };
    const team=(cls,lbl,a,b)=>'<div class="lteam '+cls+'"><div class="ltl">'+lbl+'</div>'+seatBtn(a)+seatBtn(b)+'</div>';
    const r=Object.assign({},DEFAULT_RULES,m.rules||{});
    const sel=(k,opts)=>'<select data-r="'+k+'"'+(host?'':' disabled')+'>'+opts.map(o=>'<option value="'+o[0]+'"'+(String(r[k])===String(o[0])?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>';
    const chk=k=>'<input type="checkbox" data-r="'+k+'"'+(r[k]?' checked':'')+(host?'':' disabled')+'>';
    const humans=seats.filter(Boolean).length,S=+m.stake||0;
    const head=m.public
      ?'<h2>'+t('Javna soba')+'</h2><p class="lsub">'+t('Vidi se na popisu soba – igrači ulaze sami.')+'</p>'
      :'<h2>'+t('Privatna soba')+'</h2><div class="lcode"><small>'+t('KOD SOBE')+'</small><b>'+R.code+'</b>'+
        '<div class="lacts"><button data-m="copy">'+t('Kopiraj')+'</button><button data-m="share">'+t('Pošalji')+'</button><button data-m="friends">'+t('Pozovi prijatelja')+'</button></div></div>';
    const html='<button class="mx" data-m="leave" aria-label="'+esc(t('Izađi iz sobe'))+'">✕</button>'+head+
      '<div class="lteams">'+team('mi',TEAM_NAMES[0],my,(my+2)%4)+team('oni',TEAM_NAMES[1],(my+1)%4,(my+3)%4)+'</div>'+
      '<p class="lhint">'+t('Partner ti sjedi nasuprot. Dodirni prazno mjesto za promjenu mjesta; prazna mjesta igra računalo.')+'</p>'+
      '<div class="lstat"><i class="'+(humans===4?'ok':'')+'"></i>'+(humans===4?t('Svi su za stolom'):t('Čeka se još igrača · {n} od 4',{n:humans}))+'</div>'+
      '<div class="ltiles"><button data-m="rules"><small>'+t('Igra do')+'</small><b>'+r.limit+'</b></button>'+
        '<button class="gold" data-m="rules"><small>'+t('Ulog')+'</small><b>'+(S?'🪙 '+S:t('Bez'))+'</b></button>'+
        '<button data-m="rules"><small>'+t('Računalo')+'</small><b>'+(r.level==='easy'?t('Lagano'):t('Jako'))+'</b></button></div>'+
      '<details class="lrules"'+(R.rulesOpen?' open':'')+'><summary>'+t('Sva pravila')+(host?'':' <small>('+t('bira domaćin')+')</small>')+'</summary>'+
      '<div class="set"><span>'+t('Javna soba')+'<small>'+t('vidi se u lobbyju; inače se ulazi samo kodom')+'</small></span><input type="checkbox" data-pub'+(m.public?' checked':'')+(host?'':' disabled')+'></div>'+
      stakeRow(m,host)+
      '<div class="set"><span>'+t('Igra se do')+'</span>'+sel('limit',[[501,'501'],[701,'701'],[1001,'1001']])+'</div>'+
      '<div class="set"><span>'+t('Računalni igrači')+'</span>'+sel('level',[['easy',t('Lagano')],['hard',t('Jako')]])+'</div>'+
      '<div class="set"><span>'+t('Vrijeme za potez')+'<small>'+t('kad istekne, računalo odigra slabiji potez')+'</small></span>'+sel('turnTime',[[0,t('Bez ograničenja')],[20,'20 s'],[30,'30 s'],[60,'60 s']])+'</div>'+
      '<div class="set"><span>'+t('Štiglja +90')+'</span>'+chk('stiglja')+'</div>'+
      '<div class="set"><span>'+t('Obavezno nadrezivanje')+'</span>'+chk('overtrump')+'</div>'+
      '<div class="set"><span>'+t('Jednako zvanje: prednost adutu')+'</span>'+chk('trumpPriority')+'</div></details>'+
      '<div class="lfoot"><p>'+(isRankedRoom(m)?'🏆 '+t('Rangirana partija: rezultat se upisuje u rang.'):t('Ne broji se za rang – potrebna su 4 igrača u javnoj sobi.'))+'</p>'+
      '<div class="lfb"><button class="btn ghost" data-m="friends">'+t('Pozovi')+'</button>'+
      (host?'<button class="btn lgo" data-m="start">'+t('ZAPOČNI PARTIJU')+'</button>':'<span class="lwait">'+t('Čeka se da domaćin pokrene igru…')+'</span>')+'</div></div>';
    const scroll=UI.modalKind==='lobby'?($('#modal .modal')||{}).scrollTop:0;
    openModal(html,lobbyButton,false,'lobby');
    if(scroll)$('#modal .modal').scrollTop=scroll;
    const det=$('#modal details.lrules');if(det)det.addEventListener('toggle',()=>{R.rulesOpen=det.open;});
    const pub=$('#modal [data-pub]');
    if(host&&pub)pub.addEventListener('change',()=>db.update(R.P+'meta',{public:pub.checked}).catch(e=>toast(errText(e))));
    const sk=$('#modal [data-stake]');
    if(host&&sk)sk.addEventListener('change',()=>db.update(R.P+'meta',{stake:parseInt(sk.value,10)||0}).catch(e=>toast(errText(e))));
    syncSeatCoins();
    if(host)$$('#modal [data-r]').forEach(el=>el.addEventListener('change',()=>{
      const k=el.dataset.r;let v=el.type==='checkbox'?el.checked:el.value;
      if(k==='limit'||k==='turnTime')v=parseInt(v,10);
      db.update(R.P+'meta/rules',{[k]:v}).catch(e=>toast(errText(e)));
    }));
  }
  function lobbyButton(a){
    if(a.startsWith('seat')){
      const i=+a.slice(4),m=R.meta,my=seatOfUid(m,R.uid);
      if(i===my||seatsOf(m)[i])return;
      db.update(R.P+'meta/seats',{['s'+i]:mySeat(),['s'+my]:null}).catch(e=>toast(errText(e)));
    }else if(a==='start'){
      const m=R.meta,S=+m.stake||0,seats=seatsOf(m);
      if(S>0&&seats.every(Boolean)){
        const poor=seats.find(s=>typeof s.coins!=='number'||s.coins<2*S);
        if(poor){toast(t('{n} nema dovoljno zlatnika za ulog {s} (ulog smije biti najviše pola zlatnika).',{n:esc(poor.name),s:S}),3500);return;}
      }
      hostStart();
    }
    else if(a==='share')shareCode();
    else if(a==='copy'){if(navigator.clipboard)navigator.clipboard.writeText(R.code).then(()=>toast(t('Kod {c} je kopiran.',{c:R.code})),()=>toast(t('Kod sobe: {c}',{c:R.code}),3000));else toast(t('Kod sobe: {c}',{c:R.code}),3000);}
    else if(a==='rules'){const d=$('#modal details.lrules');if(d){d.open=true;R.rulesOpen=true;d.scrollIntoView({behavior:'smooth',block:'start'});}}
    else if(a==='friends')showFriends();
    else if(a==='leave')confirmLeave();
  }
  function shareCode(){
    const text=t('Igraj Belot sa mnom! Kod sobe: {c}',{c:R.code});
    if(navigator.share)navigator.share({text}).catch(()=>{});
    else if(navigator.clipboard)navigator.clipboard.writeText(R.code).then(()=>toast(t('Kod {c} je kopiran.',{c:R.code})),()=>toast(t('Kod sobe: {c}',{c:R.code}),3000));
    else toast(t('Kod sobe: {c}',{c:R.code}),3000);
  }
  function confirmLeave(){
    const host=R.meta&&R.meta.host===R.uid;
    const back=()=>{if(R.meta.status==='lobby')showLobby();else{closeModal();UI.resultKey=null;tick();}};
    openModal('<h2>'+t('Izaći iz sobe?')+'</h2><p style="text-align:center">'+(host?t('Ti si domaćin – soba će se zatvoriti za sve igrače.'):t('Na tvoje mjesto sjest će računalo. Možeš se vratiti kodom {c} ako je mjesto slobodno.',{c:'<b>'+R.code+'</b>'}))+'</p>'+
      '<div class="btns row2"><button class="btn ghost" style="color:#0a4f33" data-m="no">'+t('Ostani')+'</button><button class="btn gold" data-m="yes">'+t('Izađi')+'</button></div>',
      a=>{if(a==='yes')leave(true);else back();},false,'confirm');
  }

  /* ---------------- prikaz partije kod svakog igrača ---------------- */
  function rebuild(){
    if(!R||!R.meta||R.meta.status!=='playing'||!R.pubStr)return;
    const me=seatOfUid(R.meta,R.uid);if(me<0)return;
    let pub;try{pub=JSON.parse(R.pubStr);}catch(e){return;}
    let hand=[];
    try{const h=JSON.parse(R.handStr||'null');if(h&&h.mid===pub.mid&&h.handNo===pub.handNo)hand=h.hand||[];}catch(e){}
    if(pub.ranked&&Array.isArray(pub.uids)&&pub.uids[me]===R.uid){if(pub.phase==='matchEnd')rankFinish(pub,me);else rankStart(pub,me);}
    if(pub.stake&&Array.isArray(pub.uids)&&pub.uids[me]===R.uid){if(pub.phase==='matchEnd')stakeFinish(pub);else stakeStart(pub);}
    const V=toView(pub,me,hand);
    V.auto=pub.auto?[0,1,2,3].map(i=>pub.auto[(i+me)%4]):[false,false,false,false];
    V.avs=[0,1,2,3].map(i=>(pub.avs&&pub.avs[(i+me)%4])||null);
    // emoji i poruke za stolom
    const em=pub.emo;
    if(em&&R.emoId!==undefined&&em.id!==R.emoId&&EMO_ALL.includes(em.k))bubble((em.s-me+4)%4,esc(t(em.k)),2600);
    R.emoId=em?em.id:0;
    applyView(V);
  }
  function applyView(V){
    if(UI.collecting){R.pending=V;return;}
    const prev=G&&G.mid?G:null;
    if(V.ev&&V.ev.id&&R.evId!==undefined&&V.ev.id!==R.evId){
      const e=V.ev;
      if(e.kind==='call')bubble(e.seat,(e.mus?t('Mus')+': ':'')+suitSpan(e.suit)+' '+SUIT_NAME[e.suit]+'!',1800);
      else if(e.kind==='bela')bubble(e.seat,t('Bela!')+' +20',1800);
    }
    R.evId=V.ev?V.ev.id:0;
    // štih je odnesen: kratko pokaži kome ide
    if(prev&&prev.mid===V.mid&&prev.handNo===V.handNo&&prev.trick.length===4&&V.trickNo===prev.trickNo+1&&V.lastTrick){
      const r=R;
      animateCollect(V.lastTrick.winner,()=>{
        if(R!==r)return;
        const nx=r.pending||V;r.pending=null;
        G=null;applyView(nx);
      });
      return;
    }
    if(prev&&(prev.mid!==V.mid||prev.handNo!==V.handNo))$('#trick').innerHTML='';
    G=V;tick();
  }
  function netTick(){
    if(!R||!R.meta||R.meta.status!=='playing'||!G.mid)return;
    if(G.phase==='play'&&G.trick.length===4)highlightWinner();
    if(G.phase==='handEnd'||G.phase==='matchEnd')showResult();
    else if(UI.modalKind==='result'||UI.modalKind==='sheetEnd'){closeModal();UI.resultKey=null;}
  }
  function waitingFor(){
    const w=[];for(let p=0;p<4;p++)if(!G.auto[p]&&!G.ready[p])w.push(p===0?t('tebe'):nm(p));
    return w.join(', ');
  }
  function handEndButtons(){
    return '<div class="rfb"><button class="btn ghost rsh" data-m="sheet" aria-label="'+esc(t('Bodovna lista'))+'">≡</button>'+
      (!G.ready[0]?'<button class="btn rgo" data-m="next">'+t('SLJEDEĆE DIJELJENJE')+'</button>':'<span class="rwait">'+t('Čeka se: {w}',{w:waitingFor()})+'</span>')+'</div>';
  }
  function endInfo(){
    const o={},c=R&&R.stakeChange,k=R&&R.rankChange,notes=[];
    if(c&&!c.none){if(c.back)notes.push('🪙 '+t('Ulog {s} je vraćen (netko je izašao ili je neriješeno).',{s:c.back}));else o.coins=c.d;}
    if(k){if(k.none)notes.push(t('Partija se ne broji za rang: netko je izašao ili je neriješeno.'));else{o.rank=k.to-k.from;const tr=Rating.tier(k.to);notes.push(t('Rang: {a} → {b} ({d})',{a:k.from,b:'<b>'+k.to+'</b>',d:(o.rank>=0?'+':'')+o.rank})+' · '+tr.icon+' '+t(tr.name));}}
    if(o.coins!=null&&W)notes.push('🪙 '+t('Sada imaš {n}',{n:fmt(W.coins)}));
    o.note=notes.join('<br>');return o;
  }
  function matchEndButtons(){
    let h='<div class="rfb">';
    if(R.meta.host===R.uid)h+='<button class="btn ghost" data-m="lobby">'+t('Čekaonica')+'</button><button class="btn rgo" data-m="again">'+t('REVANŠ')+'</button>';
    else h+='<span class="rwait">'+t('Domaćin može pokrenuti novu partiju.')+'</span>';
    return h+'</div><div class="row2" style="display:flex;justify-content:center;gap:4px"><button class="rlink" data-m="sheet">'+t('Bodovna lista')+' ›</button><button class="rlink" data-m="leave">'+t('Izađi iz sobe')+'</button></div>';
  }
  function onButton(a){
    if(a==='next')send('ready',{});
    else if(a==='again'){
      // s ulogom se nova partija pokreće iz čekaonice, gdje se provjere zlatnici svih igrača
      if((+R.meta.stake||0)>0){hostToLobby();toast(t('Provjeri zlatnike igrača pa pokreni novu partiju.'),3000);}
      else hostRematch();
    }
    else if(a==='lobby')hostToLobby();
    else if(a==='leave')confirmLeave();
  }
  function showMenu(){
    const host=R.meta&&R.meta.host===R.uid,playing=R.meta&&R.meta.status==='playing';
    openModal('<h2>'+t('Soba {c}',{c:'<span class="code">'+R.code+'</span>'})+'</h2><div class="btns">'+
      (playing?'<button class="btn" data-m="sheet">📋 '+t('Bodovna lista')+'</button>':'')+
      (playing&&G.lastTrick?'<button class="btn" data-m="last">↺ '+t('Zadnji štih')+'</button>':'')+
      '<button class="btn" data-m="settings">⚙️ '+t('Postavke')+'</button>'+
      '<button class="btn" data-m="rules">📖 '+t('Pravila')+'</button>'+
      '<button class="btn" data-m="share">'+t('Pošalji kod sobe')+'</button>'+
      (host&&playing?'<button class="btn" data-m="lobby">'+t('Prekini partiju (čekaonica)')+'</button>':'')+
      '<button class="btn gold" data-m="leave">'+t('Izađi iz sobe')+'</button>'+
      '<button class="btn ghost" style="color:#0a4f33" data-m="close">'+t('Zatvori')+'</button></div>',
    a=>{
      if(a==='sheet')showSheet();else if(a==='last')showLast();else if(a==='settings')showSettings();else if(a==='rules')showRules();
      else if(a==='share'){closeModal();shareCode();}
      else if(a==='lobby'){closeModal();hostToLobby();}
      else if(a==='leave')confirmLeave();
      else{closeModal();if(R&&R.meta&&R.meta.status==='lobby')showLobby();else{UI.resultKey=null;tick();}}
    },true,'menu');
  }
  function statusLine(sub){
    if(!R||!R.meta)return sub;
    let s=t('Soba {c}',{c:R.code})+' · '+sub;
    if(R.meta.host!==R.uid&&!R.presence[R.meta.host])s+=' · ⚠ '+t('domaćin nije spojen');
    return s;
  }
  function send(type,data){
    if(!R||!G||!G.mid)return;
    const a=clean(Object.assign({uid:R.uid,type,mid:G.mid,handNo:G.handNo,t:db.now()},data||{}));
    if(R.host&&R.host.g)handleAction(a);
    else db.push(R.P+'actions',a);
  }

  /* ---------------- domaćin: vodi partiju ---------------- */
  // zapis javne sobe u lobbyju (briše se sam kad domaćin izgubi vezu)
  function lobbyEntry(){
    const m=R&&R.meta;if(!m||!m.public)return null;
    const seats=seatsOf(m),hs=seats.find(s=>s&&s.uid===m.host);
    return{host:hs?String(hs.name).slice(0,16):t('Domaćin'),players:seats.filter(Boolean).length,status:m.status,
      limit:(m.rules&&m.rules.limit)||1001,turnTime:(m.rules&&m.rules.turnTime)||0,stake:+m.stake||0,created:m.created||db.now()};
  }
  function syncLobby(){
    const H=R&&R.host;if(!H)return;
    const e=lobbyEntry(),k=JSON.stringify(e);
    if(k===H.lobbyKey)return;
    H.lobbyKey=k;
    if(e){
      if(!H.lobbyOff){H.lobbyOff=db.presence('lobby/'+R.code,()=>lobbyEntry());R.offs.push(()=>{H.lobbyOff&&H.lobbyOff();});}
      db.set('lobby/'+R.code,e).catch(()=>{});
    }else db.remove('lobby/'+R.code).catch(()=>{});
  }
  function hostOnMeta(old,m,wasHost){
    if(!R.host){
      R.host={g:null,timer:null,offSince:{},loading:false};
      R.offs.push(db.onChildAdded(R.P+'actions',(k,a)=>{
        db.remove(R.P+'actions/'+k).catch(()=>{});
        if(R&&R.host&&R.host.g)handleAction(a);
      }));
    }
    const H=R.host;
    syncLobby();
    if(m.status==='playing'&&!H.g&&!H.loading){
      // nastavak nakon ponovnog otvaranja aplikacije
      H.loading=true;
      db.get(R.P+'hostdata').then(s=>{
        H.loading=false;
        if(!R||R.host!==H)return;
        if(typeof s==='string'){H.g=JSON.parse(s);hostChanged();}
        else hostToLobby();
      },()=>{H.loading=false;});
    }else if(m.status==='lobby'&&H.g){H.g=null;clearTimeout(H.timer);}
    else if(H.g&&JSON.stringify(old&&old.seats)!==JSON.stringify(m.seats))hostChanged();
  }
  function isAuto(s){
    const st=seatsOf(R.meta)[s];
    if(!st)return true;
    if(st.uid===R.uid)return false;
    const H=R.host;
    if(R.presence[st.uid]){delete H.offSince[st.uid];return false;}
    if(H.offSince[st.uid]===undefined)H.offSince[st.uid]=Date.now();
    return Date.now()-H.offSince[st.uid]>=OFFLINE_MS;
  }
  // za koliko ms neki odspojeni igrač prelazi na računalo (null = nitko)
  function nextOffline(){
    let best=null;
    for(let s=0;s<4;s++){
      const st=seatsOf(R.meta)[s];
      if(!st||st.uid===R.uid||R.presence[st.uid]||isAuto(s))continue;
      const left=OFFLINE_MS-(Date.now()-R.host.offSince[st.uid]);
      if(best===null||left<best)best=left;
    }
    return best;
  }
  function publish(extra){
    const g=R.host.g;
    const pub=publicOf(g);pub.auto=[0,1,2,3].map(isAuto);
    if(g.ranked){pub.ranked=true;pub.uids=g.uids;}
    if(g.stake){pub.stake=g.stake;pub.uids=g.uids;}
    if(g.avs)pub.avs=g.avs;
    if(R.host.emo)pub.emo=R.host.emo;
    const ps=JSON.stringify(pub);
    const up=Object.assign({state:ps,hostdata:JSON.stringify(g)},extra||{});
    // ishod uloga: w = pobjeda (+2× ulog natrag), v = poništeno (ulog natrag), l = poraz
    if(g.stake&&g.phase==='matchEnd'){
      const full=pub.auto.every(a=>!a),res={};
      g.uids.forEach((u,s)=>{if(u)res[u]=(g.winner==='draw'||!full)?'v':(g.winner===s%2?'w':'l');});
      up['coinres/'+g.mid]=res;
    }
    seatsOf(R.meta).forEach((st,s)=>{if(st)up['hands/'+st.uid]=JSON.stringify({mid:g.mid,handNo:g.handNo,hand:(g.hands&&g.hands[s])||[]});});
    db.update('rooms/'+R.code,up).catch(e=>toast(errText(e)));
    // domaćin ne čeka povratak iz baze
    if(ps!==R.pubStr||up['hands/'+R.uid]!==R.handStr){R.pubStr=ps;R.handStr=up['hands/'+R.uid];rebuild();}
  }
  function hostChanged(extra){
    const H=R&&R.host;if(!H||!H.g)return;
    H.g.names=namesOf(R.meta);
    H.g.avs=seatsOf(R.meta).map(s=>(s&&s.av)||null);
    publish(extra);hostSchedule();
  }
  function hostSchedule(){
    const H=R&&R.host;if(!H)return;
    clearTimeout(H.timer);H.timer=null;
    const g=H.g;if(!g||R.meta.status!=='playing')return;
    const sp=SPD[SETTINGS.speed]||SPD.normal,now=db.now(),tt=(g.opts.turnTime||0)*1000;
    const humans=[0,1,2,3].filter(s=>!isAuto(s));
    let wait=null,act=null,changed=false;
    const turnOf=(s,aiDelay,aiAct)=>{
      if(isAuto(s)){wait=aiDelay;act=aiAct;return;}
      if(tt){if(!g.deadline){g.deadline=now+tt;changed=true;}wait=Math.max(0,g.deadline-now);act=()=>applyWeakMove(g,s);}   // isteklo vrijeme: slabiji potez
    };
    switch(g.phase){
      case 'bid':turnOf(g.bidTurn,sp.bid,()=>applyBid(g,g.bidTurn,aiBid(g,g.bidTurn)));break;
      case 'declChoice':{
        const autoP=[0,1,2,3].filter(s=>g.declPending[s]&&isAuto(s));
        if(autoP.length){wait=300;act=()=>autoP.forEach(s=>applyDeclChoice(g,s,aiDeclare(g,s)));break;}
        if(!g.deadline){g.deadline=now+(tt||30000);changed=true;}
        wait=Math.max(0,g.deadline-now);
        act=()=>[0,1,2,3].forEach(s=>{if(g.declPending[s])applyDeclChoice(g,s,[]);});   // isteklo vrijeme: bez zvanja
        break;}
      case 'declare':
        if(humans.every(s=>g.ready[s])){wait=500;act=()=>startPlay(g);break;}
        if(!g.deadline){g.deadline=now+DECLARE_MS;changed=true;}
        wait=Math.max(0,g.deadline-now);act=()=>startPlay(g);break;
      case 'play':
        if(g.trick.length===4){wait=sp.trick;act=()=>collectTrick(g);break;}
        turnOf(g.turn,sp.ai,()=>applyPlay(g,g.turn,aiChooseCard(g,g.turn)));break;
      case 'handEnd':
        if(humans.every(s=>g.ready[s])){wait=400;act=()=>nextHand(g);}
        break;
    }
    const off=nextOffline();
    if(off!==null&&(wait===null||off<wait)){wait=Math.max(0,off)+50;act=null;}
    if(changed)publish();
    if(wait!==null)H.timer=setTimeout(()=>{
      H.timer=null;
      if(!R||R.host!==H||H.g!==g)return;
      if(act)act();
      hostChanged();
    },wait);
  }
  function handleAction(a){
    const g=R.host.g;if(!g||!a)return;
    const s=seatOfUid(R.meta,a.uid);if(s<0)return;
    if(a.mid!==g.mid||(a.handNo!==g.handNo&&a.type!=='emo'))return;
    let ok=false;
    if(a.type==='bid')ok=applyBid(g,s,a.suit||null);
    else if(a.type==='play')ok=!!applyPlay(g,s,a.card,a.bela!==false);
    else if(a.type==='decl')ok=applyDeclChoice(g,s,Array.isArray(a.cards)?a.cards:(a.cards?Object.values(a.cards):[]));
    else if(a.type==='emo'&&EMO_ALL.includes(a.k)){const H=R.host;H.emo={id:((H.emo&&H.emo.id)||0)+1,s,k:a.k};publish();return;}
    else if(a.type==='ready'&&(g.phase==='declare'||g.phase==='handEnd')&&!g.ready[s]){g.ready[s]=true;ok=true;}
    if(ok)hostChanged();
  }
  function hostStart(){
    const m=R.meta;
    const g=newMatch(Object.assign({},DEFAULT_RULES,m.rules||{}),namesOf(m));
    markRanked(g,m);dealHand(g);
    R.host.g=g;
    hostChanged({'meta/status':'playing'});
  }
  function hostRematch(){
    if(!R.host)return;
    const g=newMatch(Object.assign({},DEFAULT_RULES,R.meta.rules||{}),namesOf(R.meta));
    markRanked(g,R.meta);dealHand(g);R.host.g=g;UI.resultKey=null;closeModal();hostChanged();
  }
  function hostToLobby(){
    if(!R||!R.host)return;
    R.host.g=null;clearTimeout(R.host.timer);
    db.update('rooms/'+R.code,{'meta/status':'lobby',state:null,hostdata:null,hands:null}).catch(e=>toast(errText(e)));
  }

  /* ---------------- ulozi zlatnika ----------------
     meta.stake = ulog po igraču (0 = bez uloga). Vrijedi samo kad su za stolom 4 igrača.
     Ulog smije biti najviše pola igračevih zlatnika (pravilo baze: coins >= 2×ulog).
     Početak partije: svatko sam uplati ulog (wallet.pending = {room, mid, stake}).
     Kraj: domaćin upiše rooms/{kod}/coinres/{mid}/{uid} = w|l|v, a igrač si isplati
     w → 2× ulog (dobitak +ulog), v → ulog natrag (netko je izašao ili neriješeno), l → ništa. */
  const STAKES=[0,50,100,200,500,1000,2000];
  function mySeat(name){const o={uid:db.uid,name:name||PLAYER()};if(myAv())o.av=myAv();if(W&&typeof W.coins==='number')o.coins=W.coins;return o;}
  function syncSeatCoins(){
    if(!R||!R.meta||R.meta.status!=='lobby'||!W)return;
    const s=seatOfUid(R.meta,R.uid);if(s<0)return;
    const cur=seatsOf(R.meta)[s];
    if(cur&&cur.coins!==W.coins)db.set(R.P+'meta/seats/s'+s,Object.assign({},cur,{coins:W.coins})).catch(()=>{});
  }
  function stakeRow(m,host){
    const S=+m.stake||0,seats=seatsOf(m),min=Math.min(...seats.filter(Boolean).map(s=>typeof s.coins==='number'?s.coins:0));
    const opts=STAKES.map(v=>'<option value="'+v+'"'+(v===S?' selected':'')+(v&&v*2>min&&v!==S?' disabled':'')+'>'+(v?'🪙 '+v:t('Bez uloga'))+'</option>').join('');
    let note=t('Pobjednici dobivaju ulog, poraženi ga gube. Najviše pola zlatnika igrača s najmanje zlatnika.');
    if(S&&!seats.every(Boolean))note='⚠ '+t('Ulog vrijedi samo kad su za stolom četiri igrača – s računalom se igra bez uloga.');
    return '<div class="set"><span>🪙 '+t('Ulog')+'<small>'+note+'</small></span><select data-stake'+(host?'':' disabled')+'>'+opts+'</select></div>'+
      (S?'<p class="note" style="text-align:center;margin:2px 0 6px">'+seats.filter(Boolean).map(s=>esc(s.name)+' 🪙 '+(typeof s.coins==='number'?fmt(s.coins):'?')).join(' · ')+'</p>':'');
  }
  async function stakeStart(pub){
    const r=R;if(r.stakeMid===pub.mid)return;r.stakeMid=pub.mid;r.stakeChange=null;
    try{
      let w=await walletGet();if(!w)return;
      if(w.pending&&w.pending.mid===pub.mid)return;
      if(w.pending){const c=Object.assign({},w);delete c.pending;await db.set(WL(db.uid),c);w=c;}   // stara neisplaćena partija
      if(w.coins<2*pub.stake){toast(t('Nemaš dovoljno zlatnika za ulog – igraš bez uloga.'),3500);r.stakeChange={none:1};return;}
      await db.set(WL(db.uid),Object.assign({},w,{coins:w.coins-pub.stake,pending:{room:r.code,mid:pub.mid,stake:pub.stake}}));
      await walletGet();
      toast('🪙 '+t('Ulog {s} je uplaćen.',{s:pub.stake}),2500);
    }catch(e){console.warn('ulog',e);}
  }
  async function stakeFinish(pub){
    const r=R;if(r.stakeDone===pub.mid)return;r.stakeDone=pub.mid;
    try{
      const w=await walletGet();const p=w&&w.pending;
      if(!p||p.mid!==pub.mid)return;
      let res=null;
      for(let i=0;i<10&&!res;i++){const c=await db.get('rooms/'+p.room+'/coinres/'+p.mid);res=c&&c[db.uid];if(!res)await new Promise(f=>setTimeout(f,700));}
      const back=res==='w'?2*p.stake:res==='v'?p.stake:0;
      const nw=Object.assign({},w,{coins:w.coins+back});delete nw.pending;
      await db.set(WL(db.uid),nw);await walletGet();
      r.stakeChange=res==='w'?{d:p.stake}:res==='v'?{back:p.stake}:{d:-p.stake};
      if(R===r)tick();
    }catch(e){console.warn('ulog',e);}
  }
  function stakeLine(){
    const c=R&&R.stakeChange;if(!c||c.none)return'';
    if(c.back)return'<p class="note" style="text-align:center">🪙 '+t('Ulog {s} je vraćen (netko je izašao ili je neriješeno).',{s:c.back})+'</p>';
    return'<p class="note" style="text-align:center;font-size:15px">🪙 <b>'+(c.d>0?'+':'−')+Math.abs(c.d)+'</b> '+t('zlatnika')+' · '+t('Sada imaš {n}',{n:fmt(W?W.coins:0)})+'</p>';
  }

  /* ---------------- rang igrača (OpenSkill, js/rating.js) ----------------
     players/{uid}: {name, mu, sigma, score, wins, losses, started, t, pending?}
     Svaki igrač sam upisuje svoj zapis. Na početku rangirane partije upiše se kao da je
     izgubio (started+1) – tko izađe ili ugasi aplikaciju, ostaje mu poraz i prekinuta partija.
     Na kraju partije zapis se ispravi prema ishodu: pobjeda ili poraz.
     Prekinute = started − wins − losses (bez partije koja upravo traje). */
  const PL=uid=>'players/'+uid;
  const isRankedRoom=m=>!!(m&&m.public)&&seatsOf(m).every(Boolean);
  function markRanked(g,m){g.ranked=isRankedRoom(m);g.uids=seatsOf(m).map(s=>s?s.uid:null);
    g.stake=seatsOf(m).every(Boolean)&&(+m.stake||0)>0?+m.stake:0;}
  function recOut(rec,r,extra){
    rec=rec||{};
    const o={name:(rec.reg&&rec.name)||PLAYER().slice(0,16),mu:r.mu,sigma:r.sigma,score:Rating.points(r),
      wins:rec.wins||0,losses:rec.losses||0,started:rec.started||0,t:db.now()};
    if(rec.reg)o.reg=rec.reg;
    if(myAv())o.av=myAv();
    return Object.assign(o,extra);
  }
  // mjesta 0,2 su par 0, mjesta 1,3 par 1; unutar para indeks je s>>1
  const teamsOf=P=>[[P[0],P[2]],[P[1],P[3]]];
  async function rankStart(pub,me){
    const r=R;if(r.rankMid===pub.mid)return;r.rankMid=pub.mid;r.rankChange=null;
    try{
      const rec=await db.get(PL(db.uid));
      if(rec&&rec.pending&&rec.pending.mid===pub.mid)return;
      const pre=await Promise.all(pub.uids.map(u=>u===db.uid?rec:db.get(PL(u)).catch(()=>null)));
      // tko je već upisao početak ove partije, za njega se uzima stanje prije nje
      const P=pre.map((x,s)=>x&&x.pending&&x.pending.mid===pub.mid&&Array.isArray(x.pending.pre)&&x.pending.pre[s]?Rating.norm({mu:x.pending.pre[s][0],sigma:x.pending.pre[s][1]}):Rating.norm(x)),team=me%2;
      const lost=Rating.rate(teamsOf(P),1-team)[team][me>>1];
      await db.set(PL(db.uid),recOut(rec,lost,{started:((rec&&rec.started)||0)+1,
        pending:{mid:pub.mid,room:r.code,pre:P.map(x=>[x.mu,x.sigma]),t:db.now()}}));
    }catch(e){console.warn('rang',e);}
  }
  async function rankFinish(pub,me){
    const r=R;if(r.rankDone===pub.mid)return;r.rankDone=pub.mid;
    try{
      const rec=await db.get(PL(db.uid));const p=rec&&rec.pending;
      if(!p||p.mid!==pub.mid)return;
      const P=p.pre.map(x=>Rating.norm({mu:x[0],sigma:x[1]})),team=me%2;
      const full=pub.uids.every((u,s)=>!(pub.auto&&pub.auto[s])&&(u===db.uid||r.presence[u]));
      if(pub.winner==='draw'||!full){
        await db.set(PL(db.uid),recOut(rec,P[me],{started:Math.max(0,(rec.started||1)-1)}));
        r.rankChange={none:1};
      }else{
        const mine=Rating.rate(teamsOf(P),pub.winner)[team][me>>1],won=pub.winner===team;
        await db.set(PL(db.uid),recOut(rec,mine,{wins:(rec.wins||0)+(won?1:0),losses:(rec.losses||0)+(won?0:1)}));
        r.rankChange={from:Rating.points(P[me]),to:Rating.points(mine)};
      }
      if(R===r)tick();
    }catch(e){console.warn('rang',e);}
  }
  function rankLine(){
    const c=R&&R.rankChange;if(!c)return'';
    if(c.none)return'<p class="note" style="text-align:center">'+t('Partija se ne broji za rang: netko je izašao ili je neriješeno.')+'</p>';
    const d=c.to-c.from,tr=Rating.tier(c.to);
    return'<p class="note" style="text-align:center;font-size:15px">🏆 '+t('Rang: {a} → {b} ({d})',{a:c.from,b:'<b>'+c.to+'</b>',d:(d>=0?'+':'')+d})+' · '+tr.icon+' '+t(tr.name)+'</p>';
  }
  const statsOf=rec=>{rec=rec||{};const w=rec.wins||0,l=rec.losses||0,s=rec.started||0;
    return{w,l,ab:Math.max(0,s-w-l-(rec.pending?1:0)),games:w+l,pts:Rating.points(rec)};};
  function statsCard(rec){
    const me=statsOf(rec),tr=Rating.tier(me.pts),Q=Rating.QUALIFY;
    const cell=(n,l)=>'<div style="flex:1;text-align:center"><div style="font-size:20px;font-weight:700">'+n+'</div><div style="font-size:12px;color:#666">'+l+'</div></div>';
    return '<div style="border:1px solid #ddd;border-radius:12px;padding:12px;margin-bottom:12px">'+
      '<div style="text-align:center;font-size:13px;color:#666">'+t('Tvoj rang')+'</div>'+
      '<div style="text-align:center;font-size:26px;font-weight:700">'+tr.icon+' '+me.pts+' <span style="font-size:16px;font-weight:500">'+t(tr.name)+'</span></div>'+
      '<div style="display:flex;gap:6px;margin-top:8px">'+cell(me.games,t('Partije'))+cell(me.w,t('Pobjede'))+cell(me.l,t('Porazi'))+cell(me.ab,t('Prekinute'))+'</div>'+
      (me.games<Q?'<p class="note" style="text-align:center;margin:8px 0 0">'+t('Kvalifikacija: još {n} partija do rang liste.',{n:Q-me.games})+'</p>':'')+'</div>';
  }
  // profil: ikona u kutu početne stranice – prijava, račun i vlastita statistika
  async function showProfile(){
    if(!NetDB.available()){toast(t('Online igra još nije podešena.'));return;}
    busy('👤 '+t('Profil'));
    let rec=null;
    try{await connect();rec=await db.get(PL(db.uid));}catch(e){closeModal();toast(errText(e),3000);return;}
    if(db.acct&&!getReg())setReg((rec&&rec.name)||getName());else if(!db.acct&&getReg())setReg('');
    if(typeof renderHome==='function'&&UI.home)renderHome();
    let h='<h2>👤 '+t('Profil')+'</h2>'+
      '<h3>'+t('Avatar')+'</h3><div class="avgrid chars">'+AVATARS.map(a=>'<button data-m="av:'+a+'"'+(a===myAv()?' class="on"':'')+'>'+avHTML(a)+t(avName(a))+'</button>').join('')+'</div>'+
      acctBlock(rec)+'<h3>📊 '+t('Statistika')+'</h3>'+statsLocal()+'<h3>🏆 '+t('Rang')+'</h3>'+statsCard(rec)+
      '<div class="btns"><button class="btn" data-m="close">'+t('Zatvori')+'</button></div>';
    openModal(h,a=>{
      if(a==='close')closeModal();
      else if(a.startsWith('av:'))setAv(a.slice(3),rec);
      else if(a==='register'||a==='login'||a==='delete')showAuth(a);
      else if(a==='logout')doLogout();
    },true,'profile');
  }
  async function showRanking(){
    if(!NetDB.available()){toast(t('Online igra još nije podešena.'));return;}
    busy(t('Rang lista'));
    let rec=null,top=[];
    try{await connect();[rec,top]=await Promise.all([db.get(PL(db.uid)),db.top('players','score',200)]);}
    catch(e){closeModal();toast(errText(e),3000);return;}
    if(db.acct&&!getReg())setReg((rec&&rec.name)||getName());else if(!db.acct&&getReg())setReg('');
    const Q=Rating.QUALIFY;
    let h='<h2>🏆 '+t('Rang lista')+'</h2>'+statsCard(rec);
    if(!db.acct)h+='<p class="note" style="text-align:center;margin-top:-4px">'+t('Na rang listu ulaze prijavljeni igrači – prijavi se preko ikone profila u gornjem desnom kutu početne stranice.')+'</p>';
    const list=top.filter(p=>p.reg&&(p.wins||0)+(p.losses||0)>=Q).slice(0,50);
    if(!list.length)h+='<p class="note" style="text-align:center">'+t('Još nitko nije na rang listi.')+'</p>';
    else{
      h+='<table style="width:100%;border-collapse:collapse;font-size:14px"><tr style="color:#666;font-size:12px"><th>#</th><th style="text-align:left">'+t('Igrač')+'</th><th>'+t('Bodovi')+'</th><th>'+t('P')+'</th><th>'+t('I')+'</th><th>'+t('Pr')+'</th></tr>';
      list.forEach((p,i)=>{const s=statsOf(p),ti=Rating.tier(s.pts);
        h+='<tr style="border-top:1px solid #eee'+(p.id===db.uid?';background:#fff6d6':'')+'"><td style="text-align:center">'+(i+1)+'</td><td>'+ti.icon+' '+(avHTML(p.av)?'<span class="rkav">'+avHTML(p.av)+'</span>':'')+esc(String(p.name||t('Igrač')).slice(0,16))+'</td><td style="text-align:center;font-weight:700">'+s.pts+'</td><td style="text-align:center">'+s.w+'</td><td style="text-align:center">'+s.l+'</td><td style="text-align:center">'+s.ab+'</td></tr>';});
      h+='</table><p class="note" style="font-size:12px">'+t('P = pobjede, I = izgubljene, Pr = prekinute')+'</p>';
    }
    h+='<p class="note" style="font-size:12px">'+t('Na listu ulaze prijavljeni igrači nakon {n} rangiranih partija u javnim sobama s četiri igrača. Prekinuta partija računa se kao poraz.',{n:Q})+'</p>'+
      '<div class="btns"><button class="btn" data-m="close">'+t('Zatvori')+'</button></div>';
    openModal(h,()=>closeModal(),true,'rank');
  }

  /* ---------------- računi: prijava e-mailom ----------------
     Registracija pretvara anonimni račun u pravi (isti uid), pa rang ostaje.
     names/{ključ} = uid čuva jedinstvena imena; players/{uid}.reg = ključ imena. */
  const nameKey=n=>String(n).trim().toLowerCase().replace(/\s+/g,' ').replace(/[.#$\[\]\/]/g,'_').slice(0,16);
  function authErr(e){
    const c=String(e&&e.code||e&&e.message||e);
    if(/email-already-in-use|credential-already-in-use/.test(c))return t('Taj e-mail već ima račun – odaberi „Prijavi se”.');
    if(/invalid-email/.test(c))return t('E-mail adresa nije ispravna.');
    if(/weak-password/.test(c))return t('Lozinka mora imati barem 6 znakova.');
    if(/wrong-password|invalid-credential|user-not-found|invalid-login/.test(c))return t('Pogrešan e-mail ili lozinka.');
    if(/too-many-requests/.test(c))return t('Previše pokušaja. Pokušaj ponovno za nekoliko minuta.');
    if(/requires-recent-login/.test(c))return t('Zbog sigurnosti se ponovno prijavi pa pokušaj još jednom.');
    return errText(e);
  }
  function acctBlock(rec){
    const a=db.acct;
    if(a)return '<div class="note" style="text-align:center;margin:0 0 12px">✔ '+t('Prijavljen kao {n}',{n:'<b>'+esc((rec&&rec.name)||getName())+'</b>'})+'<br><small>'+esc(a.email)+'</small>'+
      '<div class="row2" style="margin-top:8px"><button class="btn ghost" style="color:#0a4f33" data-m="logout">'+t('Odjava')+'</button><button class="btn ghost" style="color:#a33" data-m="delete">'+t('Obriši račun')+'</button></div></div>';
    return '<div style="border:1px solid #e6c34a;background:rgba(255,200,87,.1);border:1px solid #5a4a1a;border-radius:12px;padding:10px;margin-bottom:12px;text-align:center">'+
      '<div style="font-size:14px">'+t('Rang je zasad spremljen samo na ovom uređaju. Sačuvaj ga računom da ga ne izgubiš i da uđeš na rang listu.')+'</div>'+
      '<div class="row2" style="margin-top:8px"><button class="btn gold" data-m="register">'+t('Registracija')+'</button><button class="btn" data-m="login">'+t('Prijavi se')+'</button></div></div>';
  }
  function showAuth(mode,msg,vals){
    if(R){toast(t('Najprije izađi iz sobe.'));return;}
    vals=vals||{};
    const fld=(id,label,type,val,extra)=>'<label class="fld">'+label+'<input id="'+id+'" type="'+type+'" value="'+esc(val||'')+'" '+(extra||'')+'></label>';
    let h='';
    if(mode==='register')h='<h2>'+t('Registracija')+'</h2><p class="note">'+t('Napravi račun: rang, pobjede i porazi ostaju, a na drugom mobitelu se samo prijaviš.')+'</p>'+
      fld('auName',t('Ime na rang listi'),'text',vals.name!=null?vals.name:getName(),'maxlength="16" autocomplete="nickname"')+
      fld('auMail',t('E-mail'),'email',vals.mail,'autocomplete="email" autocapitalize="off"')+
      fld('auPass',t('Lozinka (barem 6 znakova)'),'password','','autocomplete="new-password"');
    else if(mode==='login')h='<h2>'+t('Prijavi se')+'</h2><p class="note">'+t('Prijavom se vraća rang s tvog računa. Rang koji je možda nastao na ovom uređaju bez računa ostaje izgubljen.')+'</p>'+
      fld('auMail',t('E-mail'),'email',vals.mail,'autocomplete="email" autocapitalize="off"')+
      fld('auPass',t('Lozinka'),'password','','autocomplete="current-password"');
    else if(mode==='reset')h='<h2>'+t('Nova lozinka')+'</h2><p class="note">'+t('Poslat ćemo ti e-mail s poveznicom za novu lozinku.')+'</p>'+
      fld('auMail',t('E-mail'),'email',vals.mail,'autocomplete="email" autocapitalize="off"');
    else if(mode==='delete')h='<h2>'+t('Obriši račun')+'</h2><p class="note">'+t('Brišu se račun, rang i statistika. To se ne može poništiti.')+'</p>'+
      fld('auPass',t('Za potvrdu upiši lozinku'),'password','','autocomplete="current-password"');
    if(msg)h+='<div class="verdict bad" style="font-size:14px">'+esc(msg)+'</div>';
    const main={register:t('Napravi račun'),login:t('Prijavi se'),reset:t('Pošalji e-mail'),delete:t('Obriši zauvijek')}[mode];
    h+='<div class="btns"><button class="btn '+(mode==='delete'?'':'gold')+'"'+(mode==='delete'?' style="background:#a33;color:#fff"':'')+' data-m="ok">'+main+'</button>'+
      (mode==='login'?'<button class="btn ghost" style="color:#0a4f33" data-m="reset">'+t('Zaboravio sam lozinku')+'</button>':'')+
      '<button class="btn ghost" style="color:#0a4f33" data-m="back">'+t('Natrag')+'</button></div>';
    openModal(h,a=>{
      const v=id=>{const el=$('#'+id);return el?el.value:'';};
      const cur={name:v('auName'),mail:v('auMail')},pass=v('auPass');
      if(a==='back')showProfile();
      else if(a==='reset')showAuth('reset',null,cur);
      else if(a==='ok'){
        const run={register:()=>doRegister(cur.name,cur.mail,pass),login:()=>doLogin(cur.mail,pass),reset:()=>doReset(cur.mail),delete:()=>doDelete(pass)}[mode];
        busy(main);run().catch(e=>showAuth(mode,authErr(e),cur));
      }
    },true,'auth');
  }
  async function doRegister(name,mail,pass){
    await connect();
    name=String(name).trim().replace(/\s+/g,' ').slice(0,16);
    if(name.length<2)throw new Error(t('Ime mora imati barem 2 znaka.'));
    const key=nameKey(name),uid=db.uid;
    const owner=await db.get('names/'+key);
    if(owner&&owner!==uid)throw new Error(t('Ime „{n}” je zauzeto – odaberi drugo.',{n:name}));
    if(!owner)await db.set('names/'+key,uid);
    try{await db.register(mail,pass);}
    catch(e){if(!owner)await db.remove('names/'+key).catch(()=>{});throw e;}
    const rec=await db.get(PL(uid));
    if(rec&&rec.reg&&rec.reg!==key)await db.remove('names/'+rec.reg).catch(()=>{});
    const base=rec||{mu:Rating.MU,sigma:Rating.SIGMA,wins:0,losses:0,started:0};
    const out=Object.assign({},base,{name,reg:key,score:Rating.points(base),t:db.now()});
    await db.set(PL(uid),out);
    setReg(name);
    toast(t('Račun je napravljen – rang je sačuvan.'),3000);showProfile();
  }
  async function doLogin(mail,pass){
    await connect();
    await db.login(mail,pass);
    const rec=await db.get(PL(db.uid));
    setReg((rec&&rec.name)||getName()||t('Igrač'));
    await walletGet().catch(()=>{});dailyOnStart();restartSocial();
    toast(t('Prijavljen si.'));showProfile();
  }
  async function doReset(mail){
    await connect();await db.resetPassword(mail);
    openModal('<h2>'+t('Nova lozinka')+'</h2><p style="text-align:center">'+t('Ako za {e} postoji račun, poslali smo e-mail s poveznicom. Provjeri i neželjenu poštu.',{e:'<b>'+esc(String(mail).trim())+'</b>'})+'</p><div class="btns"><button class="btn" data-m="ok">'+t('U redu')+'</button></div>',()=>showAuth('login',null,{mail}),true);
  }
  async function doLogout(){
    if(R){toast(t('Najprije izađi iz sobe.'));return;}
    busy(t('Odjava'));
    try{await db.logout();setReg('');localStorage.removeItem('belot.coins');restartSocial();toast(t('Odjavljen si.'));showProfile();}catch(e){closeModal();toast(authErr(e),3000);}
  }
  async function doDelete(pass){
    await db.reauth(pass);
    const uid=db.uid,rec=await db.get(PL(uid));
    if(rec&&rec.reg)await db.remove('names/'+rec.reg).catch(()=>{});
    await db.remove(PL(uid)).catch(()=>{});
    await db.remove(WL(uid)).catch(()=>{});
    await db.deleteUser();
    localStorage.removeItem('belot.coins');
    setReg('');
    restartSocial();toast(t('Račun je obrisan.'),3000);showProfile();
  }

  /* ---------------- avatar ---------------- */
  async function setAv(a,rec){
    if(!AVATARS.includes(a))return;
    localStorage.setItem('belot.av',a);
    $$('#modal .avgrid button').forEach(b=>b.classList.toggle('on',b.dataset.m==='av:'+a));
    if(UI.home)renderHome();
    try{
      if(rec&&typeof rec.mu==='number'){rec.av=a;await db.update(PL(db.uid),{av:a});}
      socialUpdate();
    }catch(e){console.warn('avatar',e);}
  }

  /* ---------------- emoji i brze poruke za stolom ---------------- */
  const EMO_E=['👍','👏','😂','😮','😢','😡','🔥','🍀'];
  const EMO_P=['Bravo!','Ajme…','Dobra igra!','Brzo malo!','Hvala!','Sretno!'];
  const EMO_ALL=EMO_E.concat(EMO_P);
  let emoAt=0;
  function showEmo(){
    openModal('<h2>😊 '+t('Poruka za stol')+'</h2><div class="emogrid">'+EMO_E.map(e=>'<button data-m="e:'+e+'">'+e+'</button>').join('')+'</div>'+
      '<div class="emogrid ph">'+EMO_P.map(e=>'<button data-m="e:'+e+'">'+esc(t(e))+'</button>').join('')+'</div>'+
      '<div class="btns"><button class="btn ghost" style="color:#0a4f33" data-m="close">'+t('Zatvori')+'</button></div>',
      a=>{
        closeModal();UI.resultKey=null;tick();
        if(!a.startsWith('e:'))return;
        if(Date.now()-emoAt<3000){toast(t('Malo pričekaj prije sljedeće poruke.'));return;}
        emoAt=Date.now();send('emo',{k:a.slice(2)});
      },true,'emo');
  }

  /* ---------------- prijatelji i pozivnice ----------------
     online/{uid}      {name, av, room, t} – tko je u aplikaciji (briše se sam kad se veza prekine)
     friends/{uid}/{f} ime prijatelja (svatko vodi svoj popis)
     invites/{uid}/{f} {name, room, t} – pozivnica u sobu, piše je pošiljatelj */
  let socialOn=false,socialOff=null,seenInv={};
  const onlineVal=()=>{const o={name:PLAYER().slice(0,16),t:db.now()};if(myAv())o.av=myAv();if(R&&R.code)o.room=R.code;return o;};
  function socialUpdate(){if(socialOn&&db)db.set('online/'+db.uid,onlineVal()).catch(()=>{});}
  async function startSocial(){
    if(socialOn)return;
    await connect();socialOn=true;
    const uid=db.uid;
    const off1=db.presence('online/'+uid,()=>onlineVal());
    const off2=db.on('invites/'+uid,list=>{
      for(const [from,inv] of Object.entries(list||{})){
        if(!inv||seenInv[from+inv.t])continue;seenInv[from+inv.t]=1;
        if(db.now()-(inv.t||0)>10*60000){db.remove('invites/'+uid+'/'+from).catch(()=>{});continue;}
        showInvite(from,inv);
      }
    });
    socialOff=()=>{off1();off2();socialOn=false;};
  }
  function restartSocial(){if(socialOff){socialOff();socialOff=null;}startSocial().catch(()=>{});}
  function showInvite(from,inv){
    const done=()=>db.remove('invites/'+db.uid+'/'+from).catch(()=>{});
    if(R&&R.code===inv.room){done();return;}
    if(R&&R.meta&&R.meta.status==='playing'){toast('👥 '+t('{n} te zove u sobu {c}.',{n:esc(inv.name),c:inv.room}),4000);done();return;}
    openModal('<h2>👥 '+t('Pozivnica')+'</h2><p style="text-align:center;font-size:16px">'+t('{n} te zove u sobu {c}.',{n:'<b>'+esc(inv.name)+'</b>',c:'<b>'+esc(inv.room)+'</b>'})+'</p>'+
      '<div class="btns row2"><button class="btn ghost" style="color:#0a4f33" data-m="no">'+t('Odbij')+'</button><button class="btn gold" data-m="yes">'+t('Uđi u sobu')+'</button></div>',
      a=>{done();if(a==='yes'){if(R)stop();joinRoom(inv.room,PLAYER());}else{closeModal();if(R&&R.meta&&R.meta.status==='lobby')showLobby();}},false,'invite');
  }
  let friendOffs=[];
  function stopFriendWatch(){friendOffs.forEach(f=>{try{f();}catch(e){}});friendOffs=[];}
  async function showFriends(msg){
    if(!NetDB.available()){toast(t('Online igra još nije podešena.'));return;}
    busy('👥 '+t('Prijatelji'));
    let list;
    try{await connect();startSocial().catch(()=>{});list=await db.get('friends/'+db.uid)||{};}
    catch(e){closeModal();toast(errText(e),3000);return;}
    stopFriendWatch();
    const st={};
    const inRoom=R&&R.meta&&R.meta.status==='lobby';
    const draw=()=>{
      if(UI.modalKind!=='friends'&&UI.modalKind!=='busy'){stopFriendWatch();return;}
      const ids=Object.keys(list).sort((a,b)=>(st[b]?1:0)-(st[a]?1:0)||String(list[a]).localeCompare(String(list[b])));
      let rows=ids.map(f=>{
        const o=st[f],name=(o&&o.name)||list[f];
        const status=o?(o.room?'🟢 '+t('u sobi {c}',{c:esc(o.room)}):'🟢 '+t('online')):'⚪ '+t('nije u aplikaciji');
        let btn='';
        if(o)btn=inRoom?'<button class="btn gold" data-m="inv:'+f+'">'+t('Pozovi')+'</button>':
          (o.room?'<button class="btn" data-m="go:'+esc(o.room)+'">'+t('Uđi')+'</button>':'<button class="btn gold" data-m="inv:'+f+'">'+t('Pozovi')+'</button>');
        return '<div class="frow"><div class="fav'+(o&&o.av&&/^k/.test(o.av)?' ch':'')+'">'+((o&&avHTML(o.av))||'👤')+'</div><div class="fnm"><b>'+esc(name)+'</b><small>'+status+'</small></div>'+btn+'<button class="fx" data-m="del:'+f+'" aria-label="'+esc(t('Ukloni'))+'">✕</button></div>';
      }).join('');
      if(!rows)rows='<p class="note" style="text-align:center">'+t('Još nemaš prijatelja. Dodaj ih po imenu s rang liste (prijatelj mora imati račun).')+'</p>';
      const sc=UI.modalKind==='friends'?($('#modal .modal')||{}).scrollTop:0,typed=$('#frName')?$('#frName').value:'';
      openModal('<h2>👥 '+t('Prijatelji')+'</h2>'+
        (msg?'<div class="verdict" style="font-size:14px">'+esc(msg)+'</div>':'')+
        '<div class="row2" style="align-items:flex-end"><label class="fld" style="flex:1;margin:0">'+t('Dodaj prijatelja (ime)')+'<input id="frName" maxlength="16" autocomplete="off" value="'+esc(typed)+'"></label><button class="btn gold" style="width:auto" data-m="add">'+t('Dodaj')+'</button></div>'+
        '<p class="note" style="font-size:12px">'+(inRoom?t('Pozvani prijatelj dobije poruku i jednim dodirom uđe u tvoju sobu.'):t('„Pozovi” napravi privatnu sobu i pošalje pozivnicu.'))+'</p>'+
        rows+'<div class="btns"><button class="btn ghost" style="color:#0a4f33" data-m="close">'+(inRoom?t('Natrag'):t('Zatvori'))+'</button></div>',
        friendsButton,true,'friends');
      if(sc)$('#modal .modal').scrollTop=sc;
    };
    const friendsButton=async a=>{
      if(a==='close'){stopFriendWatch();if(inRoom&&R)showLobby();else closeModal();return;}
      if(a==='add'){
        const n=($('#frName').value||'').trim();if(n.length<2)return;
        try{
          const uid=await db.get('names/'+nameKey(n));
          if(!uid){msg=t('Igrač „{n}” ne postoji (prijatelj mora imati račun).',{n});draw();return;}
          if(uid===db.uid){msg=t('To si ti. 🙂');draw();return;}
          const rec=await db.get(PL(uid)).catch(()=>null);
          const nm=String((rec&&rec.name)||n).slice(0,16);
          await db.set('friends/'+db.uid+'/'+uid,nm);list[uid]=nm;msg=t('{n} je dodan među prijatelje.',{n:nm});
          $('#frName').value='';watch(uid);draw();
        }catch(e){msg=errText(e);draw();}
        return;
      }
      if(a.startsWith('del:')){const f=a.slice(4);await db.remove('friends/'+db.uid+'/'+f).catch(()=>{});delete list[f];draw();return;}
      if(a.startsWith('go:')){stopFriendWatch();if(R)stop();joinRoom(a.slice(3),PLAYER());return;}
      if(a.startsWith('inv:')){
        const f=a.slice(4);
        try{
          if(!(R&&R.meta)){stopFriendWatch();await createRoom(PLAYER(),false);}
          if(!R)return;
          await db.set('invites/'+f+'/'+db.uid,{name:PLAYER().slice(0,16),room:R.code,t:db.now()});
          toast('👥 '+t('Pozivnica je poslana: {n}',{n:esc(list[f]||'')}),2500);
          if(UI.modalKind==='friends')draw();
        }catch(e){toast(errText(e),3000);}
      }
    };
    const watch=f=>friendOffs.push(db.on('online/'+f,o=>{st[f]=o&&db.now()-(o.t||0)<12*3600000?o:null;draw();}));
    Object.keys(list).forEach(watch);
    draw();
  }

  /* ---------------- zlatnici (besplatni) ----------------
     wallet/{uid}: {coins, dayNo, streak, adWin, adCount, t}
     - dnevni bonus: jednom po kalendarskom danu (dayNo = lokalni dan), niz dana zaredom daje više
     - reklama s nagradom (samo Android aplikacija): +50, najviše 5 u 24 sata
     Pravila baze ograničavaju svaki upis, a zlatnici se ne mogu kupiti ni prenijeti. */
  const WL=uid=>'wallet/'+uid;
  const DAILY=[50,60,70,80,90,100,150],WELCOME=200,AD_COINS=50,AD_MAX=5,DAY=86400000;
  const dailyFor=streak=>DAILY[Math.min(streak,DAILY.length)-1];
  const localDay=()=>Math.floor((db.now()-new Date().getTimezoneOffset()*60000)/DAY);
  let W=null;   // zadnje poznato stanje novčanika
  const cacheCoins=n=>{try{localStorage.setItem('belot.coins',String(n));}catch(e){}if(UI.home&&typeof renderHome==='function')renderHome();if(typeof syncSeatCoins==='function')syncSeatCoins();};
  const fmt=n=>Number(n||0).toLocaleString(langCode()==='en'?'en-GB':langCode());
  async function walletGet(){W=await db.get(WL(db.uid));if(W)cacheCoins(W.coins);return W;}
  async function claimDaily(){
    await connect();
    const w=await walletGet(),day=localDay();
    if(w&&w.dayNo>=day)return null;
    const streak=w&&w.dayNo===day-1?(w.streak||0)+1:1;
    const bonus=dailyFor(streak)+(w?0:WELCOME);
    const nw=Object.assign({},w||{},{coins:((w&&w.coins)||0)+bonus,dayNo:day,streak,adWin:(w&&w.adWin)||0,adCount:(w&&w.adCount)||0,t:db.now()});
    await db.set(WL(db.uid),nw);W=nw;cacheCoins(nw.coins);
    return{bonus,streak,first:!w};
  }
  function adsLeft(w){w=w||{};return(!w.adWin||db.now()-w.adWin>DAY)?AD_MAX:Math.max(0,AD_MAX-(w.adCount||0));}
  async function rewardAd(){
    const w=await walletGet();if(!w)throw new Error(t('Pričekaj trenutak…'));
    if(!adsLeft(w))throw new Error(t('Danas si pogledao sve reklame. Sutra opet!'));
    const fresh=!w.adWin||db.now()-w.adWin>DAY;
    const nw=Object.assign({},w,{coins:w.coins+AD_COINS,adWin:fresh?db.ts():w.adWin,adCount:fresh?1:(w.adCount||0)+1,t:db.now()});
    await db.set(WL(db.uid),nw);return walletGet();
  }
  function showDailyPopup(r){
    const h='<h2>🎁 '+t('Dnevni bonus')+'</h2>'+
      (r.first?'<p style="text-align:center">'+t('Dobrodošao! Za početak dobivaš {n} zlatnika.',{n:'<b>'+WELCOME+'</b>'})+'</p>':'')+
      '<div style="text-align:center;font-size:34px;font-weight:800;color:#b8860b">+'+(r.bonus)+' 🪙</div>'+
      '<p style="text-align:center">'+t('Dan {d} zaredom. Uđi i sutra za još više!',{d:r.streak})+'</p>'+streakRow(r.streak)+
      '<div class="btns"><button class="btn gold" data-m="close">'+t('Super!')+'</button></div>';
    openModal(h,()=>closeModal(),true,'daily');
  }
  function streakRow(streak){
    return '<div style="display:flex;gap:4px;justify-content:center;margin:8px 0">'+DAILY.map((v,i)=>{
      const done=i<Math.min(streak,DAILY.length);
      return '<div style="flex:1;max-width:46px;border-radius:8px;padding:4px 0;text-align:center;font-size:11px;'+(done?'background:#ffd54a;color:#222;font-weight:700':'background:#eee;color:#888')+'">'+t('Dan')+' '+(i+1)+(i===DAILY.length-1?'+':'')+'<br>'+v+'</div>';}).join('')+'</div>';
  }
  async function showCoins(msg){
    if(!NetDB.available()){toast(t('Online igra još nije podešena.'));return;}
    busy('🪙 '+t('Zlatnici'));
    let w;try{await connect();w=await walletGet();if(!w){const r=await claimDaily();w=W;if(r){showDailyPopup(r);return;}}}
    catch(e){closeModal();toast(errText(e),3000);return;}
    const left=adsLeft(w),ads=!!(window.BelotAds&&window.BelotAds.available&&window.BelotAds.available());
    let h='<h2>🪙 '+t('Zlatnici')+'</h2>'+
      '<div style="text-align:center;font-size:38px;font-weight:800;color:#b8860b">'+fmt(w.coins)+'</div>'+
      (msg?'<div class="verdict" style="font-size:14px">'+esc(msg)+'</div>':'')+
      '<h3>🎁 '+t('Dnevni bonus')+'</h3><p class="note">'+t('Uđi u aplikaciju svaki dan: što više dana zaredom, to veći bonus.')+'</p>'+streakRow(w.streak||0)+
      '<h3>📺 '+t('Reklame')+'</h3>'+
      (ads?'<p class="note">'+t('Pogledaj kratku reklamu i dobij {n} zlatnika. Danas još: {l}.',{n:AD_COINS,l:left})+'</p>'+
        '<div class="btns"><button class="btn gold" data-m="ad"'+(left?'':' disabled')+'>▶ '+t('Pogledaj reklamu +{n}',{n:AD_COINS})+'</button></div>'
       :'<p class="note">'+t('Reklame s nagradom dostupne su u Android aplikaciji.')+'</p>')+
      '<p class="note" style="font-size:12px">'+t('Zlatnici su besplatni: ne mogu se kupiti, prodati ni poslati drugom igraču.')+'</p>'+
      '<div class="btns"><button class="btn" data-m="close">'+t('Zatvori')+'</button></div>';
    openModal(h,a=>{if(a==='close')closeModal();else if(a==='ad')watchAd();},true,'coins');
  }
  function watchAd(){
    if(!(window.BelotAds&&window.BelotAds.show))return;
    busy('📺 '+t('Reklame'));
    window.onAdReward=(ok,why)=>{
      window.onAdReward=null;
      if(!ok){showCoins(why==='closed'?t('Pogledaj reklamu do kraja da dobiješ zlatnike.'):t('Reklama trenutno nije dostupna. Pokušaj malo kasnije.'));return;}
      rewardAd().then(()=>{toast('+'+AD_COINS+' 🪙',2000);showCoins();},e=>showCoins(errText(e)));
    };
    try{window.BelotAds.show();}catch(e){window.onAdReward(false,'err');}
  }
  // dnevni bonus pri ulasku u aplikaciju
  function dailyOnStart(){
    if(!NetDB.available()||(typeof navigator!=='undefined'&&navigator.onLine===false))return;
    claimDaily().then(r=>{
      if(!r)return;
      if(UI.home&&!UI.modalKind)showDailyPopup(r);
      else toast('🎁 '+t('Dnevni bonus')+': +'+r.bonus+' 🪙',3000);
    }).catch(e=>console.warn('zlatnici',e));
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&db)dailyOnStart();});


  /* ---------------- napredak: razine (XP), tjedna liga, izgled, statistika ----------------
     prog/{uid}: {name, xp, t, lvl, wk, wxp, wt}
       xp = ukupno iskustvo, t = vrijeme zadnjeg upisa (najviše +150 XP svakih 5 min),
       lvl = zadnja razina za koju je preuzeta nagrada, wk = broj tjedna, wxp = XP ovaj tjedan,
       wt = koliko je tjednih ciljeva preuzeto. Pravila baze provjeravaju svaki korak.
     items/{uid}: {own:{id:true}} – kupljeni izgledi.  Statistika je na uređaju (belot.stats). */
  const PG=uid=>'prog/'+uid,IT=uid=>'items/'+uid;
  const XP_WIN=120,XP_DRAW=80,XP_LOSS=50,XP_STEP=150,XP_WAIT=300000;
  const WEEK=604800000,WEEK0=345600000;               // tjedan počinje u ponedjeljak (UTC)
  const WEEK_GOALS=[[300,100],[800,250],[1500,500]];  // [XP u tjednu, zlatnici]
  const wkOf=ms=>Math.floor((ms-WEEK0)/WEEK);
  const xpFor=L=>50*L*(L-1);                           // XP potreban za razinu L
  const lvlOf=xp=>{let L=1;while(xpFor(L+1)<=xp)L++;return L;};
  const lvlReward=L=>Math.min(300,50*L);
  const THEMES={
    table:[{id:'arena',n:'Arena',lvl:1,c:'#14402f'},{id:'ocean',n:'Ocean',lvl:3,price:400,c:'#123a5a'},{id:'bordo',n:'Bordo',lvl:5,price:800,c:'#4a1520'},
      {id:'ljubicasta',n:'Ljubičasta',lvl:8,price:1200,c:'#35215a'},{id:'zlatna',n:'Zlatna',lvl:12,price:2000,c:'#4a3a12'}],
    back:[{id:'crvena',n:'Crvena',lvl:1,c:'#c62832'},{id:'plava',n:'Plava',lvl:2,price:300,c:'#1f5fbf'},{id:'zelena',n:'Zelena',lvl:4,price:600,c:'#1d8a55'},
      {id:'crna',n:'Crna',lvl:7,price:1000,c:'#222831'},{id:'zlatna',n:'Zlatna',lvl:10,price:1500,c:'#c9a227'}]};
  const ls=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(e){return d;}};
  const lsSet=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  let P=null,IOWN=null;                               // zadnje poznato stanje prog/items
  const myXp=()=>((P&&P.xp)||0)+(ls('belot.xpPend',0)||0);
  function cacheProg(){lsSet('belot.prog',{xp:myXp(),lvl:(P&&P.lvl)||1});if(typeof renderHome==='function'&&UI.home)renderHome();}
  async function progGet(){P=await db.get(PG(db.uid));cacheProg();return P;}
  let xpTimer=null;
  async function syncXp(){
    clearTimeout(xpTimer);xpTimer=null;
    const pend=ls('belot.xpPend',0)||0;
    if(!NetDB.available()||(typeof navigator!=='undefined'&&navigator.onLine===false))return;
    try{
      await connect();const p=await progGet(),now=db.now(),wk=wkOf(now),name=(getReg()||PLAYER()).slice(0,16);
      if(!p){const g=Math.min(pend,XP_STEP);
        await db.set(PG(db.uid),{name,xp:g,t:db.ts(),lvl:1,wk,wxp:g,wt:0});lsSet('belot.xpPend',pend-g);}
      else{
        if(!pend&&p.wk===wk&&p.name===name)return;
        if(p.t&&now-p.t<XP_WAIT){xpTimer=setTimeout(syncXp,XP_WAIT-(now-p.t)+3000);return;}
        const g=Math.min(pend,XP_STEP),same=p.wk===wk;
        await db.set(PG(db.uid),Object.assign({},p,{name,xp:p.xp+g,t:db.ts(),wk,wxp:same?p.wxp+g:g,wt:same?p.wt:0}));
        lsSet('belot.xpPend',pend-g);
      }
      await progGet();
      if((ls('belot.xpPend',0)||0)>0)xpTimer=setTimeout(syncXp,XP_WAIT+3000);
    }catch(e){console.warn('xp',e);}
  }
  function addXp(n){lsSet('belot.xpPend',(ls('belot.xpPend',0)||0)+n);cacheProg();syncXp();}

  // statistika i XP: index.html zove record() pri svakom prikazu rezultata
  function record(g){
    const r=g.result,key=(g.mid||'s')+':'+g.handNo+':'+g.phase;
    const seen=ls('belot.statKeys',[]);if(seen.includes(key))return;
    seen.push(key);lsSet('belot.statKeys',seen.slice(-30));
    const S=Object.assign({games:0,wins:0,losses:0,draws:0,streak:0,best:0,hands:0,called:0,passed:0,stig:0,belot:0,maxDecl:0},ls('belot.stats',{}));
    if(g.phase==='handEnd'||g.phase==='matchEnd'){
      if(r&&r.belot){if(teamOf(r.seat)===0)S.belot++;}
      else if(r&&!(g.phase==='matchEnd'&&seen.includes((g.mid||'s')+':'+g.handNo+':handEnd'))){
        S.hands++;
        if(r.callerSeat===0){S.called++;if(r.passed)S.passed++;}
        if(r.stig&&r.stig[0])S.stig++;
        S.maxDecl=Math.max(S.maxDecl,(r.declPts&&r.declPts[0])||0);
      }
    }
    if(g.phase==='matchEnd'){
      S.games++;const w=g.winner;
      if(w==='draw'){S.draws++;S.streak=0;addXp(XP_DRAW);}
      else if(w===0){S.wins++;S.streak++;S.best=Math.max(S.best,S.streak);addXp(XP_WIN);}
      else{S.losses++;S.streak=0;addXp(XP_LOSS);}
    }
    lsSet('belot.stats',S);
    if(NetDB.available()&&db)db.set('stats/'+db.uid,S).catch(()=>{});
  }
  function statsLocal(){
    const S=ls('belot.stats',{}),pc=(a,b)=>b?Math.round(a/b*100)+' %':'–';
    const cell=(v,l)=>'<div><b>'+v+'</b><small>'+l+'</small></div>';
    return '<div class="stgrid">'+cell(S.games||0,t('Partije'))+cell(pc(S.wins||0,S.games),t('Pobjede'))+cell(S.best||0,t('Najdulji niz'))+
      cell(pc(S.passed||0,S.called),t('Prolaz kad zoveš'))+cell(S.stig||0,t('Štiglje'))+cell(S.maxDecl||0,t('Najviše zvanja'))+'</div>'+
      '<p class="note" style="text-align:center;font-size:12px">'+t('Sve partije s ovog uređaja, i protiv računala i online. Odigrano dijeljenja: {n}, zvao si {c} puta.',{n:S.hands||0,c:S.called||0})+'</p>';
  }

  // izgled: odabrano se pamti na uređaju
  function themeSel(){return Object.assign({table:'arena',back:'crvena'},ls('belot.theme',{}));}
  function applyTheme(){const s=themeSel();document.body.dataset.table=s.table;document.body.dataset.back=s.back;}
  function owns(kind,it){return !it.price||lvlOf(myXp())>=it.lvl||!!(IOWN&&IOWN[kind+'_'+it.id]);}
  async function showLook(msg){
    busy('🎨 '+t('Izgled'));
    try{await connect();[P,IOWN]=await Promise.all([db.get(PG(db.uid)),db.get(IT(db.uid)+'/own')]);await walletGet();}catch(e){}
    const sel=themeSel(),L=lvlOf(myXp());
    const tile=(kind,it)=>{
      const own=owns(kind,it),on=sel[kind]===it.id;
      const sw=kind==='table'?'<span class="sw tbl" style="background:radial-gradient(ellipse,'+it.c+' 0%,#0a1612 90%)"></span>':'<span class="sw bk" style="background:repeating-linear-gradient(45deg,'+it.c+' 0 4px,rgba(0,0,0,.35) 4px 8px)"></span>';
      const act=on?'<em>'+t('Odabrano')+'</em>':own?'<em class="go">'+t('Odaberi')+'</em>':'<em class="lock">'+t('Razina {n}',{n:it.lvl})+(it.price?' · 🪙 '+it.price:'')+'</em>';
      return '<button class="lk'+(on?' on':'')+(own?'':' locked')+'" data-m="'+(own?'use':'buy')+':'+kind+':'+it.id+'">'+sw+'<b>'+t(it.n)+'</b>'+act+'</button>';
    };
    const h='<h2>🎨 '+t('Izgled')+'</h2>'+(msg?'<div class="verdict" style="font-size:14px">'+esc(msg)+'</div>':'')+
      '<p class="note">'+t('Izgled se otključava novom razinom ili kupuje zlatnicima. Imaš 🪙 {c} · razina {l}.',{c:fmt(W?W.coins:0),l:L})+'</p>'+
      '<h3>'+t('Stol')+'</h3><div class="lkgrid">'+THEMES.table.map(it=>tile('table',it)).join('')+'</div>'+
      '<h3>'+t('Poleđina karata')+'</h3><div class="lkgrid">'+THEMES.back.map(it=>tile('back',it)).join('')+'</div>'+
      '<div class="btns"><button class="btn" data-m="close">'+t('Zatvori')+'</button></div>';
    openModal(h,a=>{
      if(a==='close'){closeModal();return;}
      const [op,kind,id]=a.split(':'),it=THEMES[kind].find(x=>x.id===id);if(!it)return;
      if(op==='use'){const s=themeSel();s[kind]=id;lsSet('belot.theme',s);applyTheme();showLook();}
      else buyLook(kind,it);
    },true,'look');
  }
  function buyLook(kind,it){
    if(!it.price)return;
    const c=W?W.coins:0;
    if(c<it.price){toast(t('Nemaš dovoljno zlatnika. Otključava se i na razini {n}.',{n:it.lvl}),3000);return;}
    openModal('<h2>'+t('Kupiti izgled?')+'</h2><p style="text-align:center">'+t('{n} za {p} zlatnika. Ostaje ti {r}.',{n:'<b>'+t(it.n)+'</b>',p:it.price,r:fmt(c-it.price)})+'</p>'+
      '<div class="btns row2"><button class="btn ghost" data-m="no">'+t('Odustani')+'</button><button class="btn gold" data-m="yes">'+t('Kupi')+'</button></div>',
      async a=>{
        if(a!=='yes'){showLook();return;}
        try{const w=await walletGet();if(!w||w.coins<it.price)throw new Error(t('Nemaš dovoljno zlatnika.'));
          await db.update('',{[WL(db.uid)+'/coins']:w.coins-it.price,[IT(db.uid)+'/own/'+kind+'_'+it.id]:true});
          await walletGet();const s=themeSel();s[kind]=it.id;lsSet('belot.theme',s);applyTheme();toast('🎨 '+t(it.n),2000);showLook();}
        catch(e){showLook(errText(e));}
      },false,'confirm');
  }

  // razine i tjedni ciljevi
  async function showProgress(msg){
    if(!NetDB.available()){toast(t('Online igra još nije podešena.'));return;}
    busy('⭐ '+t('Napredak'));
    try{await connect();await syncXp();await progGet();}catch(e){closeModal();toast(errText(e),3000);return;}
    const xp=myXp(),L=lvlOf(xp),claimed=(P&&P.lvl)||1,a=xpFor(L),b=xpFor(L+1);
    const wk=wkOf(db.now()),wxp=P&&P.wk===wk?P.wxp:0,wt=P&&P.wk===wk?P.wt:0,left=WEEK0+(wk+1)*WEEK-db.now();
    const nextL=claimed+1,canL=P&&xpFor(nextL)<=P.xp;
    let h='<h2>⭐ '+t('Napredak')+'</h2>'+(msg?'<div class="verdict" style="font-size:14px">'+esc(msg)+'</div>':'')+
      '<div class="lvbig"><span>'+L+'</span><div><b>'+t('Razina {n}',{n:L})+'</b><small>'+t('{a} / {b} XP do razine {n}',{a:fmt(xp),b:fmt(b),n:L+1})+'</small><i><u style="width:'+Math.min(100,(xp-a)/(b-a)*100).toFixed(1)+'%"></u></i></div></div>'+
      '<p class="note">'+t('Svaka partija daje iskustvo: pobjeda {w} XP, neriješeno {d}, poraz {l}. Nova razina donosi zlatnike i otključava izgled.',{w:XP_WIN,d:XP_DRAW,l:XP_LOSS})+'</p>';
    if(canL)h+='<div class="btns"><button class="btn gold" data-m="lvl">🎁 '+t('Preuzmi nagradu za razinu {n}: +{c} 🪙',{n:nextL,c:lvlReward(nextL)})+'</button></div>';
    const unl=[...THEMES.table.map(x=>['table',x]),...THEMES.back.map(x=>['back',x])].filter(([k,x])=>x.lvl>L).sort((p,q)=>p[1].lvl-q[1].lvl)[0];
    if(unl)h+='<p class="note" style="text-align:center">'+t('Sljedeće otključavanje: {n} na razini {l}',{n:'<b>'+t(unl[1].n)+'</b> ('+(unl[0]==='table'?t('stol'):t('poleđina'))+')',l:unl[1].lvl})+'</p>';
    if((ls('belot.xpPend',0)||0)>0)h+='<p class="note" style="text-align:center;font-size:12px">'+t('Dio iskustva još se upisuje (najviše {n} XP svakih 5 minuta).',{n:XP_STEP})+'</p>';
    h+='<h3>🏅 '+t('Tjedni ciljevi')+'</h3><p class="note">'+t('Ovaj tjedan: {x} XP · do kraja tjedna {d} d {h} h',{x:wxp,d:Math.floor(left/DAY),h:Math.floor(left%DAY/3600000)})+'</p>';
    WEEK_GOALS.forEach(([need,c],i)=>{
      const done=i<wt,can=!done&&i===wt&&wxp>=need;
      h+='<div class="wgoal'+(done?' done':'')+'"><div><b>'+t('{n} XP u tjednu',{n:need})+'</b><i><u style="width:'+Math.min(100,wxp/need*100).toFixed(0)+'%"></u></i></div>'+
        (done?'<span>✓</span>':can?'<button class="btn gold" data-m="week">+'+c+' 🪙</button>':'<span class="c">+'+c+' 🪙</span>')+'</div>';
    });
    h+='<div class="btns"><button class="btn" data-m="league">🏆 '+t('Tjedna liga')+'</button><button class="btn ghost" data-m="close">'+t('Zatvori')+'</button></div>';
    openModal(h,a=>{
      if(a==='close')closeModal();else if(a==='league')showLeague();
      else if(a==='lvl')claimLvl();else if(a==='week')claimWeek();
    },true,'progress');
  }
  async function claimLvl(){
    try{const p=await progGet(),w=await walletGet();if(!p||!w)throw new Error(t('Pričekaj trenutak…'));
      const L=p.lvl+1;if(xpFor(L)>p.xp)throw new Error(t('Još nemaš dovoljno iskustva.'));
      await db.update('',{[PG(db.uid)+'/lvl']:L,[WL(db.uid)+'/coins']:w.coins+lvlReward(L)});
      await walletGet();await progGet();toast('⭐ '+t('Razina {n}',{n:L})+' · +'+lvlReward(L)+' 🪙',2500);showProgress();
    }catch(e){showProgress(errText(e));}
  }
  async function claimWeek(){
    try{const p=await progGet(),w=await walletGet(),wk=wkOf(db.now());if(!p||!w||p.wk!==wk)throw new Error(t('Pričekaj trenutak…'));
      const g=WEEK_GOALS[p.wt];if(!g||p.wxp<g[0])throw new Error(t('Cilj još nije ispunjen.'));
      await db.update('',{[PG(db.uid)+'/wt']:p.wt+1,[WL(db.uid)+'/coins']:w.coins+g[1]});
      await walletGet();await progGet();toast('🏅 +'+g[1]+' 🪙',2500);showProgress();
    }catch(e){showProgress(errText(e));}
  }
  async function showLeague(){
    if(!NetDB.available()){toast(t('Online igra još nije podešena.'));return;}
    busy('🏆 '+t('Tjedna liga'));
    let top=[];try{await connect();await syncXp();top=await db.top('prog','wxp',100);}catch(e){closeModal();toast(errText(e),3000);return;}
    const wk=wkOf(db.now()),list=top.filter(p=>p.wk===wk&&p.wxp>0).slice(0,30),left=WEEK0+(wk+1)*WEEK-db.now();
    const me=list.findIndex(p=>p.id===db.uid);
    let h='<h2>🏆 '+t('Tjedna liga')+'</h2><p class="note" style="text-align:center">'+t('Najviše iskustva ovaj tjedan. Nova liga počinje u ponedjeljak – još {d} d {h} h.',{d:Math.floor(left/DAY),h:Math.floor(left%DAY/3600000)})+'</p>';
    if(!list.length)h+='<p class="note" style="text-align:center;padding:12px 0">'+t('Ovaj tjedan još nitko nije odigrao partiju. Budi prvi!')+'</p>';
    else h+='<div class="lglist">'+list.map((p,i)=>'<div class="lgrow'+(p.id===db.uid?' me':'')+'"><span class="pos'+(i<3?' t'+i:'')+'">'+(i+1)+'</span><b>'+esc(p.name||t('Igrač'))+'</b><span class="xp">'+fmt(p.wxp)+' XP</span></div>').join('')+'</div>';
    if(me<0)h+='<p class="note" style="text-align:center">'+t('Odigraj partiju da uđeš u ligu.')+'</p>';
    h+='<div class="btns"><button class="btn" data-m="prog">⭐ '+t('Moj napredak')+'</button><button class="btn ghost" data-m="close">'+t('Zatvori')+'</button></div>';
    openModal(h,a=>{if(a==='prog')showProgress();else closeModal();},true,'league');
  }
  applyTheme();
  // nakon ponovnog otvaranja aplikacije vrati se u sobu
  async function resume(){
    const code=store().getItem('belot.room');
    if(!code||!NetDB.available())return;
    try{
      await connect();
      const m=await db.get('rooms/'+code+'/meta');
      if(!m||seatOfUid(m,db.uid)<0){saveRoom(null);return;}
      await enterRoom(code);
    }catch(e){}
  }

  const API={tick:netTick,send,statusLine,showMenu,onButton,handEndButtons,matchEndButtons,showEmo,
    now:()=>db?db.now():Date.now(),
    endInfo,resultKey:()=>(G.ready||[]).map(x=>x?1:0).join('')+(G.auto||[]).map(x=>x?1:0).join('')+(R&&R.rankChange?JSON.stringify(R.rankChange):'')+(R&&R.stakeChange?JSON.stringify(R.stakeChange):'')};
  resume();
  setTimeout(()=>{if(UI.home&&typeof renderHome==='function')renderHome();},0);
  setTimeout(dailyOnStart,1200);setTimeout(syncXp,2500);
  setTimeout(()=>{if(NetDB.available()&&navigator.onLine!==false)startSocial().catch(e=>console.warn('prijatelji',e));},1500);
  return{showHome,showRanking,showProfile,showCoins,showFriends,showProgress,showLeague,showLook,record,applyTheme,syncXp,regName:()=>getReg(),coins:()=>{const v=localStorage.getItem('belot.coins');return v==null?null:+v;},leave:()=>leave(true),_state:()=>R,_kick:()=>{if(R&&R.host)hostChanged();}};
})();
