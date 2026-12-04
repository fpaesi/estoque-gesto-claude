// Homologação do Gesto Operação — Firebase de mentira.
//
// Substitui o SDK compat do Firebase por um banco guardado no próprio navegador
// (localStorage). Nada aqui fala com o projeto gesto-estoque: dá para testar à
// vontade sem risco para os dados da loja. Os dados de exemplo vêm dos arquivos
// seed-*.js, que registram funções em window.HML_SEEDS.
//
// Cobre só o que o app usa: doc/collection, get/set/update/delete/add, where,
// orderBy, limit, onSnapshot (com docChanges), batch, runTransaction, FieldValue
// (serverTimestamp, increment, delete, arrayUnion), FieldPath, Storage (put +
// getDownloadURL) e Functions (httpsCallable com respostas de exemplo).
(function(){
  'use strict';
  var CHAVE='gesto-hml-banco-v1', CHAVE_USER='gesto-hml-usuario';
  var store=new Map(), ouvintes=[];

  // ── Timestamp ────────────────────────────────────────────────────────────
  function Timestamp(ms){this.ms=ms;this.seconds=Math.floor(ms/1000);this.nanoseconds=0;}
  Timestamp.prototype.toDate=function(){return new Date(this.ms);};
  Timestamp.prototype.toMillis=function(){return this.ms;};
  Timestamp.now=function(){return new Timestamp(Date.now());};
  Timestamp.fromDate=function(d){return new Timestamp(d.getTime());};
  Timestamp.fromMillis=function(ms){return new Timestamp(ms);};

  function clone(o){
    if(o===undefined||o===null)return o;
    if(o instanceof Timestamp)return new Timestamp(o.ms);
    if(o instanceof Date)return new Timestamp(o.getTime());
    if(Array.isArray(o))return o.map(clone);
    if(typeof o==='object'){
      if(o.__ts)return new Timestamp(Date.now());
      var r={};for(var k in o){if(o[k]!==undefined)r[k]=clone(o[k]);}return r;
    }
    return o;
  }
  function paraTexto(v){return JSON.stringify(v,function(k,x){
    var bruto=this[k];
    return bruto instanceof Timestamp?{__hmlTs:bruto.ms}:x;});}
  function deTexto(t){return JSON.parse(t,function(k,x){return x&&typeof x==='object'&&typeof x.__hmlTs==='number'?new Timestamp(x.__hmlTs):x;});}

  function salvar(){
    try{var o={};store.forEach(function(v,k){o[k]=v;});localStorage.setItem(CHAVE,paraTexto(o));}catch(e){}
  }
  function carregar(){
    try{var t=localStorage.getItem(CHAVE);if(!t)return false;var o=deTexto(t);for(var k in o)store.set(k,o[k]);return store.size>0;}catch(e){return false;}
  }

  // ── FieldValue / FieldPath ────────────────────────────────────────────────
  function FP(){this.parts=[].slice.call(arguments);}
  var FV={
    serverTimestamp:function(){return {__ts:true};},
    increment:function(n){return {__inc:n};},
    delete:function(){return {__del:true};},
    arrayUnion:function(){return {__uni:[].slice.call(arguments)};},
    arrayRemove:function(){return {__rem:[].slice.call(arguments)};}
  };
  function aplicarValor(alvo,chave,v){
    if(v&&typeof v==='object'&&!Array.isArray(v)&&!(v instanceof Timestamp)){
      if(v.__del){delete alvo[chave];return;}
      if('__inc' in v){alvo[chave]=(Number(alvo[chave])||0)+v.__inc;return;}
      if(v.__uni){var a=Array.isArray(alvo[chave])?alvo[chave].slice():[];v.__uni.forEach(function(x){if(a.indexOf(x)<0)a.push(x);});alvo[chave]=a;return;}
      if(v.__rem){alvo[chave]=(Array.isArray(alvo[chave])?alvo[chave]:[]).filter(function(x){return v.__rem.indexOf(x)<0;});return;}
      if(v.__ts){alvo[chave]=new Timestamp(Date.now());return;}
    }
    alvo[chave]=clone(v);
  }
  function mesclar(a,b){ // set(..., {merge:true})
    var o=(a&&typeof a==='object'&&!Array.isArray(a))?a:{};
    for(var k in b){
      var v=b[k];
      if(v&&typeof v==='object'&&!Array.isArray(v)&&!(v instanceof Timestamp)&&!(v instanceof Date)&&!v.__del&&!('__inc' in v)&&!v.__uni&&!v.__rem&&!v.__ts){
        o[k]=mesclar(o[k]&&typeof o[k]==='object'&&!Array.isArray(o[k])&&!(o[k] instanceof Timestamp)?o[k]:{},v);
      }else aplicarValor(o,k,v);
    }
    return o;
  }
  function resolverTopo(d){var o={};for(var k in d)aplicarValor(o,k,d[k]);
    // FieldValues aninhados em set() sem merge: resolve em profundidade
    return (function r(x){if(Array.isArray(x))return x.map(r);if(x&&typeof x==='object'&&!(x instanceof Timestamp)){if(x.__ts)return new Timestamp(Date.now());var y={};for(var k in x)y[k]=r(x[k]);return y;}return x;})(o);}

  // ── leitura ───────────────────────────────────────────────────────────────
  function fotoDoc(path){
    var tem=store.has(path),id=path.split('/').pop();
    return {exists:tem,id:id,ref:docRef(path),metadata:{hasPendingWrites:false,fromCache:false},
      data:function(){return tem?clone(store.get(path)):undefined;},
      get:function(k){var d=store.get(path)||{};return clone(String(k).split('.').reduce(function(o,p){return o==null?undefined:o[p];},d));}};
  }
  function campo(d,k){return String(k).split('.').reduce(function(o,p){return o==null?undefined:o[p];},d);}
  function comparavel(v){return v instanceof Timestamp?v.ms:v;}
  function filhosDe(path){
    var out=[];store.forEach(function(v,k){if(k.indexOf(path+'/')===0&&k.slice(path.length+1).indexOf('/')<0)out.push(k);});
    return out.sort();
  }
  function executar(q){
    var chaves=filhosDe(q.path).filter(function(k){
      var d=store.get(k);
      return q.filtros.every(function(f){
        var v=comparavel(campo(d,f[0])),x=comparavel(f[2]);
        switch(f[1]){
          case '==':return v===x; case '!=':return v!==undefined&&v!==x;
          case '>=':return v!==undefined&&v>=x; case '<=':return v!==undefined&&v<=x;
          case '>':return v!==undefined&&v>x; case '<':return v!==undefined&&v<x;
          case 'in':return Array.isArray(f[2])&&f[2].indexOf(v)>=0;
          case 'array-contains':return Array.isArray(v)&&v.indexOf(x)>=0;
          default:return true;}
      });
    });
    q.ordem.forEach(function(o){
      chaves.sort(function(a,b){
        var va=comparavel(campo(store.get(a),o[0])),vb=comparavel(campo(store.get(b),o[0]));
        var c=va===vb?0:(va===undefined?-1:(vb===undefined?1:(va<vb?-1:1)));
        return o[1]==='desc'?-c:c;});
    });
    if(q.lim)chaves=chaves.slice(0,q.lim);
    var docs=chaves.map(fotoDoc);
    return {docs:docs,size:docs.length,empty:!docs.length,metadata:{hasPendingWrites:false,fromCache:false},
      forEach:function(f){docs.forEach(f);},docChanges:function(){return docs.map(function(d){return {type:'added',doc:d};});}};
  }

  // ── escrita + aviso aos ouvintes ──────────────────────────────────────────
  function avisar(path,tipo){
    salvar();
    ouvintes.slice().forEach(function(o){
      try{
        if(o.doc){if(o.path===path)o.cb(fotoDoc(path));return;}
        if(path.indexOf(o.q.path+'/')!==0||path.slice(o.q.path.length+1).indexOf('/')>=0)return;
        var r=executar(o.q),d=fotoDoc(path);
        r.docChanges=function(){return [{type:tipo,doc:d}];};
        o.cb(r);
      }catch(e){console.warn('[homologação] ouvinte falhou',e);}
    });
  }
  function gravarSet(path,d,opt){
    var novo=!store.has(path);
    store.set(path,(opt&&opt.merge)?mesclar(clone(store.get(path))||{},d):resolverTopo(d));
    avisar(path,novo?'added':'modified');
  }
  function gravarUpdate(path,args){
    if(!store.has(path)){var e=new Error('No document to update: '+path);e.code='not-found';throw e;}
    var cur=clone(store.get(path));
    function porCaminho(partes,v){var o=cur;for(var i=0;i<partes.length-1;i++){if(!o[partes[i]]||typeof o[partes[i]]!=='object')o[partes[i]]={};o=o[partes[i]];}aplicarValor(o,partes[partes.length-1],v);}
    if(args[0] instanceof FP||typeof args[0]==='string'){
      for(var i=0;i<args.length;i+=2)porCaminho(args[i] instanceof FP?args[i].parts:String(args[i]).split('.'),args[i+1]);
    }else{for(var k in args[0])porCaminho(k.split('.'),args[0][k]);}
    store.set(path,cur);avisar(path,'modified');
  }
  function apagar(path){if(store.has(path)){store.delete(path);avisar(path,'removed');}}
  function assinc(fn){return new Promise(function(ok,err){setTimeout(function(){try{ok(fn());}catch(e){err(e);}},HML.atraso);});}

  function docRef(path){
    return {id:path.split('/').pop(),path:path,
      get:function(){return assinc(function(){return fotoDoc(path);});},
      set:function(d,o){return assinc(function(){gravarSet(path,d,o);});},
      update:function(){var a=arguments;return assinc(function(){gravarUpdate(path,a);});},
      delete:function(){return assinc(function(){apagar(path);});},
      collection:function(n){return colRef(path+'/'+n);},
      onSnapshot:function(cb){var o={doc:true,path:path,cb:cb};ouvintes.push(o);setTimeout(function(){cb(fotoDoc(path));},0);return function(){ouvintes=ouvintes.filter(function(x){return x!==o;});};}};
  }
  function novoId(){return 'h'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);}
  function consulta(q){
    return {path:q.path,
      where:function(c,op,v){return consulta({path:q.path,filtros:q.filtros.concat([[c,op,v]]),ordem:q.ordem,lim:q.lim});},
      orderBy:function(c,dir){return consulta({path:q.path,filtros:q.filtros,ordem:q.ordem.concat([[c,dir||'asc']]),lim:q.lim});},
      limit:function(n){return consulta({path:q.path,filtros:q.filtros,ordem:q.ordem,lim:n});},
      get:function(){return assinc(function(){return executar(q);});},
      onSnapshot:function(cb){var o={q:q,cb:cb};ouvintes.push(o);setTimeout(function(){cb(executar(q));},0);return function(){ouvintes=ouvintes.filter(function(x){return x!==o;});};},
      doc:function(id){return docRef(q.path+'/'+(id||novoId()));},
      add:function(d){var r=docRef(q.path+'/'+novoId());return r.set(d).then(function(){return r;});}};
  }
  function colRef(path){return consulta({path:path,filtros:[],ordem:[],lim:0});}

  var fs={collection:colRef,doc:docRef,settings:function(){},
    enablePersistence:function(){return Promise.resolve();},
    batch:function(){var ops=[];return {
      set:function(r,d,o){ops.push(function(){gravarSet(r.path,d,o);});return this;},
      update:function(r){var a=[].slice.call(arguments,1);ops.push(function(){gravarUpdate(r.path,a);});return this;},
      delete:function(r){ops.push(function(){apagar(r.path);});return this;},
      commit:function(){return assinc(function(){ops.forEach(function(f){f();});});}};},
    runTransaction:function(fn){return Promise.resolve(fn({
      get:function(r){return Promise.resolve(fotoDoc(r.path));},
      set:function(r,d,o){gravarSet(r.path,d,o);return this;},
      update:function(r){gravarUpdate(r.path,[].slice.call(arguments,1));return this;},
      delete:function(r){apagar(r.path);return this;}}));}};
  function firestoreFn(){return fs;}
  firestoreFn.FieldValue=FV;firestoreFn.FieldPath=FP;firestoreFn.Timestamp=Timestamp;

  // ── Auth: dois usuários de teste, troca pela faixa de homologação ─────────
  var USUARIOS={
    gestor:{uid:'hml-gestor',email:'gestor@homologacao.teste',displayName:'Gestor Teste'},
    cozinha:{uid:'hml-cozinha',email:'cozinha@homologacao.teste',displayName:'Cozinha Teste'}
  };
  function usuarioAtual(){
    var k='gestor';try{k=localStorage.getItem(CHAVE_USER)||'gestor';}catch(e){}
    var u=USUARIOS[k]||USUARIOS.gestor;
    return {uid:u.uid,email:u.email,displayName:u.displayName,
      updateProfile:function(){return Promise.resolve();},updatePassword:function(){return Promise.resolve();},
      reauthenticateWithCredential:function(){return Promise.resolve();},getIdToken:function(){return Promise.resolve('hml');}};
  }
  var authCbs=[],authObj={currentUser:null,
    onAuthStateChanged:function(cb){authCbs.push(cb);setTimeout(function(){authObj.currentUser=usuarioAtual();cb(authObj.currentUser);},0);return function(){};},
    signInWithEmailAndPassword:function(){authObj.currentUser=usuarioAtual();authCbs.forEach(function(cb){cb(authObj.currentUser);});return Promise.resolve({user:authObj.currentUser});},
    signOut:function(){authObj.currentUser=null;authCbs.forEach(function(cb){cb(null);});return Promise.resolve();},
    sendPasswordResetEmail:function(){return Promise.resolve();},
    createUserWithEmailAndPassword:function(){return Promise.resolve({user:{uid:novoId(),updateProfile:function(){return Promise.resolve();}}});}};
  function authFn(){return authObj;}
  authFn.EmailAuthProvider={credential:function(){return {};}};

  // ── Storage: guarda o arquivo como blob: só enquanto a página está aberta ─
  var arquivos={};
  function storRef(p){return {fullPath:p,
    child:function(c){return storRef((p?p+'/':'')+c);},
    put:function(b){try{arquivos[p]=URL.createObjectURL(b);}catch(e){arquivos[p]='';}var t=Promise.resolve({ref:storRef(p)});t.on=function(){};return t;},
    putString:function(s){arquivos[p]=s;return Promise.resolve({ref:storRef(p)});},
    getDownloadURL:function(){return Promise.resolve(arquivos[p]||'');},
    delete:function(){delete arquivos[p];return Promise.resolve();}};}

  // ── Functions: respostas de exemplo (window.HML.funcoes pode acrescentar) ─
  var HML=window.HML={atraso:40,store:store,Timestamp:Timestamp,funcoes:{},usuarios:USUARIOS,
    set:function(path,d){store.set(path,clone(d));},
    get:function(path){return clone(store.get(path));},
    hoje:function(delta){var d=new Date();d.setDate(d.getDate()+(delta||0));return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');},
    ms:function(deltaDias,hora,min){var d=new Date();d.setDate(d.getDate()+(deltaDias||0));if(hora!=null)d.setHours(hora,min||0,0,0);return d.getTime();},
    papel:function(){try{return localStorage.getItem(CHAVE_USER)||'gestor';}catch(e){return 'gestor';}},
    trocarPapel:function(k){try{localStorage.setItem(CHAVE_USER,k);}catch(e){}location.reload();},
    reiniciar:function(){try{Object.keys(localStorage).forEach(function(k){localStorage.removeItem(k);});}catch(e){}
      try{indexedDB.databases&&indexedDB.databases().then(function(l){l.forEach(function(d){indexedDB.deleteDatabase(d.name);});});}catch(e){}
      location.reload();}};
  function chamavel(nome){return function(dados){
    return new Promise(function(ok){setTimeout(function(){
      var f=HML.funcoes[nome];
      ok({data:f?f(dados||{}):{ok:true,homologacao:true}});
    },600);});};}

  window.firebase={apps:[],SDK_VERSION:'homologacao',
    initializeApp:function(){var a={name:'hml',auth:authFn,firestore:firestoreFn,delete:function(){return Promise.resolve();}};window.firebase.apps.push(a);return a;},
    app:function(){return {name:'hml',auth:authFn,firestore:firestoreFn};},
    firestore:firestoreFn,auth:authFn,
    storage:function(){return {ref:function(p){return storRef(p||'');},refFromURL:function(u){return storRef(u);}};},
    functions:function(){return {httpsCallable:chamavel};}};

  // ── dados de exemplo ──────────────────────────────────────────────────────
  // Os seed-*.js carregam DEPOIS deste arquivo e chamam HML.semear(fn).
  var temBanco=carregar();
  HML.semear=function(fn){if(temBanco)return;try{fn(HML);salvar();}catch(e){console.error('[homologação] seed falhou',e);}};
  HML.sempre=function(fn){try{fn(HML);}catch(e){console.error('[homologação] ajuste falhou',e);}};
})();
