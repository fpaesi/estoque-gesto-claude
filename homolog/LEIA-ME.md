# Homologação do Gesto Operação

Ambiente de teste da versão candidata do app. A versão candidata fica em
`homolog/app/`; o `index.html` da raiz (o app que a equipe usa) **não muda**
enquanto a versão nova está em teste.

## Como abrir

No GitHub Pages, acrescente `homolog/` ao endereço do app. A homologação tem um modo só:
você entra com o seu login de verdade, vê os dados reais do projeto `gesto-estoque` e
**nada é gravado na loja**.

## Como a gravação é segurada

O `escudo.js` entra entre o SDK do Firebase e o app, em três camadas:

1. **Firestore** — `set`, `update`, `delete`, `add`, lotes e transações vão para uma
   "camada de teste" guardada no navegador. As leituras mostram os dados reais com
   essa camada por cima, então a tela se comporta como se tivesse gravado.
2. **Storage, Cloud Functions e conta** — envio de foto fica só na página; funções
   (sincronizar, backup, restaurar, definir senha…) e criação de usuário / troca de
   senha são recusadas com uma mensagem clara.
3. **Guarda de rede** — qualquer pedido de gravação que escape das camadas acima é
   cortado antes de sair do navegador. Se isso acontecer, a faixa fica **vermelha**
   e mostra quantos foram barrados. O normal é zero.

A faixa preta mostra quantas alterações estão só neste aparelho; **Descartar teste**
apaga todas e volta aos dados reais puros.

Limites:

- Outros aparelhos não veem o que você lançou no teste (é o esperado).
- Funções de servidor não rodam: sincronizar base, demanda, backups e definir senha
  mostram erro de "bloqueado na homologação".
- Listas com limite (ex.: "últimos 50") podem ficar com um item a menos quando um
  lançamento de teste entra na frente.
- Fila offline e service worker ficam desligados aqui.

## Isolamento da produção

A homologação roda no mesmo endereço do app de produção. O `isolar.js` põe um
prefixo próprio (`hml-real:`) em todo `localStorage`, `sessionStorage`
e IndexedDB, então rascunhos e login do teste nunca aparecem no app de verdade.

## Promover a versão candidata para produção

Quando o teste for aprovado:

    node tools/promover.mjs

Copia `homolog/app/` (app, service worker, manifesto e ícones) para a raiz.
Depois é conferir com `node tools/check.mjs` e publicar como de costume.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `app/` | a versão candidata (index.html, sw.js, manifesto, ícones) |
| `index.html` | leva direto para `real.html` |
| `real.html` | carregador: busca `app/index.html` e aplica `transformar.js` |
| `transformar.js` | monta a página de homologação |
| `isolar.js` | separa o armazenamento do navegador do app de produção |
| `escudo.js`, `faixa-real.js` | somente leitura e faixa de aviso |
