# Escola Chave dentro do painel

O curso do João (cópia de `~/chave/escola-chave-joao`) mora em `painelchave.com.br/escola/`. Ele vale R$ 96,50 e vem de brinde para quem assina o Chave, inclusive nos 15 dias grátis.

## Quem vê o quê (`acesso.js`)

| Situação | O que aparece |
|---|---|
| Liberação válida (assinante ou nos 15 dias grátis) | o curso inteiro: 6 cursos, 29 aulas, 15 ferramentas, provas e certificado |
| Exemplo do painel (`#exemplo`) | amostra: a abertura e a aula 1.1. O resto mostra o aviso do brinde |
| Versão de teste (`/escola/?teste`, o link do menu do `/teste/`) | a mesma amostra, com "Voltar ao teste" |
| Sem liberação (sem conta, conta sem pagar, assinatura vencida) | a tela do brinde: vale R$ 96,50, a pilha de valor e o botão para `chavetemporada.com.br/comecar/`. Vencida: "Renovar no painel" |

A escola lê o estado do painel no mesmo aparelho (mesmo endereço). A liberação vem do "passe" que o painel grava em `painel:escola:acesso`; se ele não existir, a escola confere a assinatura do código sozinha, com as mesmas chaves públicas do painel (`LIC_PUBS`). **Mudou `LIC_PUBS` no `painel.js`? Mude também em `acesso.js`.**

A trava é do navegador, como o resto do painel: o site é estático e os arquivos (vídeos, textos) podem ser baixados por quem souber o endereço.

## Progresso na conta

- A escola grava o progresso em `painel:escola` (`de: 'escola'`). O painel pega na hora que abre (ou na hora, se estiver aberto em outra aba), põe em `S.escola` e manda para a conta com o resto. A mescla de sempre junta as aulas feitas em cada aparelho.
- O que vem da conta o painel devolve em `painel:escola` (`de: 'painel'`), e a escola mostra.
- Fica só no aparelho: o ponto do vídeo, a velocidade, a legenda e as fotos das ferramentas (`painel:escola:aparelho` e o IndexedDB `escola`).
- Sair da conta apaga o progresso deste aparelho; ele volta da conta quando a pessoa entra de novo.
- A amostra guarda à parte (`painel:escola:amostra`) e nunca vai para a conta.

## Certificado

O nome vem do perfil do painel (Ajustes, Você). A pessoa pode trocar o nome só no certificado. O botão "Baixar o certificado" gera o PNG no aparelho.

## Abrir no painel

As ferramentas que têm tela no painel levam direto para ela: `#ajustes/epocas`, `#ajustes/mensagens`, `#ajustes/taxas`, `#ajustes/imoveis`, `#reservas`, `#assistente`. O painel abre a aba e rola até o bloco.

## Vídeos

H.264, altura 720, `+faststart`, até 8 MB cada (`midia/*.mp4`), com os pôsteres `midia/*.webp`. Para trocar um vídeo: comprimir com duas passadas (`-vf scale=-2:720 -c:v libx264 -preset slow -profile:v high -pix_fmt yuv420p -c:a aac -b:a 64k -movflags +faststart`) e subir o `?v=` em `index.html` se o nome mudar.

## Teste

`~/chave/testes/escola.mjs PAINEL SERVIDOR SAIDA` (sem pagar vê o aviso, exemplo e teste veem a amostra, quem paga vê tudo, vídeo toca, certificado com o nome, progresso em outro aparelho da mesma conta, painel claro mesmo com o aparelho no modo escuro).
