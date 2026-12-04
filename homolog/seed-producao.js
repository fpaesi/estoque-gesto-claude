// Dados de exemplo do módulo "producao" na homologação. Use HML.semear(function(H){ H.set(caminho, dados); }).
//
// Três receitas PUBLICADAS, no formato exato que o criador grava ao publicar
// (rcPublicar no index.html): receitas/{cod} com {cod,nome,versao,rascunho,publicada}
// e a cópia imutável em receitas/{cod}/versoes/{n}. Com isso o card de Produção
// mostra "Ver receita" e abre o modo cozinha.
//   • ALMÔNDEGA POLPETINI  — com ficha/rendimento (27 peças), foto num passo, 3 cronômetros
//   • MOLHO PESTO          — com ficha/rendimento (1,2 kg), sem mídia
//   • XAROPE SIMPLES       — SEM ficha (testa o modo antigo: digitar o quanto rendeu)
(function(){
  var ALM='5463189',PESTO='5463597',XAR='5463630';
  // insumos do CATALOGO embutido
  var CARNE='5265153',PANKO='5265234',OVO='5265332',PARM='5265382',ALHO='5362156',SAL='5265415',PIM='5265357',
      MANJ='5362176',CAJU='5265160',GRANA='5265380',AZEITE='5265096',ACUCAR='5265054';
  var REND={};REND[ALM]={yield:27};REND[PESTO]={yield:1.2};

  // foto de exemplo pequena (SVG em data URI) — só para ver o encaixe da mídia
  var FOTO='data:image/svg+xml;utf8,'+encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><rect width="640" height="400" fill="#3F3800"/>'+
    '<circle cx="200" cy="210" r="70" fill="#8A5A3C"/><circle cx="330" cy="190" r="70" fill="#7C4F33"/><circle cx="455" cy="215" r="70" fill="#8A5A3C"/>'+
    '<text x="320" y="360" font-family="sans-serif" font-size="26" fill="#EEECDC" text-anchor="middle">foto de exemplo · bolinhas de 150 g</text></svg>');

  function ing(cod,qtdBase,un){return {cod:cod,qtdBase:qtdBase,un:un};}
  function passo(id,texto,ings,timerMin,atencao,midia){return {id:id,texto:texto,ingredientes:ings||[],timerMin:timerMin||null,atencao:atencao||'',midia:midia||null};}

  var RECEITAS={};
  RECEITAS[ALM]={versao:2,utensilios:['Bowl grande','Balança','Luvas','Assadeira com papel manteiga','Boleador 150 g'],
    ficha:{yield:27,ingredientes:[{cod:CARNE,qtt:3.6},{cod:PANKO,qtt:0.3},{cod:OVO,qtt:0.24},{cod:PARM,qtt:0.2},{cod:ALHO,qtt:0.04},{cod:SAL,qtt:0.045},{cod:PIM,qtt:0.005}]},
    passos:[
      passo('p-alm1','Pese a @{'+CARNE+'} e coloque no bowl grande. Ela precisa estar bem gelada.',[ing(CARNE,3.6,'KG')],null,'Mãos lavadas e luvas novas antes de tocar na carne'),
      passo('p-alm2','Junte o @{'+PANKO+'}, os ovos (@{'+OVO+'}), o @{'+PARM+'} ralado e o @{'+ALHO+'} picado bem fino.',[ing(PANKO,0.3,'KG'),ing(OVO,0.24,'un'),ing(PARM,0.2,'KG'),ing(ALHO,0.04,'dentes')]),
      passo('p-alm3','Tempere com @{'+SAL+'} e @{'+PIM+'}. Misture com as mãos só até ficar uniforme — não amasse demais.',[ing(SAL,0.045,'KG'),ing(PIM,0.005,'KG')],null,'Misturar demais deixa a almôndega dura'),
      passo('p-alm4','Cubra o bowl e deixe a massa descansar na geladeira.',[],20),
      passo('p-alm5','Faça bolinhas de 150 g com o boleador e arrume na assadeira, sem encostar uma na outra.',[],null,'Pese as três primeiras para acertar a mão',
        {tipo:'foto',path:'receitas/'+ALM+'/hml-exemplo.svg',url:FOTO,pendente:false,bytes:600,duracao:null,contentType:'image/svg+xml'}),
      passo('p-alm6','Asse no forno a 220 °C até dourar por fora.',[],12),
      passo('p-alm7','Tire do forno, deixe esfriar na bancada e leve ao congelador. Depois é só contar e etiquetar.',[],30,'Só congele depois de frio')
    ]};
  RECEITAS[PESTO]={versao:1,utensilios:['Processador','Espátula de silicone','Pote com tampa','Balança'],
    ficha:{yield:1.2,ingredientes:[{cod:MANJ,qtt:0.4},{cod:CAJU,qtt:0.15},{cod:GRANA,qtt:0.2},{cod:ALHO,qtt:0.02},{cod:AZEITE,qtt:0.5}]},
    passos:[
      passo('p-pes1','Lave e seque bem as folhas de @{'+MANJ+'}. Use só as folhas, sem talo.',[ing(MANJ,0.4,'KG')],null,'Folha molhada escurece o molho'),
      passo('p-pes2','Toste a @{'+CAJU+'} em frigideira seca, mexendo sempre.',[ing(CAJU,0.15,'KG')],4),
      passo('p-pes3','No processador, bata a castanha, o @{'+ALHO+'} e o @{'+GRANA+'} até virar uma farofa grossa.',[ing(ALHO,0.02,'dentes'),ing(GRANA,0.2,'KG')]),
      passo('p-pes4','Junte o manjericão e vá colocando o @{'+AZEITE+'} em fio, pulsando. Pare quando ficar cremoso.',[ing(AZEITE,0.5,'L')],null,'Pulsar, não bater direto: o calor amarga o manjericão'),
      passo('p-pes5','Passe para o pote, cubra com um fio de azeite, tampe e etiquete.',[])
    ]};
  RECEITAS[XAR]={versao:1,utensilios:['Panela média','Fuet','Funil','Garrafa limpa'],ficha:null,
    passos:[
      passo('p-xar1','Coloque o @{'+ACUCAR+'} na panela com 1 litro de água filtrada.',[ing(ACUCAR,1,'KG')]),
      passo('p-xar2','Leve ao fogo baixo, mexendo com o fuet, até o açúcar sumir. Não deixe ferver.',[],5,'Se ferver, o xarope escurece'),
      passo('p-xar3','Deixe esfriar, passe para a garrafa com o funil e etiquete.',[],15)
    ]};

  HML.semear(function(H){
    var nomeDe=function(cod){var p=(typeof CATALOGO!=='undefined'?CATALOGO:[]).filter(function(x){return String(x.cod)===cod;})[0];return p?p.nome:('#'+cod);};
    Object.keys(RECEITAS).forEach(function(cod,k){
      var r=RECEITAS[cod],quando=H.ms(-(3+k),15,10);
      var pub={passos:r.passos,utensilios:r.utensilios,versao:r.versao,publicadaEm:quando,publicadaPor:'hml-gestor',publicadaPorNome:'Gestor Teste',
        fichaSaipos:r.ficha?{yield:r.ficha.yield,ingredientes:r.ficha.ingredientes}:null};
      var ras={passos:r.passos,utensilios:r.utensilios,editadoEm:quando,editadoPor:'hml-gestor',editadoPorNome:'Gestor Teste'};
      H.set('receitas/'+cod,{cod:cod,nome:nomeDe(cod),versao:r.versao,rascunho:ras,publicada:pub});
      H.set('receitas/'+cod+'/versoes/'+r.versao,pub);
      if(r.ficha)H.set('fichas_saipos/'+cod,{cod:cod,yield:r.ficha.yield,ingredientes:r.ficha.ingredientes,atualizadoEm:H.ms(-1,5,0)});
    });
    // "dentes" de alho: peso por unidade cadastrado pelo gestor (Gestão › Receitas › Peso por unidade)
    H.set('pesos_unidade/'+ALHO,{unidades:{dentes:{porUn:0.005,origem:'manual',amostra:10}}});
  });

  // Rendimento da ficha (o que faz o card pedir "quantas receitas" em vez de kg).
  // Em produção vem de contagem_ativa/cfg_catalogo.rendimentos; aqui entra direto na
  // memória e, se outro seed tiver criado o cfg_catalogo, também dentro dele.
  HML.sempre(function(H){
    try{Object.keys(REND).forEach(function(c){RENDIMENTOS[c]=REND[c];});}catch(e){}
    var doc=H.get('contagem_ativa/cfg_catalogo');
    if(doc&&Array.isArray(doc.catalogo)){
      doc.rendimentos=doc.rendimentos||{};
      Object.keys(REND).forEach(function(c){if(!doc.rendimentos[c])doc.rendimentos[c]=REND[c];});
      H.set('contagem_ativa/cfg_catalogo',doc);
    }
  });
})();
