// Faixa fixa no topo: deixa claro que é ambiente de teste, troca o usuário e
// zera os dados de exemplo.
(function(){
  if(!window.HML)return;
  var css=document.createElement('style');
  css.textContent='#hml-faixa{position:fixed;top:0;left:0;right:0;height:30px;z-index:99999;background:#1C1B18;color:#fff;display:flex;align-items:center;gap:8px;padding:0 10px;font:500 12.5px -apple-system,BlinkMacSystemFont,sans-serif}'
    +'#hml-faixa b{letter-spacing:.08em;font-weight:600;color:#E9E3A8}#hml-faixa span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#D6D5CF}'
    +'#hml-faixa select,#hml-faixa button{font:inherit;font-size:12.5px;height:24px;padding:0 6px;background:#fff;color:#1C1B18;border:0;border-radius:0;cursor:pointer}'
    +'body{padding-top:30px}.topbar{top:30px!important}body.tab-l .side{top:30px!important}'
    +'@media print{#hml-faixa{display:none}body{padding-top:0}}';
  document.head.appendChild(css);
  var f=document.createElement('div');f.id='hml-faixa';
  f.innerHTML='<b>HOMOLOGAÇÃO</b><span>dados de teste · nada vai para a loja</span>'
    +'<select id="hml-papel" aria-label="Usuário de teste"><option value="gestor">Gestor</option><option value="cozinha">Cozinha</option></select>'
    +'<button type="button" id="hml-zerar">Zerar dados</button>';
  document.body.appendChild(f);
  var s=document.getElementById('hml-papel');s.value=HML.papel();
  s.addEventListener('change',function(){HML.trocarPapel(s.value);});
  document.getElementById('hml-zerar').addEventListener('click',function(){HML.reiniciar();});
})();
