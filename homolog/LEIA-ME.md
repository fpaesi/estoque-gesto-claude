# Homologação do Gesto Operação

Ambiente de teste da versão candidata do app. A versão candidata fica em
`homolog/app/`; o `index.html` da raiz (o app que a equipe usa) **não muda**
enquanto a versão nova está em teste.

## Como abrir

No GitHub Pages, acrescente `homolog/` ao endereço do app. A página oferece dois modos:

| Modo | Login | De onde vêm os dados | O que é gravado na loja |
|---|---|---|---|
| **Dados reais, somente leitura** (`real.html`) | o seu, de verdade | projeto `gesto-estoque` | **nada** |
| **Dados de exemplo** (`exemplo.html`) | não tem (Gestor / Cozinha de teste) | banco de mentira no navegador | **nada** |

## Modo "dados reais": como a gravação é segurada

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

Limites do modo real:

- Outros aparelhos não veem o que você lançou no teste (é o esperado).
- Funções de servidor não rodam: sincronizar base, demanda, backups e definir senha
  mostram erro de "bloqueado na homologação".
- Listas com limite (ex.: "últimos 50") podem ficar com um item a menos quando um
  lançamento de teste entra na frente.
- Fila offline e service worker ficam desligados aqui.

## Modo "dados de exemplo": o que não é simulado

- Regras do Firestore: o banco de mentira aceita qualquer gravação.
- Cloud Functions: devolvem uma resposta vazia.
- Fotos e vídeos: valem só enquanto a página está aberta.

## Isolamento da produção

A homologação roda no mesmo endereço do app de produção. O `isolar.js` põe um
prefixo próprio (`hml-real:` / `hml-ex:`) em todo `localStorage`, `sessionStorage`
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
| `index.html` | página de escolha do modo |
| `real.html`, `exemplo.html` | carregadores: buscam `app/index.html` e aplicam `transformar.js` |
| `transformar.js` | monta a página de cada modo |
| `isolar.js` | separa o armazenamento do navegador do app de produção |
| `escudo.js`, `faixa-real.js` | modo dados reais: somente leitura e faixa de aviso |
| `fake-firebase.js`, `seed-*.js`, `faixa.js` | modo exemplo: banco de mentira, dados e faixa |

Pacote fechado do modo exemplo, para publicar fora do GitHub Pages:
`node tools/build-homolog.mjs <pasta-de-saída> <pasta dist do @tabler/icons-webfont>`
