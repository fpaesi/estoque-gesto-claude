// Faixa do modo "dados reais": lembra que nada é gravado, conta o que ficou só
// neste aparelho e avisa (em vermelho) se a guarda de rede precisou barrar algo.
(function(){
  if(!window.HML||!HML.real)return;
  var css=document.createElement('style');
  css.textContent='#hml-faixa{position:fixed;top:0;left:0;right:0;height:30px;z-index:99999;background:#1C1B18;color:#fff;display:flex;align-items:center;gap:8px;padding:0 10px;font:500 12.5px -apple-system,BlinkMacSystemFont,sans-serif}'
    +'#hml-faixa b{letter-spacing:.08em;font-weight:600;color:#E9E3A8}#hml-faixa span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#D6D5CF}'
    +'#hml-faixa button{font:inherit;font-size:12.5px;height:24px;padding:0 8px;background:#fff;color:#1C1B18;border:0;border-radius:0;cursor:pointer}'
    +'#hml-faixa.alerta{background:#A32D2D}#hml-faixa.alerta b{color:#fff}#hml-faixa.alerta span{color:#fff}'
    +'body{padding-top:30px}.topbar{top:30px!important}body.tab-l .side{top:30px!important}'
    +'@media print{#hml-faixa{display:none}body{padding-top:0}}';
  document.head.appendChild(css);
  var f=document.createElement('div');f.id='hml-faixa';
  f.innerHTML='<b>HOMOLOGAÇÃO</b><span id="hml-txt" role="status"></span><button type="button" id="hml-desc">Descartar teste</button>';
  document.body.appendChild(f);
  var txt=document.getElementById('hml-txt');
  function pintar(){
    var n=HML.alteracoes(),b=HML.barrados.length;
    if(b){f.className='alerta';txt.textContent=b+' tentativa'+(b>1?'s':'')+' de gravação barrada'+(b>1?'s':'')+' na rede · nada foi gravado · avise quem cuida do app';}
    else{f.className='';txt.textContent='nada é gravado'+(n?' · '+n+' só neste aparelho':' · dados reais');}
  }
  HML.aoMudar.push(pintar);pintar();
  document.getElementById('hml-desc').addEventListener('click',function(){HML.descartar();});
})();
