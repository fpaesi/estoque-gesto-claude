// Homologação — isolamento do armazenamento do navegador.
//
// A homologação roda no MESMO endereço (origem) do app de produção. Sem isto, um
// rascunho de contagem feito no teste ficaria no localStorage que o app de
// produção lê — e ele o enviaria para a nuvem na próxima abertura. Aqui toda
// chave de localStorage/sessionStorage e todo banco IndexedDB ganham um prefixo
// próprio do modo de teste, então produção e homologação nunca se enxergam.
//
// Tem que ser o PRIMEIRO script da página. O prefixo vem de window.HML_PREFIXO.
(function(){
  'use strict';
  if(window.__hmlIsolado)return;window.__hmlIsolado=true; // o carregador reescreve a página; não prefixar duas vezes
  var P=window.HML_PREFIXO||'hml:';
  var S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem,k=S.key,len=Object.getOwnPropertyDescriptor(S,'length');
  function proprias(st){var out=[],n=len.get.call(st);for(var i=0;i<n;i++){var x=k.call(st,i);if(x&&x.indexOf(P)===0)out.push(x);}return out;}
  S.getItem=function(x){return g.call(this,P+x);};
  S.setItem=function(x,v){return s.call(this,P+x,v);};
  S.removeItem=function(x){return r.call(this,P+x);};
  S.key=function(i){var l=proprias(this);return i<l.length?l[i].slice(P.length):null;};
  S.clear=function(){var st=this;proprias(st).forEach(function(x){r.call(st,x);});};
  try{Object.defineProperty(S,'length',{configurable:true,get:function(){return proprias(this).length;}});}catch(e){}
  if(window.IDBFactory){
    var I=IDBFactory.prototype,o=I.open,d=I.deleteDatabase,dbs=I.databases;
    I.open=function(n,v){return v===undefined?o.call(this,P+n):o.call(this,P+n,v);};
    I.deleteDatabase=function(n){return d.call(this,P+n);};
    if(dbs)I.databases=function(){return dbs.call(this).then(function(l){return l.filter(function(x){return x.name&&x.name.indexOf(P)===0;}).map(function(x){return {name:x.name.slice(P.length),version:x.version};});});};
  }
  // apaga tudo o que ESTE modo de teste guardou (e só isso)
  window.HML_LIMPAR=function(){
    try{localStorage.clear();sessionStorage.clear();}catch(e){}
    try{if(indexedDB.databases)return indexedDB.databases().then(function(l){l.forEach(function(x){indexedDB.deleteDatabase(x.name);});});}catch(e){}
    return Promise.resolve();
  };
})();
