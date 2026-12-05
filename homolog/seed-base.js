// Dados de exemplo comuns a todos os módulos: os dois usuários de teste, o
// estoque e o custo "do Saipos" (inventados, mas estáveis) e as rotinas do dia.
// Roda DEPOIS do script do app, então enxerga CATALOGO, locais etc.
HML.sempre(function(){
  // sem isto o Início mostraria "Sincronização com o Saipos parada" (a base
  // embutida no arquivo é antiga e a função das 5h não existe aqui)
  try{catalogoUpdatedAt=Date.now();}catch(e){}
});
HML.semear(function(H){
  H.set('perfis/hml-gestor',{nome:'Gestor Teste',role:'admin',login:'gestor'});
  H.set('perfis/hml-cozinha',{nome:'Cozinha Teste',role:'contador_conferente',login:'cozinha',setor:null});

  // estoque e custo médio por insumo: número estável derivado do código
  var itens={};
  (typeof CATALOGO!=='undefined'?CATALOGO:[]).forEach(function(p){
    var n=0,s=String(p.cod);for(var i=0;i<s.length;i++)n=(n*31+s.charCodeAt(i))%9973;
    var un=String(p.unidade||'').toUpperCase();
    var estoque=un==='UN'?5+(n%40):Math.round((0.5+(n%120)/10)*1000)/1000;
    var custo=Math.round((4+(n%900)/10)*100)/100;
    itens[s]={estoque:estoque,custoMedio:custo,controla:true};
  });
  H.set('gestao/estoque_saipos',{itens:itens,atualizadoEm:Date.now()});

  var todos=[0,1,2,3,4,5,6];
  H.set('contagem_ativa/cfg_rotinas',{rotinas:[
    {id:'r-abertura',nome:'Abertura da cozinha',cat:'Rotinas diárias',desc:null,setor:'Todos',hora:'10:00',freq:'semanal',dias:todos,meses:null,mDia:null,mSemana:null,mDow:null,
      itens:[{id:'i0',texto:'Ligar o forno'},{id:'i1',texto:'Conferir a temperatura das geladeiras'},{id:'i2',texto:'Higienizar as bancadas'}],vinculo:null,critico:true,exigeFoto:false,ativo:true,ordem:0},
    {id:'r-congelador',nome:'Conferência do congelador',cat:'Rotinas diárias',desc:null,setor:'Todos',hora:'15:00',freq:'semanal',dias:todos,meses:null,mDia:null,mSemana:null,mDow:null,itens:[],vinculo:null,critico:false,exigeFoto:false,ativo:true,ordem:1},
    {id:'r-producao',nome:'Produção do dia',cat:'Rotinas diárias',desc:null,setor:'Todos',hora:'17:00',freq:'semanal',dias:todos,meses:null,mDia:null,mSemana:null,mDow:null,itens:[],vinculo:null,critico:false,exigeFoto:false,ativo:true,ordem:2},
    {id:'r-coifa',nome:'Limpeza da coifa',cat:'Manutenções preventivas',desc:null,setor:'Todos',hora:'23:00',freq:'semanal',dias:todos,meses:null,mDia:null,mSemana:null,mDow:null,
      itens:[{id:'i0',texto:'Desmontar os filtros'},{id:'i1',texto:'Lavar e secar'}],vinculo:null,critico:false,exigeFoto:true,ativo:true,ordem:3}
  ]});
});
