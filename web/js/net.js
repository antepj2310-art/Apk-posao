'use strict';
/* =====================================================================
   BAZA ZA ONLINE IGRU – isto sučelje za dvije izvedbe:
   - FireDB:  Firebase Realtime Database + anonimna prijava
   - LocalDB: test bez interneta (?local=1) – localStorage + BroadcastChannel,
              svaka kartica preglednika je zaseban igrač
   Sučelje: init(), uid, get(p), set(p,v), update(p,obj), push(p,v), remove(p),
            on(p,cb)->off, onChildAdded(p,cb)->off, presence(p,v), now()
   ===================================================================== */
const NetDB=(function(){
  const parts=p=>String(p).split('/').filter(Boolean);
  const copy=v=>v===undefined?null:JSON.parse(JSON.stringify(v));
  const PUSH_CHARS='-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
  let lastPush=0,pushSeq=0;
  function pushKey(){
    let t=Date.now();if(t===lastPush)pushSeq++;else{lastPush=t;pushSeq=0;}
    let s='';for(let i=0;i<8;i++){s=PUSH_CHARS[t%64]+s;t=Math.floor(t/64);}
    return s+String(pushSeq).padStart(4,'0')+Math.random().toString(36).slice(2,8);
  }

  /* ---------------- lokalna baza (test u više kartica) ---------------- */
  class LocalDB{
    constructor(){
      this.kind='local';this.key='belot.localdb';
      this.uid=sessionStorage.getItem('belot.local.uid');
      if(!this.uid){this.uid='u'+Math.random().toString(36).slice(2,10);sessionStorage.setItem('belot.local.uid',this.uid);}
      this.ls=[];this.gone=[];
      this.bc=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('belot-localdb'):null;
      if(this.bc)this.bc.onmessage=()=>this._fire();
      else window.addEventListener('storage',e=>{if(e.key===this.key)this._fire();});
      window.addEventListener('pagehide',()=>{for(const p of this.gone)this._apply([[p,null]]);});
    }
    async init(){return this;}
    // računi za test: e-mail → {pass, uid} u localStorage
    _accts(){try{return JSON.parse(localStorage.getItem('belot.localaccts')||'{}');}catch(e){return{};}}
    _err(code){const e=new Error(code);e.code=code;return e;}
    _setUid(u){this.uid=u;sessionStorage.setItem('belot.local.uid',u);}
    get acct(){const e=sessionStorage.getItem('belot.local.acct');return e?{email:e}:null;}
    async register(email,pass){
      const A=this._accts();email=String(email).trim().toLowerCase();
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw this._err('auth/invalid-email');
      if(A[email])throw this._err('auth/email-already-in-use');
      if(String(pass).length<6)throw this._err('auth/weak-password');
      A[email]={pass,uid:this.uid};localStorage.setItem('belot.localaccts',JSON.stringify(A));sessionStorage.setItem('belot.local.acct',email);
    }
    async login(email,pass){
      const A=this._accts();email=String(email).trim().toLowerCase();const a=A[email];
      if(!a||a.pass!==pass)throw this._err('auth/invalid-credential');
      this._setUid(a.uid);sessionStorage.setItem('belot.local.acct',email);
    }
    async logout(){sessionStorage.removeItem('belot.local.acct');this._setUid('u'+Math.random().toString(36).slice(2,10));}
    async resetPassword(email){if(!this._accts()[String(email).trim().toLowerCase()])throw this._err('auth/user-not-found');}
    async reauth(pass){const a=this._accts()[this.acct&&this.acct.email];if(!a||a.pass!==pass)throw this._err('auth/invalid-credential');}
    async deleteUser(){const A=this._accts();delete A[this.acct&&this.acct.email];localStorage.setItem('belot.localaccts',JSON.stringify(A));await this.logout();}
    now(){return Date.now();}
    _root(){try{return JSON.parse(localStorage.getItem(this.key)||'{}')||{};}catch(e){return{};}}
    _at(root,p){let o=root;for(const k of parts(p)){if(o===null||typeof o!=='object'||!(k in o))return null;o=o[k];}return o===undefined?null:o;}
    _apply(ops){
      const root=this._root();
      for(const [p,v] of ops){
        const ks=parts(p);let o=root;const chain=[];
        for(let i=0;i<ks.length-1;i++){if(o[ks[i]]===null||typeof o[ks[i]]!=='object')o[ks[i]]={};chain.push([o,ks[i]]);o=o[ks[i]];}
        const last=ks[ks.length-1];
        if(v===null||v===undefined){delete o[last];
          for(let i=chain.length-1;i>=0;i--){const [par,k]=chain[i];if(Object.keys(par[k]).length)break;delete par[k];}}
        else o[last]=copy(v);
      }
      localStorage.setItem(this.key,JSON.stringify(root));
      if(this.bc)this.bc.postMessage(1);
      setTimeout(()=>this._fire(),0);
    }
    _fire(){
      const root=this._root();
      for(const l of this.ls.slice()){
        if(l.dead)continue;
        const v=this._at(root,l.path),s=JSON.stringify(v);
        if(s!==l.last){l.last=s;l.cb(copy(v));}
      }
    }
    async get(p){return copy(this._at(this._root(),p));}
    ts(){return Date.now();}
    // više kartica piše u isti localStorage: zaključavanje sprječava da jedna pregazi drugu
    _lock(fn){return typeof navigator!=='undefined'&&navigator.locks?navigator.locks.request('belot-localdb',()=>{fn();}):Promise.resolve(fn());}
    set(p,v){return this._lock(()=>this._apply([[p,v]]));}
    update(p,obj){return this._lock(()=>this._apply(Object.keys(obj).map(k=>[p+'/'+k,obj[k]])));}
    remove(p){return this._lock(()=>this._apply([[p,null]]));}
    push(p,v){const k=pushKey();this._apply([[p+'/'+k,v]]);return k;}
    on(p,cb){
      const l={path:p,cb,last:undefined};this.ls.push(l);
      setTimeout(()=>{if(!l.dead){const v=this._at(this._root(),p);l.last=JSON.stringify(v);cb(copy(v));}},0);
      return()=>{l.dead=true;this.ls=this.ls.filter(x=>x!==l);};
    }
    onChildAdded(p,cb){
      const seen=new Set();
      return this.on(p,v=>{if(!v)return;for(const k of Object.keys(v).sort())if(!seen.has(k)){seen.add(k);cb(k,v[k]);}});
    }
    async top(p,child,n){const v=this._at(this._root(),p)||{};return Object.keys(v).map(k=>Object.assign({id:k},v[k])).sort((a,b)=>(b[child]||0)-(a[child]||0)).slice(0,n);}
    presence(p,v){this.gone.push(p);const x=typeof v==='function'?v():v;if(x!=null)this._lock(()=>this._apply([[p,x]]));return()=>{this.gone=this.gone.filter(y=>y!==p);};}
  }

  /* ---------------- Firebase ---------------- */
  const SDK='https://www.gstatic.com/firebasejs/10.12.2/';
  function loadScript(src){
    return new Promise((ok,fail)=>{
      if(document.querySelector('script[src="'+src+'"]'))return ok();
      const s=document.createElement('script');s.src=src;s.onload=()=>ok();s.onerror=()=>fail(new Error('Ne mogu učitati '+src));
      document.head.appendChild(s);
    });
  }
  class FireDB{
    constructor(cfg){this.kind='firebase';this.cfg=cfg;this.offset=0;this.uid=null;}
    async init(){
      await loadScript(SDK+'firebase-app-compat.js');
      await loadScript(SDK+'firebase-auth-compat.js');
      await loadScript(SDK+'firebase-database-compat.js');
      const fb=window.firebase;
      if(!fb.apps.length)fb.initializeApp(this.cfg);
      const auth=fb.auth();this.auth=auth;
      try{auth.languageCode=(typeof langCode==='function'?langCode():'hr');}catch(e){}
      await new Promise(ok=>{const off=auth.onAuthStateChanged(()=>{off();ok();});});
      if(!auth.currentUser)await auth.signInAnonymously();
      this.uid=auth.currentUser.uid;
      this.db=fb.database();
      this.db.ref('.info/serverTimeOffset').on('value',s=>{this.offset=s.val()||0;});
      return this;
    }
    now(){return Date.now()+this.offset;}
    ts(){return window.firebase.database.ServerValue.TIMESTAMP;}   // vrijeme poslužitelja (provjeravaju ga pravila)
    ref(p){return p?this.db.ref(p):this.db.ref();}
    // pravi račun (e-mail i lozinka); anonimni račun se pretvara u pravi, pa uid i rang ostaju
    get acct(){const u=this.auth.currentUser;return u&&!u.isAnonymous?{email:u.email}:null;}
    _cred(email,pass){return window.firebase.auth.EmailAuthProvider.credential(String(email).trim(),pass);}
    async register(email,pass){await this.auth.currentUser.linkWithCredential(this._cred(email,pass));this.uid=this.auth.currentUser.uid;}
    async login(email,pass){await this.auth.signInWithEmailAndPassword(String(email).trim(),pass);this.uid=this.auth.currentUser.uid;}
    async logout(){await this.auth.signOut();await this.auth.signInAnonymously();this.uid=this.auth.currentUser.uid;}
    resetPassword(email){return this.auth.sendPasswordResetEmail(String(email).trim());}
    reauth(pass){const u=this.auth.currentUser;return u.reauthenticateWithCredential(this._cred(u.email,pass));}
    async deleteUser(){await this.auth.currentUser.delete();await this.auth.signInAnonymously();this.uid=this.auth.currentUser.uid;}
    async get(p){return(await this.ref(p).get()).val();}
    set(p,v){return this.ref(p).set(v);}
    update(p,obj){return this.ref(p).update(obj);}
    remove(p){return this.ref(p).remove();}
    push(p,v){const r=this.ref(p).push();r.set(v);return r.key;}
    on(p,cb){const r=this.ref(p),f=s=>cb(s.val());r.on('value',f,()=>cb(null));return()=>r.off('value',f);}
    async top(p,child,n){const s=await this.ref(p).orderByChild(child).limitToLast(n).get();const out=[];s.forEach(c=>{out.push(Object.assign({id:c.key},c.val()));});return out.reverse();}
    onChildAdded(p,cb){const r=this.ref(p),f=s=>cb(s.key,s.val());r.on('child_added',f);return()=>r.off('child_added',f);}
    // prisutnost: zapis koji server sam briše kad se veza prekine (i obnovi se nakon ponovnog spajanja)
    presence(p,v){
      const r=this.ref(p),c=this.ref('.info/connected');
      const f=s=>{if(s.val()===true){r.onDisconnect().remove().then(()=>{const x=typeof v==='function'?v():v;if(x!=null)return r.set(x);});}};
      c.on('value',f);
      return()=>{c.off('value',f);r.onDisconnect().cancel();};
    }
  }

  return{
    isLocal(){return /[?&]local=1\b/.test(location.search);},
    available(){return this.isLocal()||!!(window.FIREBASE_CONFIG&&window.FIREBASE_CONFIG.apiKey);},
    async connect(){
      if(this.isLocal())return new LocalDB().init();
      if(!this.available())throw new Error('Online igra nije podešena (web/firebase-config.js).');
      return new FireDB(window.FIREBASE_CONFIG).init();
    }
  };
})();
