// Dados de exemplo do módulo "gestao" na homologação (abas Semana e Pedido).
// Tudo inventado: fornecedores, telefones, pessoas e quantidades. Datas relativas a hoje.
//   diario            14 dias de desperdícios, erros de prato e produções (formato do app)
//   demanda/resumo    consumo por dia da semana dos insumos comprados (mescla com o que já houver)
//   padroes_nf        4 fornecedores fictícios, com unidade de compra e peso por unidade
//   gestao/ultimo_custo  último custo dos mesmos insumos (mescla)
//   gestao/estoque_saipos  estoque e custo médio SÓ dos insumos destes fornecedores, com números
//                     plausíveis (os do seed-base saem do código do item e davam pedidos absurdos)
//   cfg_diario.pedido dias de entrega, WhatsApp e mínimos (mescla; as METAS ficam de fora de
//                     propósito, para o painel nascer mostrando "padrão")
HML.semear(function(H){
  var cat={};(typeof CATALOGO!=='undefined'?CATALOGO:[]).forEach(function(p){cat[String(p.cod)]=p;});
  var est=(H.get('gestao/estoque_saipos')||{}).itens||{};
  function item(cod){var p=cat[cod]||{nome:'Item '+cod,unidade:'KG',grupo:''};return {cod:String(cod),nome:p.nome,unidade:p.unidade,grupo:p.grupo};}
  function custo(cod){return (est[cod]&&est[cod].custoMedio)||20;}
  function r2(x){return Math.round(x*100)/100;}

  // dias de serviço (ter–sáb) das duas últimas semanas: [esta semana], [semana passada]
  var esta=[],passada=[];
  for(var d=0;d>=-13;d--){var w=new Date(H.ms(d,12)).getDay();if(w>=2&&w<=6)(d>=-6?esta:passada).push(d);}
  if(!esta.length)esta=[0];if(!passada.length)passada=[-7];
  var seq=0;
  function reg(delta,hora,min,quem,dados){
    var o={ts:H.ms(delta,hora,min),dataDia:H.hoje(delta),uid:'hml-cozinha',userNome:quem,setor:null,status:delta<=-2?'lancado':'pendente'};
    for(var k in dados)o[k]=dados[k];
    if(o.status==='lancado'){o.statusPor='Gestor Teste';o.statusEm=H.ms(delta+1,10,15);}
    H.set('diario/hml-g-'+String(++seq).padStart(3,'0'),o);
  }
  var PESSOAS=['Bianca Teste','Rafael Teste','Cozinha Teste'];

  // ── fornecedores, padrões das notas, demanda e mínimos ─────────────────────
  // item: [insumo, descrição na nota, unidade de compra, peso por unidade (null = compra na unidade do estoque),
  //        estoque, gasto por dia de serviço (null = sem histórico de venda), mínimo (null = sem), custo]
  var FORN=[
    {raiz:'11222333',nome:'HORTA DO VALE HORTIFRUTI LTDA',dias:[2,5],tel:'51999990101',ultima:-2,itens:[
      ['5362176','MANJERICAO MACO','maço',0.15,0.6,0.5,0.5,38],['5265316','MINI RUCULA BDJ','Bandeja',null,6,3,null,6.5],['5275000','TOMATE CEREJA CX 2KG','caixa',2,3.2,1.8,2,14],
      ['5265284','LIMAO SICILIANO KG','kg',null,9,0.8,1,9],['5265177','COGUMELO PARIS BDJ 200G','bandeja',0.2,1.4,0.9,null,32],['5274991','ALFACE CRESPA PE','pé',0.25,1.5,0.7,1,8],
      ['5362159','CEBOLA SC 20KG','saco',20,26,2.2,null,4.5],['5362156','ALHO DESCASCADO KG','kg',null,0.8,null,2,28]]},
    {raiz:'22333444',nome:'LATICINIOS SERRA ALTA LTDA',dias:[3],tel:'51999990202',ultima:-5,itens:[
      ['5265381','MOZZARELLA BUFALA KG','kg',null,6,2.4,3,62],['5265382','PARMESAO PECA 4KG','peça',4,5,0.9,null,95],['5265130','BURRATA 150G UN','un',null,18,7,8,11],
      ['5265310','MASCARPONE POTE 500G','pote',0.5,2.5,0.4,1,48],['5265300','MANTEIGA S/SAL TABLETE 200G','tablete',0.2,6,0.5,null,42],['5265383','RICOTA FRESCA KG','kg',null,1.2,null,null,24]]},
    {raiz:'33444555',nome:'MOINHO BELA MASSA ALIMENTOS EIRELI',dias:[1],tel:'',ultima:-9,itens:[
      ['5265232','FARINHA 00 PIZZA SC 25KG','saco',25,60,14,25,6.2],['5265458','TOMATE PELATI LT 2,5KG','lata',2.5,12,3.5,7.5,11],['5265096','AZEITE EXTRA VIRGEM GL 5L','galão',5,18,0.9,null,36],
      ['5265235','SEMOLA GRANO DURO 1KG','pacote',1,3,0.8,2,9]]},
    {raiz:'44555666',nome:'CASA DE CARNES PEDRA BRANCA LTDA',dias:[],tel:'',ultima:-4,itens:[
      ['5265153','CARNE MOIDA 1A KG','kg',null,4,2.2,3,34],['5265322','MUSCULO BOVINO KG','kg',null,6.5,1.5,null,31],['5265201','COSTELA SUINA S/PELE KG','kg',null,1.5,null,3,27],['5265255','GUANCIALE PECA','peça',1.2,5,0.4,null,88]]}
  ];
  // estoque e custo destes insumos: números plausíveis no lugar dos derivados do código (seed-base)
  FORN.forEach(function(f){f.itens.forEach(function(x){if(cat[x[0]])est[x[0]]={estoque:x[4],custoMedio:x[7],controla:true};});});
  (function(){var e=H.get('gestao/estoque_saipos')||{};e.itens=est;e.atualizadoEm=e.atualizadoEm||Date.now();H.set('gestao/estoque_saipos',e);})();

  // ── desperdícios: [posição no período, insumo, valor aproximado em R$, motivo, obs] ──
  function desp(lista,dias){
    lista.forEach(function(x,i){
      var cod=x[1],q=Math.max(0.05,r2(x[2]/custo(cod)));
      reg(dias[x[0]%dias.length],16+(i%6),7*(i%8),PESSOAS[i%3],{tipo:'desperdicio',item:item(cod),qtd:q,motivo:x[3],obs:x[4]||null,fotoURL:null});
    });
  }
  desp([[0,'5265381',62,'Vencido','passou da validade na geladeira 2'],[1,'5362176',38,'Estragado','murchou'],[1,'5275000',44,'Vencido'],
        [2,'5265310',58,'Vencido','pote aberto há 6 dias'],[3,'5265232',21,'Queda / quebra','saco rasgou'],[3,'5265177',33,'Estragado'],
        [4,'5463597',47,'Erro de preparo','pesto salgou demais'],[4,'5265130',29,'Vencido'],[2,'5265316',14,'Estragado']],esta);
  desp([[0,'5265381',41,'Vencido'],[1,'5362176',24,'Estragado'],[2,'5265153',52,'Erro de preparo','passou do ponto'],
        [3,'5265177',19,'Estragado'],[4,'5265300',36,'Queda / quebra'],[2,'5275000',27,'Vencido'],[4,'5265383',22,'Outro','sobra de evento']],passada);

  // ── erros de prato: [posição, prato, qtd, motivo, destino] ──
  function erros(lista,dias){
    lista.forEach(function(x,i){
      reg(dias[x[0]%dias.length],20+(i%3),11*(i%5),PESSOAS[(i+1)%3],{tipo:'erro',item:{cod:'hml-'+x[1].toLowerCase().replace(/[^a-z]+/g,'-'),nome:x[1],unidade:'UN',grupo:'Cardápio'},
        qtd:x[2],motivo:x[3],motivoTipo:x[3],destino:x[4]});
    });
  }
  erros([[0,'Pizza Margherita',1,'Comanda errada','Consumo equipe'],[1,'Pizza Diavola',1,'Preparo errado','Descartado'],[2,'Lasanha bolonhesa',1,'Devolvido pelo cliente','Descartado'],
         [3,'Pizza Margherita',2,'Preparo errado','Consumo equipe'],[4,'Tiramisù',1,'Comanda errada','Consumo equipe']],esta);
  erros([[0,'Pizza Diavola',2,'Preparo errado','Descartado'],[1,'Pizza Margherita',1,'Comanda errada','Consumo equipe'],[2,'Arancini de ossobuco',2,'Preparo errado','Descartado'],
         [3,'Pizza quatro queijos',1,'Devolvido pelo cliente','Descartado'],[3,'Lasanha bolonhesa',1,'Preparo errado','Consumo equipe'],[4,'Pizza Diavola',2,'Comanda errada','Consumo equipe']],passada);

  // ── produções com ficha: [posição, receita, nº de receitas, rendimento da ficha, real ÷ esperado] ──
  function prod(lista,dias){
    lista.forEach(function(x,i){
      var esperado=x[2]*x[3],real=r2(esperado*x[4]);
      reg(dias[x[0]%dias.length],11+(i%4),9*(i%6),PESSOAS[(i+2)%3],{tipo:'producao',item:item(x[1]),receitas:x[2],rendimentoFicha:x[3],
        esperado:esperado,real:real,desvio:+(real-esperado).toFixed(4),qtd:esperado});
    });
  }
  prod([[0,'5463597',2,1.2,0.86],[0,'5463595',3,12,1],[1,'5463608',2,4,0.9],[1,'5463599',1,8,0.98],[2,'5463202',2,2,0.88],
        [2,'5463595',3,12,1.01],[3,'5463205',2,3,0.91],[3,'5463631',1,1.5,1],[4,'5463597',1,1.2,0.85],[4,'5463599',1,8,1]],esta);
  prod([[0,'5463597',2,1.2,0.97],[0,'5463595',3,12,1],[1,'5463608',2,4,0.89],[2,'5463599',1,8,1.02],[3,'5463205',2,3,0.98],[4,'5463595',3,12,0.99]],passada);

  var dem=H.get('demanda/resumo')||{};dem.itens=dem.itens||{};
  var uc=H.get('gestao/ultimo_custo')||{};uc.itens=uc.itens||{};
  var cfg=H.get('contagem_ativa/cfg_diario')||{};
  var ped={forn:{},min:{}};
  var PESO={2:0.7,3:0.8,4:1,5:1.25,6:1.4}; // ter → sáb
  FORN.forEach(function(f){
    ped.forn[f.raiz]={dias:f.dias,tel:f.tel};
    f.itens.forEach(function(x,i){
      var cod=x[0],p=cat[cod];if(!p)return;
      var usa=x[5]||0;
      if(usa){
        var dow={};for(var w=0;w<7;w++)dow[w]=PESO[w]?{t:[r2(usa*PESO[w]/1.03),r2(usa*PESO[w]*0.2)]}:{t:[0,0]};
        dem.itens[cod]={dow:dow};
      }
      if(x[6]!=null)ped.min[cod]=x[6];
      var porUn=x[3]||null,un=String(p.unidade||'');
      var fat={};fat[String(porUn||1)]=4+(i%5);
      H.set('padroes_nf/'+f.raiz+'_'+cod,{raiz:f.raiz,fornecedor:f.nome,cod:cod,nome:p.nome,un:un,desc:x[1],unCompra:x[2],gramatura:porUn,divergente:false,
        historico:{compras:4+(i%5),fatores:fat,moda:porUn||1,modaN:4+(i%5),ultima:H.hoje(f.ultima-i)},
        sugestao:{porUn:porUn||1,origem:'notas'},status:'confirmado',porUn:porUn||1,origem:'notas',manual:false});
      uc.itens[cod]={custo:r2(custo(cod)*1.04),un:un,ultimaCompra:{nf:'90'+(100+i),data:H.hoje(f.ultima-i),fornecedor:f.nome,custo:r2(custo(cod)*1.04)}};
    });
  });
  // o manjericão já foi comprado de outro fornecedor, há mais tempo: vale o mais recente (Horta do Vale)
  H.set('padroes_nf/33444555_5362176',{raiz:'33444555',fornecedor:'MOINHO BELA MASSA ALIMENTOS EIRELI',cod:'5362176',nome:(cat['5362176']||{}).nome||'MANJERICÃO',un:'KG',desc:'MANJERICAO BDJ 100G',
    unCompra:'bandeja',gramatura:0.1,divergente:false,historico:{compras:1,fatores:{'0.1':1},moda:0.1,modaN:1,ultima:H.hoje(-40)},sugestao:{porUn:0.1,origem:'notas'},status:'a_conferir',porUn:0.1,origem:'notas',manual:false});
  if(!dem.pizzas){dem.pizzas={};for(var w2=2;w2<=6;w2++){var t=Math.round(60*PESO[w2]);dem.pizzas[w2]={salao:[Math.round(t*0.6),6],delivery:[Math.round(t*0.4),5],total:[t,9]};}}
  dem.janela=dem.janela||8;dem.ultimoDia=dem.ultimoDia||H.hoje(-1);dem.atualizadoEm=dem.atualizadoEm||H.ms(0,5,10);dem.periodo=dem.periodo||{diasAbertos:40};
  H.set('demanda/resumo',dem);
  uc.atualizadoEm=uc.atualizadoEm||H.ms(0,5,5);
  H.set('gestao/ultimo_custo',uc);
  cfg.pedido=ped;
  H.set('contagem_ativa/cfg_diario',cfg);

  // dois pedidos antigos, para a lista "Últimos pedidos" nascer com conteúdo.
  // Pedido não tem `dataDia` (campo `dia`): fica fora das listas do Diário e da fila do Saipos.
  function pedidoAntigo(id,delta,f,linhas,total,canal){
    var texto='*Pedido GESTO* · '+H.hoje(delta).split('-').reverse().slice(0,2).join('/')+'\n'+f+'\n\n'+linhas.map(function(l){return '• '+l[0]+' '+l[1]+' · '+l[2];}).join('\n')+'\n\nObrigado!\nGestor Teste';
    H.set('diario/'+id,{tipo:'pedido',status:'na',ts:H.ms(delta,9,40),dia:H.hoje(delta),uid:'hml-gestor',userNome:'Gestor Teste',fornecedor:{raiz:id.split('-')[3],nome:f},canal:canal,total:total,texto:texto,
      itens:linhas.map(function(l){return {cod:l[3],nome:l[2],qtd:l[0],un:l[1],qtdBase:l[0],unBase:l[1],custo:null};})});
  }
  pedidoAntigo('hml-g-ped-11222333',-3,'Horta do Vale Hortifruti',[[6,'maços','Manjericão','5362176'],[2,'caixas','Tomate cereja','5275000'],[8,'pés','Alface','5274991']],286,'whatsapp');
  pedidoAntigo('hml-g-ped-33444555',-8,'Moinho Bela Massa Alimentos',[[3,'sacos','Farinha 00 pizza 25kg','5265232'],[6,'latas','Tomate pelati ciao 2,5kg','5265458']],1240,'copiar');
});
