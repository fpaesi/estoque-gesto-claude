// Dados de exemplo do módulo "inicio" na homologação. Use HML.semear(function(H){ H.set(caminho, dados); }).
//
// Etiquetas (lotes com validade) no formato exato que o app grava em `diario`
// (etqRegistrar → salvarRegistroDiario): tipo:'etiqueta', status:'na', origem,
// evento, item{cod,nome,unidade,grupo}, cons (R/C/A), abertura e validade em ms,
// qtd = nº de etiquetas, mais ts/dataDia/uid/userNome/setor. Todas as datas são
// relativas a hoje, para a tela nascer sempre com vencidos, "vence hoje" e futuros.
HML.semear(function(H){
  var cat=(typeof CATALOGO!=='undefined'?CATALOGO:[]);
  function item(cod,grupoReserva){
    var p=null,i;
    for(i=0;i<cat.length;i++)if(String(cat[i].cod)===String(cod)){p=cat[i];break;}
    if(!p&&grupoReserva)for(i=0;i<cat.length;i++)if(cat[i].grupo===grupoReserva){p=cat[i];break;}
    if(!p)p=cat[0];
    return p?{cod:p.cod,nome:p.nome,unidade:p.unidade,grupo:p.grupo}:null;
  }
  var quem={g:{uid:'hml-gestor',userNome:'Gestor Teste'},c:{uid:'hml-cozinha',userNome:'Cozinha Teste'}};
  function etiqueta(id,o){
    var it=item(o.cod,o.grupo);if(!it)return;
    var d={tipo:'etiqueta',status:'na',origem:o.origem,item:it,cons:o.cons,
      abertura:H.ms(o.dia,o.hora,o.min||0),validade:H.ms(o.vence[0],o.vence[1],o.vence[2]||0),qtd:o.qtd,
      ts:H.ms(o.dia,o.hora,(o.min||0)+2),dataDia:H.hoje(o.dia),
      uid:quem[o.por||'c'].uid,userNome:quem[o.por||'c'].userNome,setor:null};
    if(o.evento)d.evento=o.evento;
    H.set('diario/'+id,d);
    return it;
  }
  // ── vencidos ──
  etiqueta('hml-etq-pesto',   {cod:'5463597',grupo:'Processados Cozinha',origem:'producao',cons:'R',dia:-4,hora:15,vence:[-1,15],qtd:2});
  etiqueta('hml-etq-cebola',  {cod:'5463202',grupo:'Processados Cozinha',origem:'producao',cons:'R',dia:-6,hora:11,min:30,vence:[-2,11,30],qtd:3});
  etiqueta('hml-etq-lacteo',  {cod:null,grupo:'Lácteos',origem:'insumo',evento:'abrir',cons:'R',dia:-3,hora:9,vence:[0,0,5],qtd:1});
  // ── vencem hoje (fim do dia, para valer a qualquer hora do teste) ──
  etiqueta('hml-etq-tomate',  {cod:'5463599',grupo:'Processados Cozinha',origem:'producao',cons:'R',dia:-3,hora:23,min:40,vence:[0,23,40],qtd:4});
  etiqueta('hml-etq-ragu',    {cod:'5463608',grupo:'Processados Cozinha',origem:'insumo',evento:'descongelar',cons:'R',dia:-2,hora:23,min:55,vence:[0,23,55],qtd:2});
  // ── próximos dias ──
  etiqueta('hml-etq-massa',   {cod:'5463595',grupo:'Processados Forno',origem:'producao',cons:'R',dia:-1,hora:16,vence:[2,16],qtd:6});
  etiqueta('hml-etq-shimeji', {cod:'5463607',grupo:'Processados Cozinha',origem:'producao',cons:'R',dia:0,hora:8,min:10,vence:[3,8,10],qtd:2,por:'g'});
  etiqueta('hml-etq-almondega',{cod:'5463189',grupo:'Processados Cozinha',origem:'insumo',evento:'congelar',cons:'C',dia:-5,hora:14,vence:[25,14],qtd:8});
  // pesto é "item vigiado": vencido, pede resposta. A cebola venceu e some sozinha.
  var cfgV=H.get('contagem_ativa/cfg_diario')||{};cfgV.etiquetas=cfgV.etiquetas||{};cfgV.etiquetas.itens=cfgV.etiquetas.itens||{};
  cfgV.etiquetas.itens['5463597']=Object.assign({},cfgV.etiquetas.itens['5463597'],{vigiar:true});
  H.set('contagem_ativa/cfg_diario',cfgV);
  // ── lote vencido que já foi encerrado ("Já foi usado"): não pode aparecer na lista ──
  var foc=etiqueta('hml-etq-focaccia',{cod:'5463205',grupo:'Processados Forno',origem:'producao',cons:'A',dia:-3,hora:10,vence:[-1,10],qtd:2});
  if(foc)H.set('diario/hml-bx-focaccia',{tipo:'etq_baixa',status:'na',etqId:'hml-etq-focaccia',motivo:'usado',item:foc,validade:H.ms(-1,10,0),
    ts:H.ms(-1,9,30),dataDia:H.hoje(-1),uid:quem.c.uid,userNome:quem.c.userNome,setor:null});

  // ── uma rotina que já passou do horário (sempre 1 h atrás), para o cartão laranja de "Agora" ──
  var cfg=H.get('contagem_ativa/cfg_rotinas');
  if(cfg&&Array.isArray(cfg.rotinas)){
    var a=new Date(),m=a.getHours()*60+a.getMinutes()-60;if(m<1)m=1;
    var hh=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
    cfg.rotinas.push({id:'r-temperatura',nome:'Anotar a temperatura das geladeiras',cat:'Rotinas diárias',desc:null,setor:'Todos',hora:hh,freq:'semanal',dias:[0,1,2,3,4,5,6],meses:null,mDia:null,mSemana:null,mDow:null,
      itens:[{id:'i0',texto:'Geladeira da cozinha'},{id:'i1',texto:'Geladeira do bar'},{id:'i2',texto:'Câmara fria'}],vinculo:null,critico:true,exigeFoto:false,ativo:true,ordem:9});
    H.set('contagem_ativa/cfg_rotinas',cfg);
  }
});
