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
  const saveRoom=c=>{if(c)store().setItem('belot.room',c);else store().removeItem('belot.room');};
  const clean=o=>JSON.parse(JSON.stringify(o));

  let db=null;      // veza s bazom (NetDB)
  let R=null;       // trenutna soba
  let SOLO=null;    // igra protiv računala, vraća se nakon izlaska iz sobe

  async function connect(){if(!db)db=await NetDB.connect();return db;}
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
      '<label class="fld">'+t('Tvoje ime')+'<input id="onName" maxlength="16" autocomplete="off" value="'+esc(getName())+'" placeholder="'+esc(t('npr. {n}',{n:NAMES[langCode()].example}))+'"></label>'+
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
    const draw=list=>{
      if(UI.modalKind!=='roomlist'&&UI.modalKind!=='busy'){stopList();return;}
      const rooms=Object.entries(list||{}).map(([code,r])=>Object.assign({code},r))
        .filter(r=>r&&r.host&&db.now()-(r.created||0)<ROOM_TTL)
        .sort((a,b)=>(a.status==='lobby'?0:1)-(b.status==='lobby'?0:1)||(b.created||0)-(a.created||0));
      let rows='';
      for(const r of rooms){
        const free=4-(r.players||0);
        rows+='<div class="lroom"><div><b>'+esc(r.host)+'</b><small>'+t('{n}/4 igrača',{n:r.players||0})+' · '+(r.status==='lobby'?t('čeka igrače'):t('igra u tijeku'))+
          ' · '+t('do {n}',{n:r.limit||1001})+(r.turnTime?' · '+r.turnTime+' s':'')+'</small></div>'+
          (free>0?'<button class="btn" data-m="join:'+esc(r.code)+'">'+t('Uđi')+'</button>':'<span class="full">'+t('puna')+'</span>')+'</div>';
      }
      if(!rows)rows='<p class="note" style="text-align:center;padding:14px 0">'+t('Trenutno nema javnih soba.')+'<br>'+t('Napravi svoju javnu sobu pa će je drugi vidjeti ovdje.')+'</p>';
      const sc=UI.modalKind==='roomlist'?($('#modal .modal')||{}).scrollTop:0;
      openModal('<h2>🏛 Lobby</h2><p class="note">'+t('Javne sobe – popis se sam osvježava. U sobu u tijeku ulaziš na mjesto računala.')+'</p>'+rows+
        '<div class="btns"><button class="btn gold" data-m="createPub">'+t('Napravi javnu sobu')+'</button><button class="btn ghost" style="color:#0a4f33" data-m="back">'+t('Natrag')+'</button></div>',
        a=>{
          if(a.startsWith('join:')){stopList();joinRoom(a.slice(5),PLAYER());}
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
      await db.set('rooms/'+code+'/meta',{host:db.uid,status:'lobby',created:db.now(),public:!!isPublic,rules,seats:{s0:{uid:db.uid,name}}});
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
        if(s>=0){if(m.seats['s'+s].name!==name)await db.set('rooms/'+code+'/meta/seats/s'+s,{uid:db.uid,name});break;}
        const free=[2,1,3,0].filter(i=>!seatsOf(m)[i]);
        if(!free.length)throw new Error(t('Soba {c} je puna.',{c:code}));
        try{await db.set('rooms/'+code+'/meta/seats/s'+free[0],{uid:db.uid,name});break;}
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
    const box=i=>{
      const s=seats[i];
      let label;
      if(s){
        const on=s.uid===R.uid||R.presence[s.uid];
        label=esc(s.name)+(s.uid===m.host?' 👑':'')+(s.uid===R.uid?' <small>('+t('ti')+')</small>':'')+(on?'':' <small>– '+t('nije spojen')+'</small>');
      }else label='🤖 '+esc(displayName('#bot'+i,i))+' <small>('+t('računalo')+')</small><small>'+t('dodirni za sjesti')+'</small>';
      return '<button class="lseat'+(s?'':' free')+(i===my?' me':'')+'" data-m="seat'+i+'">'+label+'<i>'+(teamOf(i)===teamOf(my)?TEAM_NAMES[0]:TEAM_NAMES[1])+'</i></button>';
    };
    const r=Object.assign({},DEFAULT_RULES,m.rules||{});
    const sel=(k,opts)=>'<select data-r="'+k+'"'+(host?'':' disabled')+'>'+opts.map(o=>'<option value="'+o[0]+'"'+(String(r[k])===String(o[0])?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>';
    const chk=k=>'<input type="checkbox" data-r="'+k+'"'+(r[k]?' checked':'')+(host?'':' disabled')+'>';
    const html='<h2>'+t('Soba {c}',{c:'<span class="code">'+R.code+'</span>'})+'</h2>'+
      '<p class="note">'+t('Pošalji kod prijateljima. Dodirni prazno mjesto za promjenu mjesta – partner ti je mjesto gore. Prazna mjesta igra računalo.')+'</p>'+
      '<div class="lgrid"><div class="t">'+box((my+2)%4)+'</div><div class="l">'+box((my+3)%4)+'</div><div class="r">'+box((my+1)%4)+'</div><div class="b">'+box(my)+'</div></div>'+
      '<h3>'+t('Pravila')+(host?'':' <small style="color:#666;font-weight:400">('+t('bira domaćin')+')</small>')+'</h3>'+
      '<div class="set"><span>'+t('Javna soba')+'<small>'+t('vidi se u lobbyju; inače se ulazi samo kodom')+'</small></span><input type="checkbox" data-pub'+(m.public?' checked':'')+(host?'':' disabled')+'></div>'+
      '<div class="set"><span>'+t('Igra se do')+'</span>'+sel('limit',[[501,'501'],[701,'701'],[1001,'1001']])+'</div>'+
      '<div class="set"><span>'+t('Računalni igrači')+'</span>'+sel('level',[['easy',t('Lagano')],['hard',t('Jako')]])+'</div>'+
      '<div class="set"><span>'+t('Vrijeme za potez')+'<small>'+t('kad istekne, računalo odigra slabiji potez')+'</small></span>'+sel('turnTime',[[0,t('Bez ograničenja')],[20,'20 s'],[30,'30 s'],[60,'60 s']])+'</div>'+
      '<div class="set"><span>'+t('Štiglja +90')+'</span>'+chk('stiglja')+'</div>'+
      '<div class="set"><span>'+t('Obavezno nadrezivanje')+'</span>'+chk('overtrump')+'</div>'+
      '<div class="set"><span>'+t('Jednako zvanje: prednost adutu')+'</span>'+chk('trumpPriority')+'</div>'+
      '<div class="btns">'+(host?'<button class="btn gold" data-m="start">'+t('Pokreni igru ▶')+'</button>':'<p class="note" style="text-align:center">'+t('Čeka se da domaćin pokrene igru…')+'</p>')+
      '<button class="btn" data-m="share">'+t('Pošalji kod')+'</button>'+
      '<button class="btn ghost" style="color:#0a4f33" data-m="leave">'+t('Izađi iz sobe')+'</button></div>';
    const scroll=UI.modalKind==='lobby'?($('#modal .modal')||{}).scrollTop:0;
    openModal(html,lobbyButton,false,'lobby');
    if(scroll)$('#modal .modal').scrollTop=scroll;
    const pub=$('#modal [data-pub]');
    if(host&&pub)pub.addEventListener('change',()=>db.update(R.P+'meta',{public:pub.checked}).catch(e=>toast(errText(e))));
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
      db.update(R.P+'meta/seats',{['s'+i]:{uid:R.uid,name:PLAYER()},['s'+my]:null}).catch(e=>toast(errText(e)));
    }else if(a==='start')hostStart();
    else if(a==='share')shareCode();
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
    const V=toView(pub,me,hand);
    V.auto=pub.auto?[0,1,2,3].map(i=>pub.auto[(i+me)%4]):[false,false,false,false];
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
    let h='<div class="btns">';
    if(!G.ready[0])h+='<button class="btn gold" data-m="next">'+t('Sljedeće dijeljenje ▶')+'</button>';
    else h+='<p class="note" style="text-align:center">'+t('Čeka se: {w}',{w:waitingFor()})+'</p>';
    return h+'<button class="btn ghost" style="color:#0a4f33" data-m="sheet">'+t('Bodovna lista')+'</button></div>';
  }
  function matchEndButtons(){
    let h='<div class="btns">';
    if(R.meta.host===R.uid)h+='<button class="btn gold" data-m="again">'+t('Nova partija')+'</button><button class="btn" data-m="lobby">'+t('Natrag u čekaonicu')+'</button>';
    else h+='<p class="note" style="text-align:center">'+t('Domaćin može pokrenuti novu partiju.')+'</p>';
    return h+'<button class="btn ghost" style="color:#0a4f33" data-m="sheet">'+t('Bodovna lista')+'</button><button class="btn ghost" style="color:#0a4f33" data-m="leave">'+t('Izađi iz sobe')+'</button></div>';
  }
  function onButton(a){
    if(a==='next')send('ready',{});
    else if(a==='again')hostRematch();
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
      limit:(m.rules&&m.rules.limit)||1001,turnTime:(m.rules&&m.rules.turnTime)||0,created:m.created||db.now()};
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
    const ps=JSON.stringify(pub);
    const up=Object.assign({state:ps,hostdata:JSON.stringify(g)},extra||{});
    seatsOf(R.meta).forEach((st,s)=>{if(st)up['hands/'+st.uid]=JSON.stringify({mid:g.mid,handNo:g.handNo,hand:(g.hands&&g.hands[s])||[]});});
    db.update('rooms/'+R.code,up).catch(e=>toast(errText(e)));
    // domaćin ne čeka povratak iz baze
    if(ps!==R.pubStr||up['hands/'+R.uid]!==R.handStr){R.pubStr=ps;R.handStr=up['hands/'+R.uid];rebuild();}
  }
  function hostChanged(extra){
    const H=R&&R.host;if(!H||!H.g)return;
    H.g.names=namesOf(R.meta);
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
    if(a.mid!==g.mid||a.handNo!==g.handNo)return;
    let ok=false;
    if(a.type==='bid')ok=applyBid(g,s,a.suit||null);
    else if(a.type==='play')ok=!!applyPlay(g,s,a.card,a.bela!==false);
    else if(a.type==='decl')ok=applyDeclChoice(g,s,Array.isArray(a.cards)?a.cards:(a.cards?Object.values(a.cards):[]));
    else if(a.type==='ready'&&(g.phase==='declare'||g.phase==='handEnd')&&!g.ready[s]){g.ready[s]=true;ok=true;}
    if(ok)hostChanged();
  }
  function hostStart(){
    const m=R.meta;
    const g=newMatch(Object.assign({},DEFAULT_RULES,m.rules||{}),namesOf(m));
    dealHand(g);
    R.host.g=g;
    hostChanged({'meta/status':'playing'});
  }
  function hostRematch(){
    if(!R.host)return;
    const g=newMatch(Object.assign({},DEFAULT_RULES,R.meta.rules||{}),namesOf(R.meta));
    dealHand(g);R.host.g=g;UI.resultKey=null;closeModal();hostChanged();
  }
  function hostToLobby(){
    if(!R||!R.host)return;
    R.host.g=null;clearTimeout(R.host.timer);
    db.update('rooms/'+R.code,{'meta/status':'lobby',state:null,hostdata:null,hands:null}).catch(e=>toast(errText(e)));
  }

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

  const API={tick:netTick,send,statusLine,showMenu,onButton,handEndButtons,matchEndButtons,
    now:()=>db?db.now():Date.now(),
    resultKey:()=>(G.ready||[]).map(x=>x?1:0).join('')+(G.auto||[]).map(x=>x?1:0).join('')};
  resume();
  return{showHome,leave:()=>leave(true),_state:()=>R};
})();
