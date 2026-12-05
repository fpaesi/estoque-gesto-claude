// Dados de exemplo do módulo "contagem" na homologação. Use HML.semear(function(H){ H.set(caminho, dados); }).
//
// O que nasce aqui (tudo com datas relativas a hoje):
//  · um fechamento completo de 7 dias atrás em `historico`, no formato exato do
//    app: um documento por local (salvarHistorico) + o consolidado tipo 'final'
//    (salvarContagemFinal). É dele que sai a "Última contagem" do cartão;
//  · a contagem desta semana em andamento: Kombi finalizada ontem e Forno pela
//    metade, com um valor 10× fora (alerta de anomalia), um item com recontagem
//    pedida, um zerado e dois com quantidade padrão ainda não confirmada;
//  · duas especificações de embalagem no Forno, para ver o modo "contador" (− / +).
HML.semear(function(H){
  if(typeof CATALOGO==='undefined'||typeof getProdsLocal!=='function'||typeof locais==='undefined')return;
  var est=(H.get('gestao/estoque_saipos')||{}).itens||{};
  function hash(s){var n=0;s=String(s);for(var i=0;i<s.length;i++)n=(n*31+s.charCodeAt(i))%9973;return n;}
  function casas(un){return typeof casasDaUnidade==='function'?casasDaUnidade(un):0;}
  function arred(v,un){var f=Math.pow(10,casas(un));return Math.round(v*f)/f;}
  function texto(v,un){return Number(v).toLocaleString('pt-BR',{minimumFractionDigits:casas(un),maximumFractionDigits:casas(un)});}
  function iso(ms){return new Date(ms).toISOString();}

  // especificações de embalagem (modo contador) em dois itens do Forno
  var SPECS={Forno:{
    '5265274':{modo:'contador',embalagem:'Saco',unidContagem:'saco',fator:1},
    '5265326':{modo:'contador',embalagem:'Balde 3kg',unidContagem:'balde',fator:3}
  }};
  var specsDoc=H.get('contagem_ativa/cfg_specs')||{};
  specsDoc.specs=specsDoc.specs||{};
  specsDoc.specs.Forno=Object.assign({},specsDoc.specs.Forno||{},SPECS.Forno);
  H.set('contagem_ativa/cfg_specs',specsDoc);
  // no primeiro acesso o app sobe a configuração do aparelho por cima da nuvem
  // (salvarNuvem), então a mesma coisa vai também para a memória
  try{specs.Forno=Object.assign({},specs.Forno||{},SPECS.Forno);}catch(e){}
  function specDe(lid,cod){return (SPECS[lid]||{})[cod]||null;}

  // em quantos locais cada item mora (o estoque do Saipos é da loja toda)
  var nLocais={};
  locais.forEach(function(l){getProdsLocal(l.id).forEach(function(p){nLocais[p.cod]=(nLocais[p.cod]||0)+1;});});

  // quantidade "contada" de um item num local: parte do estoque do Saipos com um
  // desvio estável (0,70× a 1,25×); cerca de 1 em 12 fica zerado
  function contado(lid,p,semente){
    var h=hash(p.cod+'|'+lid+'|'+semente);
    var e=est[p.cod]?Number(est[p.cod].estoque)||0:(p.unidade==='UN'?6:2);
    var sp=specDe(lid,p.cod);
    if(h%12===0)return sp?{qty:0,qtyDec:'',note:'',base:0}:{qty:0,qtyDec:texto(0,p.unidade),note:'',base:0};
    var v=e/(nLocais[p.cod]||1)*(0.70+(h%56)/100);
    if(sp){var q=Math.max(1,Math.round(v/(sp.fator||1)));return {qty:q,qtyDec:'',note:'',base:q*(sp.fator||1)};}
    v=arred(v,p.unidade);if(!(v>0))v=arred(casas(p.unidade)?0.25:1,p.unidade);
    return {qty:0,qtyDec:texto(v,p.unidade),note:'',base:v};
  }
  function entradaLocal(l,ms,semente){
    var prods=getProdsLocal(l.id),itens={},bases={};
    prods.forEach(function(p){var c=contado(l.id,p,semente);itens[p.cod]={qty:c.qty,qtyDec:c.qtyDec,note:c.note};bases[p.cod]=c.base;});
    return {entry:{id:String(ms),ts:iso(ms),startedAt:iso(ms-25*60000),finishedAt:iso(ms),local:l.id,localNome:l.nome,localIcon:l.icon,
      totalContados:prods.length,totalItens:prods.length,itens:itens},bases:bases};
  }

  // ── fechamento anterior: 7 dias atrás ──────────────────────────────────────
  var totais={},tocados={};
  locais.forEach(function(l,i){
    var ms=H.ms(-7,14,0)+i*11*60000;
    var r=entradaLocal(l,ms,'anterior');
    H.set('historico/'+r.entry.id,r.entry);
    Object.keys(r.bases).forEach(function(cod){totais[cod]=(totais[cod]||0)+r.bases[cod];tocados[cod]=true;});
  });
  var fimMs=H.ms(-7,16,30),fim=new Date(fimMs);
  var vinc=typeof codsVinculados==='function'?codsVinculados():new Set(Object.keys(nLocais));
  var itensFinal=CATALOGO.map(function(p){
    var cod=String(p.cod),tot=+(totais[cod]||0).toFixed(4),t=!!tocados[cod];
    return {cod:cod,nome:p.nome||'',unidade:p.unidade||'',total:tot,t:t,
      f:typeof situacaoItem==='function'?situacaoItem(cod,tot,t,vinc)==='Fora da contagem':!vinc.has(cod)};
  }).sort(function(a,b){return a.nome.localeCompare(b.nome,'pt-BR');});
  H.set('historico/final-'+fimMs,{
    id:'final-'+fimMs,tipo:'final',nome:'Contagem '+fim.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'}),
    ts:iso(fimMs),finishedAt:iso(fimMs),confirmedByName:'Gestor Teste',
    totalItens:itensFinal.length,
    totalContados:itensFinal.filter(function(i){return i.total>0;}).length,
    totalTocados:itensFinal.filter(function(i){return i.t;}).length,
    totalZerados:itensFinal.filter(function(i){return i.t&&!(i.total>0);}).length,
    itensFinal:itensFinal,listaCompras:[],listaDescontinuar:[]
  });

  // ── contagem desta semana ──────────────────────────────────────────────────
  // Kombi: finalizada ontem pela cozinha (rascunho concluído + entrada no histórico)
  var kombi=locais.filter(function(l){return l.id==='Kombi';})[0];
  if(kombi){
    var kms=H.ms(-1,16,40),rk=entradaLocal(kombi,kms,'atual'),ck={};
    Object.keys(rk.entry.itens).forEach(function(cod){var it=rk.entry.itens[cod];ck[cod]={qty:it.qty,qtyDec:it.qtyDec,note:'',touched:true,foto:null};});
    H.set('historico/'+rk.entry.id,rk.entry);
    H.set('contagem_ativa/Kombi',{userId:'hml-cozinha',userName:'Cozinha Teste',userAvatar:'CT',status:'concluido',
      startedAt:new H.Timestamp(kms-25*60000),finishedAt:new H.Timestamp(kms),updatedAt:new H.Timestamp(kms),counts:ck});
  }
  // Forno: em andamento hoje, 24 de 64 itens
  var forno=locais.filter(function(l){return l.id==='Forno';})[0];
  if(forno){
    var prods=getProdsLocal('Forno'),cf={},ant={};
    prods.forEach(function(p){ant[p.cod]=contado('Forno',p,'anterior');});
    prods.slice(0,24).forEach(function(p,i){
      var a=ant[p.cod],c=contado('Forno',p,'atual'),sp=specDe('Forno',p.cod);
      var d={qty:c.qty,qtyDec:c.qtyDec,note:'',touched:true,foto:null};
      if(i%5===1){d.qty=a.qty;d.qtyDec=a.qtyDec;}                       // igual à última
      if(i===3&&!sp&&a.base>0){d.qtyDec=texto(arred(a.base*10,p.unidade),p.unidade);} // vírgula no lugar errado: 10× a última
      if(i===6){d.recontar=true;if(sp){d.qty=2;}}                                        // o gestor pediu recontagem
      if(i===9){d.note='Embalagem aberta';}
      if(i===12){d.reposicao=true;}
      cf[p.cod]=d;
    });
    H.set('contagem_ativa/Forno',{userId:'hml-cozinha',userName:'Cozinha Teste',userAvatar:'CT',status:'rascunho',
      startedAt:new H.Timestamp(H.ms(0,9,10)),finishedAt:null,updatedAt:new H.Timestamp(H.ms(0,9,40)),counts:cf});
    // quantidade padrão salva em dois itens que ainda não foram contados
    var cfg=H.get('contagem_ativa/cfg_config')||{};
    cfg.qtdsPadrao=cfg.qtdsPadrao||{};cfg.qtdsPadrao.Forno=cfg.qtdsPadrao.Forno||{};
    prods.slice(24,26).forEach(function(p){
      var a=ant[p.cod];
      cfg.qtdsPadrao.Forno[p.cod]={qty:a.qty||0,qtyDec:a.base>0?a.qtyDec:texto(arred(casas(p.unidade)?1.5:4,p.unidade),p.unidade)};
    });
    H.set('contagem_ativa/cfg_config',cfg);
    try{qtdsPadrao.Forno=Object.assign({},qtdsPadrao.Forno||{},cfg.qtdsPadrao.Forno);}catch(e){}
  }
});
