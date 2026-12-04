# Homologação do Gesto Operação

Ambiente de teste do app. Roda o `index.html` desta mesma versão com um Firebase
de mentira: os dados ficam no navegador de quem abriu e **nada é lido ou gravado
no projeto `gesto-estoque`**.

## Como abrir

- **No GitHub Pages** (depois que esta versão estiver publicada): acrescente
  `homolog/` ao endereço do app.
- **Pacote fechado**, para publicar em outro lugar:
  `node tools/build-homolog.mjs <pasta-de-saída> <pasta dist do @tabler/icons-webfont>`

A faixa preta no topo troca entre os usuários de teste **Gestor** e **Cozinha** e
tem o botão **Zerar dados**, que volta tudo aos dados de exemplo.

## O que NÃO é simulado

- Regras do Firestore: o banco de mentira aceita qualquer gravação.
- Cloud Functions (sincronizar base, demanda, notas, backup): devolvem uma resposta vazia.
- Fila offline e service worker: ficam desligados aqui. Só dá para testar com o Firebase real.
- Fotos e vídeos: valem só enquanto a página está aberta.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | carregador: busca `../index.html` e aplica `transformar.js` |
| `transformar.js` | troca o SDK do Firebase pelo banco de mentira e inclui os dados de exemplo |
| `fake-firebase.js` | o banco de mentira (Firestore, Auth, Storage e Functions) |
| `seed-*.js` | dados de exemplo de cada módulo |
| `faixa.js` | faixa "HOMOLOGAÇÃO" com troca de usuário e botão de zerar |
