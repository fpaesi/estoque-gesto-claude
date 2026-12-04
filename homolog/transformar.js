// Transforma o index.html de produção na versão de homologação.
// Usado pelo carregador (homolog/index.html, no navegador) e pelo empacotador
// (tools/build-homolog.mjs, no Node). Uma função só, para os dois nunca divergirem.
(function(raiz){
  var DEPOIS=['seed-base.js','seed-inicio.js','seed-contagem.js','seed-gestao.js','seed-producao.js','faixa.js'];
  function transformar(html,opt){
    opt=opt||{};
    var prefixo=opt.prefixo||'';
    var n=0;
    // 1. SDK do Firebase sai; entra o banco de mentira (uma vez, no lugar do primeiro)
    html=html.replace(/<script src="[^"]*firebasejs[^"]*"><\/script>\s*/g,function(){
      return n++===0?'<script src="'+prefixo+'fake-firebase.js"></scr'+'ipt>\n':'';
    });
    if(!n)throw new Error('homologação: não achei os scripts do Firebase no index.html');
    // 2. ícones: no pacote fechado (artifact) o CDN é bloqueado, então usa a cópia local
    if(opt.iconesLocais)html=html.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@tabler\/icons-webfont@[^/]+\/dist\/tabler-icons\.min\.css/,prefixo+'icones/tabler-icons.min.css');
    // 3. dados de exemplo e faixa de homologação, depois do script do app
    var fim=html.lastIndexOf('</body>');
    if(fim<0)throw new Error('homologação: index.html sem </body>');
    var tags=DEPOIS.map(function(f){return '<script src="'+prefixo+f+'"></scr'+'ipt>';}).join('\n');
    html=html.slice(0,fim)+tags+'\n'+html.slice(fim);
    html=html.replace(/<title>[^<]*<\/title>/,'<title>GESTO · Homologação</title>');
    return html;
  }
  raiz.HML_TRANSFORMAR=transformar;raiz.HML_ARQUIVOS=['fake-firebase.js','transformar.js'].concat(DEPOIS);
  if(typeof module!=='undefined')module.exports={transformar:transformar,arquivos:raiz.HML_ARQUIVOS};
})(typeof window!=='undefined'?window:globalThis);
