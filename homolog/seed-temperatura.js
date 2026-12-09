// Dados de exemplo da aba Temperaturas: resumos diários dos últimos 45 dias,
// leituras de ontem (para o gestor de teste consolidar ao abrir a aba) e de hoje.
// Usa HML.sempre porque as datas são relativas a agora: se as leituras envelheceram
// (banco de mentira antigo no navegador), a parte de temperatura é refeita.
HML.sempre(function(H){
  var agora=Date.now(),fresco=false;
  H.store.forEach(function(v,k){if(k.indexOf('temperatura_leituras/')===0&&v&&v.ts&&agora-v.ts.ms<15*60000)fresco=true;});
  if(fresco)return;
  var apagar=[];H.store.forEach(function(v,k){if(k.indexOf('temperatura_leituras/')===0||k.indexOf('temperatura_dias/')===0)apagar.push(k);});
  apagar.forEach(function(k){H.store.delete(k);});

  var FUSO=-3*3600000,DIA=86400000;
  var EQ=[
    {nome:'EST11',setor:'Estoque',tipo:'congelado',max:-18,base:-20.2,amp:0.9},
    {nome:'EST12',setor:'Estoque',tipo:'refrigerado',max:5,base:3.1,amp:0.8},
    {nome:'EST13',setor:'Estoque',tipo:'congelado',max:-18,base:-20.0,amp:0.9},
    {nome:'EST14',setor:'Estoque',tipo:'refrigerado',max:5,base:3.4,amp:0.7},
    {nome:'Estoque (ambiente)',setor:'Estoque',tipo:'ambiente',max:25,base:22.0,amp:1.3}
  ];
  function diaDe(ms){return new Date(ms+FUSO).toISOString().slice(0,10);}
  function iniDe(dia){return Date.parse(dia+'T00:00:00Z')-FUSO;}
  function ruido(n){var x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x)-.5;}
  // desvios de exemplo: [equipamento, dias atrás, hora de início, minutos, quanto sobe]
  var DESVIOS=[['EST13',6,16.08,72,4.6],['EST12',3,9.53,22,3.4],['EST13',12,11.2,18,3.2],['EST14',20,14.5,25,2.6],['EST12',27,10.0,14,3.0],['EST13',33,15.3,95,5.0],['EST12',1,9.6,20,3.3],['EST14',1,13.2,8,2.4],['EST11',8,12.0,7,2.5]];
  var SEM=[['Estoque (ambiente)',10],['Estoque (ambiente)',11]]; // sensor desligado
  function temp(e,ms,atras){
    var v=e.base+e.amp*Math.sin(ms/2400000+e.base)+ruido(ms/60000+e.base)*e.amp*.5;
    DESVIOS.forEach(function(d){
      if(d[0]!==e.nome||d[1]!==atras)return;
      var a=iniDe(diaDe(ms))+d[2]*3600000,b=a+d[3]*60000;
      if(ms>=a&&ms<b)v=e.max+0.3+d[4]*Math.sin(Math.PI*(ms-a)/(b-a));
    });
    return Math.round(v*10)/10;
  }
  // só conta o período que passa de 10 minutos seguidos, como no app
  function fecha(o,run){if(run.fim-run.ini>600000){o.fora.push(run);o.fora_n++;o.fora_min+=Math.round((run.fim-run.ini)/60000);}}
  var hoje=diaDe(agora),iniHoje=iniDe(hoje);

  // 2 a 45 dias atrás: resumo pronto
  for(var atras=2;atras<=45;atras++){
    var ini=iniHoje-atras*DIA,dia=diaDe(ini+DIA/2);
    EQ.forEach(function(e){
      var off=SEM.some(function(s){return s[0]===e.nome&&s[1]===atras;});
      var o={v:2,dia:dia,equipamento:e.nome,setor:e.setor,tipo:e.tipo,faixa_min:null,faixa_max:e.max,n:0,min:null,max:null,media:null,cob_min:0,fora_min:0,fora_n:0,fora:[],serie:[]};
      if(!off){
        var soma=0,sl=[],run=null;
        for(var k=0;k<48;k++)sl.push([0,0]);
        for(var m=0;m<1440;m++){
          var ms=ini+m*60000,t=temp(e,ms,atras);
          soma+=t;o.n++;if(o.min==null||t<o.min)o.min=t;if(o.max==null||t>o.max)o.max=t;
          sl[Math.floor(m/30)][0]+=t;sl[Math.floor(m/30)][1]++;
          if(t>e.max){if(!run)run={ini:ms,fim:ms+60000,pico:t};else{run.fim=ms+60000;if(t>run.pico)run.pico=t;}}
          else if(run){fecha(o,run);run=null;}
        }
        if(run)fecha(o,run);
        o.media=Math.round(soma/o.n*100)/100;o.cob_min=1440;
        o.serie=sl.map(function(s){return Math.round(s[0]/s[1]*10)/10;});
      }
      o.fechadoEm=ini+DIA+8*3600000;o.fechadoPor='Gestor Teste';
      H.set('temperatura_dias/'+dia+'_'+e.nome.replace(/[^A-Za-z0-9]+/g,'-'),o);
    });
  }
  // ontem e hoje: leituras de 5 em 5 minutos (ontem fica para consolidar); últimos 15 min, uma por minuto
  var n=0;
  function leitura(e,ms,atras,forcar){
    H.set('temperatura_leituras/s'+(n++),{equipamento:e.nome,setor:e.setor,tipo:e.tipo,faixa_min:null,faixa_max:e.max,
      temp:forcar!=null?forcar:temp(e,ms,atras),umid:e.tipo==='ambiente'?58:null,ts:new H.Timestamp(ms)});
  }
  EQ.forEach(function(e){
    for(var ms=iniHoje-DIA;ms<agora-15*60000;ms+=5*60000)leitura(e,ms,ms<iniHoje?1:0);
    for(var q=15;q>=0;q--){
      // EST13 termina fora da faixa, para a situação "agora" ter um caso vermelho
      leitura(e,agora-q*60000,0,e.nome==='EST13'?Math.round((-18.4+(15-q)*0.09)*10)/10:null);
    }
  });
});
