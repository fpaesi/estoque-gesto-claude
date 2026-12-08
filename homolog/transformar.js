// Transforma o app candidato (homolog/app/index.html) na versão de homologação.
// Usado pelos carregadores (exemplo.html e real.html, no navegador) e pelo
// empacotador (tools/build-homolog.mjs, no Node). Uma função só, para nunca divergirem.
//
// Dois modos:
//   exemplo — Firebase de mentira + dados de exemplo. Nada lê nem grava no projeto real.
//   real    — Firebase de verdade (login e leituras reais) atrás do escudo.js, que
//             segura toda gravação no aparelho. Nada é gravado no projeto real.
(function(raiz){
  var MODOS={
    exemplo:{chave:'hml-ex:',antes:['fake-firebase.js'],depois:['seed-base.js','seed-inicio.js','seed-contagem.js','seed-gestao.js','seed-producao.js','seed-temperatura.js','faixa.js'],titulo:'GESTO · Homologação'},
    real:{chave:'hml-real:',antes:['escudo.js'],depois:['faixa-real.js'],titulo:'GESTO · Homologação (dados reais)'}
  };
  function tag(src){return '<script src="'+src+'"></scr'+'ipt>';}
  function transformar(html,opt){
    opt=opt||{};
    var modo=MODOS[opt.modo||'exemplo'];
    if(!modo)throw new Error('homologação: modo desconhecido: '+opt.modo);
    var prefixo=opt.prefixo||'';
    var antes=modo.antes.map(function(f){return tag(prefixo+f);}).join('\n')+'\n';
    var re=/<script src="[^"]*firebasejs[^"]*"><\/script>\s*/g;
    var achados=html.match(re);
    if(!achados)throw new Error('homologação: não achei os scripts do Firebase no index.html');
    if(opt.modo==='real'){
      // SDK de verdade fica; o escudo entra logo depois do último script do SDK
      var ultimo=achados[achados.length-1],pos=html.lastIndexOf(ultimo)+ultimo.length;
      html=html.slice(0,pos)+antes+html.slice(pos);
    }else{
      // SDK sai; entra o banco de mentira (uma vez, no lugar do primeiro)
      var n=0;html=html.replace(re,function(){return n++===0?antes:'';});
    }
    // armazenamento isolado da produção: tem que ser o primeiro script da página
    var cab=html.indexOf('<head>');
    if(cab<0)throw new Error('homologação: index.html sem <head>');
    cab+=6;
    html=html.slice(0,cab)+'\n<script>window.HML_PREFIXO='+JSON.stringify(modo.chave)+';</scr'+'ipt>\n'+tag(prefixo+'isolar.js')+html.slice(cab);
    // sem "instalar como app": a homologação não é para ir para a tela inicial
    html=html.replace(/<link rel="manifest"[^>]*>\s*/g,'').replace(/<link rel="apple-touch-icon"[^>]*>\s*/g,'');
    // ícones: no pacote fechado (artifact) o CDN é bloqueado, então usa a cópia local
    if(opt.iconesLocais)html=html.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@tabler\/icons-webfont@[^/]+\/dist\/tabler-icons\.min\.css/,prefixo+'icones/tabler-icons.min.css');
    // dados de exemplo e faixa de homologação, depois do script do app
    var fim=html.lastIndexOf('</body>');
    if(fim<0)throw new Error('homologação: index.html sem </body>');
    html=html.slice(0,fim)+modo.depois.map(function(f){return tag(prefixo+f);}).join('\n')+'\n'+html.slice(fim);
    html=html.replace(/<title>[^<]*<\/title>/,'<title>'+modo.titulo+'</title>');
    return html;
  }
  function arquivos(modo){var m=MODOS[modo||'exemplo'];return ['isolar.js'].concat(m.antes,m.depois);}
  raiz.HML_TRANSFORMAR=transformar;
  if(typeof module!=='undefined')module.exports={transformar:transformar,arquivos:arquivos};
})(typeof window!=='undefined'?window:globalThis);
