// Homologação com dados reais — escudo de somente leitura.
//
// O app usa o Firebase de verdade (login real, leituras reais do projeto
// gesto-estoque), mas NENHUMA gravação sai do aparelho:
//
//   camada 1 — toda escrita do Firestore (set, update, delete, add, lote,
//              transação) vai para uma "camada de teste" guardada no navegador.
//              As leituras mostram os dados reais COM essa camada por cima, então
//              o app se comporta como se tivesse gravado.
//   camada 2 — Storage (fotos e vídeos), Cloud Functions e mudanças de conta
//              (senha, novo usuário) são barrados.
//   camada 3 — guarda de rede: mesmo que algum caminho escape das camadas acima,
//              os pedidos de gravação são cortados antes de sair do navegador, e
//              a faixa de homologação mostra quantos foram barrados (o normal é 0).
//
// Carrega DEPOIS do SDK do Firebase e ANTES do script do app.
(function(){
  'use strict';
  if(!window.firebase||!firebase.firestore){console.error('[escudo] SDK do Firebase não carregou; a homologação com dados reais não pode abrir.');return;}
  var F=firebase.firestore;
  var CHAVE='escudo-camada-v1';
  var camada=new Map();            // caminho -> {d:dados} | {x:1} (apagado)
  var ouvintes=[];
  var HML=window.HML={real:true,barrados:[],aoMudar:[],Timestamp:F.Timestamp,
    alteracoes:function(){return camada.size;},
    descartar:function(){camada.clear();try{localStorage.removeItem(CHAVE);}catch(e){}location.reload();},
    reiniciar:function(){Promise.resolve(window.HML_LIMPAR?window.HML_LIMPAR():null).then(function(){location.reload();},function(){location.reload();});}};
  function mudou(){HML.aoMudar.forEach(function(f){try{f();}catch(e){}});}

  // ══ camada 3: guarda de rede ═════════════════════════════════════════════
  function gravacao(url,metodo){
    var u=String(url||''),m=String(metodo||'GET').toUpperCase();
    if(/firestore\.googleapis\.com/.test(u))return /\/Write\/|Firestore\/Write|Firestore\/Commit|:commit\b|:write\b|:batchWrite\b|:rollback\b/i.test(u);
    if(/firebasestorage\.googleapis\.com|\.firebasestorage\.app|storage\.googleapis\.com/.test(u))return m!=='GET'&&m!=='HEAD'&&m!=='OPTIONS';
    if(/cloudfunctions\.net|\.run\.app/.test(u))return true;
    if(/identitytoolkit\.googleapis\.com/.test(u))return /accounts:(update|signUp|delete|sendOobCode|resetPassword|sendVerificationCode)/i.test(u);
    return false;
  }
  function barrar(url,de){HML.barrados.push({url:String(url).split('?')[0],de:de,em:Date.now()});console.warn('[escudo] gravação barrada na rede ('+de+'):',String(url).split('?')[0]);mudou();}
  var X=XMLHttpRequest.prototype,xo=X.open,xs=X.send;
  X.open=function(m,u){this.__hmlBarrar=gravacao(u,m)?String(u):null;return xo.apply(this,arguments);};
  X.send=function(){
    if(this.__hmlBarrar){var x=this;barrar(x.__hmlBarrar,'xhr');setTimeout(function(){try{x.dispatchEvent(new ProgressEvent('error'));x.dispatchEvent(new ProgressEvent('loadend'));}catch(e){}},0);return;}
    return xs.apply(this,arguments);
  };
  var ff=window.fetch;
  if(ff)window.fetch=function(req,opt){
    var u=typeof req==='string'?req:(req&&req.url),m=(opt&&opt.method)||(req&&req.method)||'GET';
    if(gravacao(u,m)){barrar(u,'fetch');return Promise.reject(new TypeError('Homologação: gravação barrada.'));}
    return ff.apply(this,arguments);
  };
  if(navigator.sendBeacon){var sb=navigator.sendBeacon.bind(navigator);navigator.sendBeacon=function(u){if(gravacao(u,'POST')){barrar(u,'beacon');return false;}return sb.apply(null,arguments);};}

  // ══ camada 1: Firestore ══════════════════════════════════════════════════
  var TS=F.Timestamp;
  function ehTS(v){return v&&typeof v==='object'&&typeof v.toMillis==='function'&&typeof v.toDate==='function';}
  function clone(o){
    if(o===undefined||o===null)return o;
    if(ehTS(o))return TS.fromMillis(o.toMillis());
    if(o instanceof Date)return TS.fromMillis(o.getTime());
    if(Array.isArray(o))return o.map(clone);
    if(typeof o==='object'){
      if(o.__hmlFV==='ts')return TS.now();
      var r={};for(var k in o){if(o[k]!==undefined)r[k]=clone(o[k]);}return r;
    }
    return o;
  }
  function paraTexto(v){return JSON.stringify(v,function(k,x){var b=this[k];return ehTS(b)?{__hmlTs:b.toMillis()}:x;});}
  function deTexto(t){return JSON.parse(t,function(k,x){return x&&typeof x==='object'&&typeof x.__hmlTs==='number'?TS.fromMillis(x.__hmlTs):x;});}
  function salvar(){try{var o={};camada.forEach(function(v,k){o[k]=v;});localStorage.setItem(CHAVE,paraTexto(o));}catch(e){console.warn('[escudo] não consegui guardar a camada de teste',e);}mudou();}
  try{var t0=localStorage.getItem(CHAVE);if(t0){var o0=deTexto(t0);for(var k0 in o0)camada.set(k0,o0[k0]);}}catch(e){}

  // FieldValue e FieldPath próprios: como nada chega ao SDK, quem interpreta é o escudo
  function FP(){this.parts=[].slice.call(arguments);}
  var FV={serverTimestamp:function(){return {__hmlFV:'ts'};},increment:function(n){return {__hmlFV:'inc',n:n};},
    delete:function(){return {__hmlFV:'del'};},arrayUnion:function(){return {__hmlFV:'uni',a:[].slice.call(arguments)};},
    arrayRemove:function(){return {__hmlFV:'rem',a:[].slice.call(arguments)};}};
  try{F.FieldValue=FV;F.FieldPath=FP;}catch(e){}
  if(F.FieldValue!==FV||F.FieldPath!==FP){try{Object.defineProperty(F,'FieldValue',{value:FV,configurable:true});Object.defineProperty(F,'FieldPath',{value:FP,configurable:true});}catch(e){console.error('[escudo] não consegui trocar FieldValue/FieldPath',e);}}

  function aplicarValor(alvo,chave,v){
    if(v&&typeof v==='object'&&v.__hmlFV){
      if(v.__hmlFV==='del'){delete alvo[chave];return;}
      if(v.__hmlFV==='inc'){alvo[chave]=(Number(alvo[chave])||0)+v.n;return;}
      if(v.__hmlFV==='uni'){var a=Array.isArray(alvo[chave])?alvo[chave].slice():[];v.a.forEach(function(x){if(a.indexOf(x)<0)a.push(x);});alvo[chave]=a;return;}
      if(v.__hmlFV==='rem'){alvo[chave]=(Array.isArray(alvo[chave])?alvo[chave]:[]).filter(function(x){return v.a.indexOf(x)<0;});return;}
      if(v.__hmlFV==='ts'){alvo[chave]=TS.now();return;}
    }
    alvo[chave]=clone(v);
  }
  function simples(v){return v&&typeof v==='object'&&!Array.isArray(v)&&!ehTS(v)&&!(v instanceof Date)&&!v.__hmlFV;}
  function mesclar(a,b){var o=simples(a)?a:{};for(var k in b){var v=b[k];if(simples(v))o[k]=mesclar(simples(o[k])?o[k]:{},v);else aplicarValor(o,k,v);}return o;}
  function resolver(x){ // set() sem merge: resolve sentinelas em qualquer profundidade
    if(Array.isArray(x))return x.map(resolver);
    if(x&&typeof x==='object'&&!ehTS(x)&&!(x instanceof Date)){
      if(x.__hmlFV==='ts')return TS.now();
      if(x.__hmlFV)return undefined;
      var y={};for(var k in x){var r=resolver(x[k]);if(r!==undefined)y[k]=r;}return y;
    }
    return clone(x);
  }
  function campo(d,k){return String(k).split('.').reduce(function(o,p){return o==null?undefined:o[p];},d);}
  function comp(v){return ehTS(v)?v.toMillis():v;}

  var D=F.DocumentReference.prototype,Q=F.Query.prototype,C=F.CollectionReference.prototype;
  var real={dGet:D.get,dSnap:D.onSnapshot,qGet:Q.get,qSnap:Q.onSnapshot,where:Q.where,orderBy:Q.orderBy,limit:Q.limit};

  function fotoFalsa(ref,dados){ // documento vindo da camada de teste
    var tem=dados!==undefined&&dados!==null;
    return {exists:tem,id:ref.id,ref:ref,metadata:{hasPendingWrites:false,fromCache:false},
      data:function(){return tem?clone(dados):undefined;},
      get:function(k){return tem?clone(campo(dados,k instanceof FP?k.parts.join('.'):k)):undefined;}};
  }
  function lerDoc(ref){ // dados atuais do documento: camada de teste, senão o servidor
    var c=camada.get(ref.path);
    if(c)return Promise.resolve(c.x?undefined:clone(c.d));
    return real.dGet.call(ref).then(function(s){return s.exists?s.data():undefined;});
  }
  var fila=Promise.resolve(); // escritas em ordem, mesmo quando uma precisa ler o servidor antes
  function emFila(fn){var p=fila.then(fn);fila=p.catch(function(){});return p;}
  function avisar(path){
    salvar();
    ouvintes.slice().forEach(function(o){try{o.reemitir(path);}catch(e){console.warn('[escudo] ouvinte',e);}});
  }
  function gravarSet(ref,d,opt){
    if(opt&&(opt.merge||opt.mergeFields))return lerDoc(ref).then(function(base){camada.set(ref.path,{d:mesclar(base||{},d)});avisar(ref.path);});
    camada.set(ref.path,{d:resolver(d)});avisar(ref.path);return Promise.resolve();
  }
  function gravarUpdate(ref,args){
    return lerDoc(ref).then(function(cur){
      if(cur===undefined){var e=new Error('No document to update: '+ref.path);e.code='not-found';throw e;}
      function porCaminho(partes,v){var o=cur;for(var i=0;i<partes.length-1;i++){if(!simples(o[partes[i]]))o[partes[i]]={};o=o[partes[i]];}aplicarValor(o,partes[partes.length-1],v);}
      if(args[0] instanceof FP||typeof args[0]==='string'){for(var i=0;i<args.length;i+=2)porCaminho(args[i] instanceof FP?args[i].parts:String(args[i]).split('.'),args[i+1]);}
      else{for(var k in args[0])porCaminho(k.split('.'),args[0][k]);}
      camada.set(ref.path,{d:cur});avisar(ref.path);
    });
  }
  function apagar(ref){camada.set(ref.path,{x:1});avisar(ref.path);return Promise.resolve();}

  D.set=function(d,o){var r=this;return emFila(function(){return gravarSet(r,d,o);});};
  D.update=function(){var r=this,a=[].slice.call(arguments);return emFila(function(){return gravarUpdate(r,a);});};
  D.delete=function(){var r=this;return emFila(function(){return apagar(r);});};
  D.get=function(){var r=this,c=camada.get(r.path);
    if(c)return Promise.resolve(fotoFalsa(r,c.x?undefined:c.d));
    return real.dGet.apply(r,arguments);};
  D.onSnapshot=function(){
    var r=this,args=[].slice.call(arguments),cb=args.filter(function(a){return typeof a==='function';})[0],obs=args.filter(function(a){return a&&typeof a==='object'&&typeof a.next==='function';})[0];
    var entrega=cb||(obs&&obs.next.bind(obs)),ultimo=null;
    function emitir(){var c=camada.get(r.path);if(c)entrega(fotoFalsa(r,c.x?undefined:c.d));else if(ultimo)entrega(ultimo);}
    var o={reemitir:function(p){if(p===r.path)emitir();}};ouvintes.push(o);
    var erro=args.filter(function(a){return typeof a==='function';})[1];
    var parar=real.dSnap.call(r,function(s){ultimo=s;emitir();},erro||function(e){console.warn('[escudo] onSnapshot',e);});
    return function(){ouvintes=ouvintes.filter(function(x){return x!==o;});parar();};
  };

  // consultas: guarda filtros/ordem/limite para aplicar também à camada de teste
  function meta(q){return q.__hml||{path:q.path,filtros:[],ordem:[],lim:0};}
  function comMeta(q,m){try{Object.defineProperty(q,'__hml',{value:m,configurable:true});}catch(e){q.__hml=m;}return q;}
  Q.where=function(c,op,v){var m=meta(this);return comMeta(real.where.apply(this,arguments),{path:m.path,filtros:m.filtros.concat([[c instanceof FP?c.parts.join('.'):c,op,v]]),ordem:m.ordem,lim:m.lim});};
  Q.orderBy=function(c,dir){var m=meta(this);return comMeta(real.orderBy.apply(this,arguments),{path:m.path,filtros:m.filtros,ordem:m.ordem.concat([[c instanceof FP?c.parts.join('.'):c,dir||'asc']]),lim:m.lim});};
  Q.limit=function(n){var m=meta(this);return comMeta(real.limit.apply(this,arguments),{path:m.path,filtros:m.filtros,ordem:m.ordem,lim:n});};
  function casa(d,filtros){
    return filtros.every(function(f){
      var v=comp(campo(d,f[0])),x=comp(f[2]);
      switch(f[1]){
        case '==':return v===x; case '!=':return v!==undefined&&v!==x;
        case '>=':return v!==undefined&&v>=x; case '<=':return v!==undefined&&v<=x;
        case '>':return v!==undefined&&v>x; case '<':return v!==undefined&&v<x;
        case 'in':return Array.isArray(f[2])&&f[2].indexOf(v)>=0;
        case 'array-contains':return Array.isArray(v)&&v.indexOf(x)>=0;
        default:return true;}
    });
  }
  function filhoDireto(path,col){return path.indexOf(col+'/')===0&&path.slice(col.length+1).indexOf('/')<0;}
  function montar(q,snapReal,anterior){ // resultado real + camada de teste por cima
    var m=meta(q),col=m.path,docs=[],visto={};
    snapReal.docs.forEach(function(s){
      var c=camada.get(s.ref.path);visto[s.ref.path]=1;
      if(!c){docs.push({path:s.ref.path,foto:s,dados:null});return;}
      if(c.x||!casa(c.d,m.filtros))return;
      docs.push({path:s.ref.path,foto:fotoFalsa(s.ref,c.d),dados:c.d});
    });
    var extra=false;
    if(col)camada.forEach(function(c,path){
      if(visto[path]||c.x||!filhoDireto(path,col)||!casa(c.d,m.filtros))return;
      var ref=firebase.firestore().doc(path);extra=true;
      docs.push({path:path,foto:fotoFalsa(ref,c.d),dados:c.d});
    });
    if(m.ordem.length&&(extra||docs.some(function(x){return x.dados;}))){
      var val=function(x,k){return comp(x.dados?campo(x.dados,k):x.foto.get(k));};
      m.ordem.slice().reverse().forEach(function(o){docs.sort(function(a,b){var va=val(a,o[0]),vb=val(b,o[0]);var c=va===vb?0:(va===undefined?-1:(vb===undefined?1:(va<vb?-1:1)));return o[1]==='desc'?-c:c;});});
    }
    if(m.lim)docs=docs.slice(0,m.lim);
    var fotos=docs.map(function(x){return x.foto;}),agora={};
    docs.forEach(function(x){agora[x.path]={foto:x.foto,txt:x.foto.exists===false?'':paraTexto(x.foto.data())};});
    var mudancas=[];
    if(anterior){
      Object.keys(agora).forEach(function(p){if(!anterior[p])mudancas.push({type:'added',doc:agora[p].foto});else if(anterior[p].txt!==agora[p].txt)mudancas.push({type:'modified',doc:agora[p].foto});});
      Object.keys(anterior).forEach(function(p){if(!agora[p])mudancas.push({type:'removed',doc:anterior[p].foto});});
    }else Object.keys(agora).forEach(function(p){mudancas.push({type:'added',doc:agora[p].foto});});
    return {snap:{docs:fotos,size:fotos.length,empty:!fotos.length,metadata:{hasPendingWrites:false,fromCache:!!(snapReal.metadata&&snapReal.metadata.fromCache)},query:q,
      forEach:function(f){fotos.forEach(f);},docChanges:function(){return mudancas;}},estado:agora,mudancas:mudancas};
  }
  Q.get=function(){var q=this;return real.qGet.apply(q,arguments).then(function(s){return montar(q,s,null).snap;});};
  Q.onSnapshot=function(){
    var q=this,args=[].slice.call(arguments),fns=args.filter(function(a){return typeof a==='function';}),obs=args.filter(function(a){return a&&typeof a==='object'&&typeof a.next==='function';})[0];
    var entrega=fns[0]||(obs&&obs.next.bind(obs)),ultimoReal=null,estado=null,col=meta(q).path;
    function emitir(forcar){if(!ultimoReal)return;var r=montar(q,ultimoReal,estado);var primeira=!estado;estado=r.estado;if(primeira||forcar||r.mudancas.length)entrega(r.snap);}
    var o={reemitir:function(p){if(col&&filhoDireto(p,col))emitir(false);}};ouvintes.push(o);
    var parar=real.qSnap.call(q,function(s){ultimoReal=s;emitir(false);},fns[1]||function(e){console.warn('[escudo] onSnapshot',e);});
    return function(){ouvintes=ouvintes.filter(function(x){return x!==o;});parar();};
  };
  C.add=function(d){var r=this.doc();return r.set(d).then(function(){return r;});};

  // lote e transação: mesma camada de teste
  function loteFalso(){var ops=[];return {
    set:function(r,d,o){ops.push(function(){return gravarSet(r,d,o);});return this;},
    update:function(r){var a=[].slice.call(arguments,1);ops.push(function(){return gravarUpdate(r,a);});return this;},
    delete:function(r){ops.push(function(){return apagar(r);});return this;},
    commit:function(){var l=ops.slice();return emFila(function(){return l.reduce(function(p,f){return p.then(f);},Promise.resolve());});}};}
  function transacaoFalsa(fn){
    return emFila(function(){var ops=[];
      return Promise.resolve(fn({
        get:function(r){return lerDoc(r).then(function(d){return fotoFalsa(r,d);});},
        set:function(r,d,o){ops.push(function(){return gravarSet(r,d,o);});return this;},
        update:function(r){var a=[].slice.call(arguments,1);ops.push(function(){return gravarUpdate(r,a);});return this;},
        delete:function(r){ops.push(function(){return apagar(r);});return this;}
      })).then(function(res){return ops.reduce(function(p,f){return p.then(f);},Promise.resolve()).then(function(){return res;});});});
  }
  function blindarInstancia(){
    var fs;try{fs=firebase.firestore();}catch(e){return;}
    var P=Object.getPrototypeOf(fs);
    if(P.__hmlBlindado)return;P.__hmlBlindado=true;
    P.batch=loteFalso;P.runTransaction=transacaoFalsa;
    P.enablePersistence=function(){return Promise.resolve();}; // sem cache em disco: nada de fila de escrita
    // se alguém ainda conseguir um lote de verdade, o commit não sai
    if(F.WriteBatch&&F.WriteBatch.prototype)F.WriteBatch.prototype.commit=function(){return Promise.reject(new Error('Homologação: gravação bloqueada.'));};

    // ══ camada 2: Storage, Functions e conta ════════════════════════════════
    var bloqueio=function(oque){var e=new Error('Homologação com dados reais: '+oque+' fica bloqueado, porque mudaria os dados da loja.');e.code='homologacao/bloqueado';return e;};
    try{
      var arquivos={},R=Object.getPrototypeOf(firebase.storage().ref('hml')),gd=R.getDownloadURL;
      R.put=function(b){try{arquivos[this.fullPath]=URL.createObjectURL(b);}catch(e){arquivos[this.fullPath]='';}var ref=this,t=Promise.resolve({ref:ref,state:'success'});t.on=function(){};t.snapshot={ref:ref};return t;};
      R.putString=function(s){arquivos[this.fullPath]=String(s);var ref=this;return Promise.resolve({ref:ref});};
      R.delete=function(){delete arquivos[this.fullPath];return Promise.resolve();};
      R.getDownloadURL=function(){return (this.fullPath in arquivos)?Promise.resolve(arquivos[this.fullPath]):gd.apply(this,arguments);};
    }catch(e){console.warn('[escudo] Storage não blindado pela camada 2 (a guarda de rede continua valendo):',e&&e.message);}
    try{
      var Fn=Object.getPrototypeOf(firebase.functions());
      Fn.httpsCallable=function(nome){return function(){
        if(nome==='registrarAcesso')return Promise.resolve({data:{}});
        return Promise.reject(bloqueio('"'+nome+'"'));};};
    }catch(e){console.warn('[escudo] Functions não blindadas pela camada 2 (a guarda de rede continua valendo):',e&&e.message);}
    try{
      var A=Object.getPrototypeOf(firebase.auth());
      A.createUserWithEmailAndPassword=function(){return Promise.reject(bloqueio('criar usuário'));};
      A.sendPasswordResetEmail=function(){return Promise.reject(bloqueio('enviar e-mail de troca de senha'));};
      firebase.auth().onAuthStateChanged(function(u){if(!u)return;var U=Object.getPrototypeOf(u);if(U.__hmlBlindado)return;U.__hmlBlindado=true;
        ['updatePassword','updateProfile','updateEmail','delete'].forEach(function(m){if(typeof U[m]==='function')U[m]=function(){return Promise.reject(bloqueio('alterar a conta'));};});});
    }catch(e){console.warn('[escudo] Auth não blindado pela camada 2 (a guarda de rede continua valendo):',e&&e.message);}
  }
  var init=firebase.initializeApp;
  firebase.initializeApp=function(){var app=init.apply(firebase,arguments);
    try{blindarInstancia();}catch(e){console.error('[escudo] falha ao blindar',e);}
    // qualquer outro app (ex.: o "secondary" usado para criar usuário) também não cria conta
    try{var a=app.auth&&app.auth();if(a){var bl=function(){var e=new Error('Homologação com dados reais: criar usuário fica bloqueado.');e.code='homologacao/bloqueado';return Promise.reject(e);};a.createUserWithEmailAndPassword=bl;}}catch(e){}
    return app;};
  HML.camada=camada;
})();
