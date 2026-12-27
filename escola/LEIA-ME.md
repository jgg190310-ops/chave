# Escola Chave dentro do painel

O curso do João mora em `painelchave.com.br/escola/`. Ele vale R$ 96,50 e vem de brinde para quem assina o Chave, inclusive nos 15 dias grátis.

## Quem vê o quê (`acesso.js`)

| Situação | O que aparece |
|---|---|
| Liberação válida (assinante ou nos 15 dias grátis) | o curso inteiro: 9 cursos, 54 aulas, 27 ferramentas, provas e certificado |
| Exemplo do painel (`#exemplo`) | amostra: a abertura e a aula 1.1. O resto mostra o aviso do brinde |
| Versão de teste (`/escola/?teste`, o link do menu do `/teste/`) | a mesma amostra, com "Voltar ao teste" |
| Sem conta neste aparelho | a tela do brinde: vale R$ 96,50, a pilha de valor e o botão de ouro "Começar 15 dias grátis" para `chavetemporada.com.br/comecar/`, mais "Já assino: entrar no painel" |
| Conta sem pagar (o painel está no aparelho, sem liberação) | a mesma tela, mas o botão leva para o próprio painel, onde a pessoa libera. Sem "Já assino" |
| Assinatura que parece vencida | "Abra o painel para atualizar a sua assinatura. O curso volta na hora, com o seu progresso." e o botão "Abrir o painel" (o painel troca o código sozinho quando a mensalidade caiu) |

A escola lê o estado do painel no mesmo aparelho (mesmo endereço) e **sempre confere a assinatura do código de liberação** (`codigoVale`, a mesma conta do painel). Um valor gravado à mão no aparelho não abre o curso. As chaves públicas (`LIC_PUBS`) estão copiadas em `acesso.js` e no `painel.js`: **mudou lá, mude aqui.** O teste `escola.mjs` compara as duas listas e falha se forem diferentes.

A trava é do navegador: o site é estático. Os textos (`conteudo.js`, com o gabarito das provas) e as imagens podem ser baixados por quem souber o endereço. Os vídeos não: ficam fora do git, no servidor do painel, e só a amostra sai sem liberação (veja "Vídeos").

## Progresso na conta

- A escola grava o progresso em `painel:escola` (`de: 'escola'`) **junto com a versão do painel em que se baseou** (`base`). O painel junta as duas coisas com o que ele tem (mescla de três vias, a mesma da conta) e manda para a conta. Assim uma escola parada há horas (aba esquecida, página guardada pelo botão de voltar do iPhone) não apaga a aula que veio de outro aparelho depois.
- Antes de gravar, e sempre que a página volta para a frente (`pageshow`, `visibilitychange`, `focus`, `storage`), a escola relê o que o painel deixou e junta antes de deixar a pessoa mexer.
- O que vem da conta o painel devolve em `painel:escola` (`de: 'painel'`), e a escola mostra. Com uma aula aberta, ela só repinta o botão e as tarefas (o vídeo não para).
- **Sem painel aberto neste aparelho** (a pessoa entra direto pela escola, por favorito ou atalho): depois de gravar, a escola pergunta pelo `BroadcastChannel` se há painel aberto. Se ninguém responde, ela abre o painel escondido (`/?sinc-escola`, num iframe invisível), que pega o progresso, sincroniza com a conta e avisa que terminou. Ele não desenha nada. Se depois uma aba velha do painel volta (botão de voltar, aba congelada no celular), ela recarrega (`painel:escola:sinc`).
- Fica só no aparelho: o ponto do vídeo, a velocidade, a legenda, a letra maior (`painel:escola:aparelho`) e as fotos das ferramentas (IndexedDB `escola`, uma chave por painel: `painel:fotos:<pid>`).
- Sair da conta e "Apagar tudo e começar do zero" apagam do aparelho o progresso e o banco `escola` (fotos). O progresso volta da conta quando a pessoa entra de novo; as fotos, não (nunca saíram do aparelho).
- A amostra guarda à parte (`painel:escola:amostra`, fotos em `painel:fotos:amostra`) e nunca vai para a conta.

## Os arquivos e os dados

- O **código é o mesmo do link aberto do João**: `conteudo.js` (aulas e provas), `dados.js` (o que a pessoa preenche, contrato e mensagens), `ferramentas.js`, `busca.js`, `escola.js`, `tocador.js`, `midia.js` e `viva.js`. O que muda de um lugar para o outro fica em `acesso.js`, `index.html` e `estilo.css`. Correção de conta ou de texto vale nos dois.
- **`dados.js` manda nos dados.** `PADRAO` é a forma atual (`v: 4`) e `migra` traz qualquer versão antiga para ela. Os campos começam vazios; "Ver com exemplo" usa uma cópia que não é guardada. Quem já tinha dados não perde nada: o que a pessoa mudou fica, o exemplo que ela nunca tocou vira campo vazio, e o que não dá para saber fica com um pedido para conferir. Antes de migrar, a escola guarda uma cópia do jeito antigo em `painel:escola:antes` (sair da conta apaga).
- O antigo `lucro` (um número, quanto a pessoa quer que sobre no mês) agora é `meta`. `lucro` é a ferramenta "Lucro do mês".
- As perguntas da prova são guardadas pelo número delas na lista `prova` de cada curso: **pergunta nova entra no fim**, sem mudar a ordem das antigas.
- Mudou qualquer `.js` ou `.css`: troque o `?v=` no `index.html` da escola.

## Certificado

O nome vem do perfil do painel (Ajustes, Você). A pessoa pode trocar o nome só no certificado. O botão "Baixar o certificado" gera o PNG no aparelho. Ele só diz "concluiu o curso" para quem fez todas as aulas; quem passou só na prova recebe "aprovado na prova".

## Abrir no painel

As ferramentas que têm tela no painel levam direto para ela: `#ajustes/epocas`, `#ajustes/mensagens`, `#ajustes/taxas`, `#ajustes/imoveis`, `#reservas`, `#assistente`. O painel abre a aba e rola até o bloco.

## Vídeos

H.264, altura 720, `+faststart`, até 8 MB cada (`midia/*.mp4`), com os pôsteres `midia/*.webp` (estes vão no git).

**Os `.mp4` NÃO estão no git** (`.gitignore`): o repositório do painel é público e o curso é do João. Os comprimidos ficam na pasta `midia/` de quem trabalha; os originais, maiores, em `~/chave/escola-chave-joao/midia`, e saem de novo com o comando de compressão lá embaixo.

**Eles moram no servidor do painel, só para quem assina** (a opção escolhida em 24/12/2026). Ficam no **Workers KV** da Cloudflare (namespace `chave-escola-videos`, plano grátis, sem cartão), uma chave por vídeo (`<id>.mp4`), e saem pelo Worker:

- **A amostra** (`abertura` e `1-1`) abre para qualquer um em `SERVIDOR/escola/v/<id>.mp4`, com cache de 1 dia no navegador. É o que o exemplo do painel, o `?teste` e a tela do brinde (a abertura) tocam.
- **As outras aulas**: o tocador pede `POST SERVIDOR/escola/link { id }` com o número do painel e o código de liberação (headers `x-painel` e `x-licenca`, os mesmos da IA). O servidor confere a assinatura do código e a validade e devolve um endereço `/escola/v/<id>.mp4?exp=…&s=…` que vale de 15 a 20 minutos. Sem liberação válida: 403, e o tocador mostra o pôster, a transcrição e "Abra o painel para atualizar a sua assinatura".
- **O endereço venceu com a página aberta** (a pessoa voltou depois de 20 minutos): no play, ao voltar para a aba, ou quando o navegador esbarra no endereço vencido, o tocador pede outro e continua do mesmo ponto. A legenda do iPhone continua no vídeo.
- **Sem conexão com o servidor**: o tocador avisa ("Sem conexão com o servidor do Chave agora…"), a transcrição fica logo abaixo, e um toque no aviso tenta de novo.
- Na escola: `ACESSO.video(id)` (em `acesso.js`) devolve o endereço da amostra ou a função que pede o link; o `src` do `Tocador` aceita os dois. `SERVIDOR_PADRAO` em `acesso.js` é o mesmo do `painel.js` (mudou lá, mude aqui; vale também o endereço que o painel gravou no aparelho).

**Aula nova em vídeo aparece sozinha.** Ao abrir, a escola pergunta ao servidor quais vídeos existem (`GET /escola/lista`, em `acesso.js`, `lista`), espera no máximo 1,2 s e guarda a resposta em `painel:escola:videos`. Aula gravada que ainda não está no servidor aparece como aula para ler. Os sete vídeos de 24/12 têm duas versões de legenda, perguntas e capítulos no `midia.js`: `MIDIA_ANTIGA` (o vídeo antigo) e `MIDIA` (o novo); quem escolhe é o `acesso.js`, pela lista.

Como subir os vídeos (`node sobe-videos.mjs <pasta>`), os limites do plano grátis e o que o servidor confere: `servidor/LEIA-ME.md`, "Vídeos da escola".

Para trocar um vídeo: comprimir com duas passadas (`-vf scale=-2:720 -c:v libx264 -preset slow -profile:v high -pix_fmt yuv420p -c:a aac -b:a 64k -movflags +faststart`) e subir com o `sobe-videos.mjs` (a mesma chave substitui o vídeo antigo). Aula que não existia (10.1, por exemplo): entra também na lista `VIDEOS` do `worker.js` e, se for amostra, em `VIDEOS_AMOSTRA` (`worker.js`) e `AMOSTRA_VIDEO` (`acesso.js`).

No iPhone, a tela cheia é a do aparelho: a legenda vai junto no vídeo como faixa de texto (captions, feita da própria legenda do `midia.js`) e a pergunta do meio sai da tela cheia antes de aparecer.

## Peso

O Início baixa só a foto da tarde (`hero/tarde.webp`, 108 KB). A casa viva (WebGL) baixa as outras três (`dia`, `noite`, `mapa`) só depois que a página carregou, e não liga com economia de dados ou rede 2G/3G. Enquanto a escola descobre quem é, aparece a moldura da página (nada de tela preta).

## Teste

`~/chave/testes/escola.mjs PAINEL SERVIDOR SAIDA [GERADOR_TESTE.json]` (sem pagar vê o aviso, conta sem pagar libera no painel, vencida pede para abrir o painel, passe forjado não abre, `LIC_PUBS` iguais, exemplo e teste veem a amostra, quem paga vê tudo, vídeo toca, pergunta e legenda na tela cheia do iPhone, certificado com o nome, progresso em outro aparelho da mesma conta, escola parada não apaga nada, aparelho que só usa a escola leva o progresso sozinho, fotos por conta e apagadas ao sair, painel claro mesmo com o aparelho no modo escuro).

`~/chave/testes/escola-videos.mjs PAINEL SERVIDOR SAIDA GERADOR_TESTE.json TEXTO_QUALQUER PASTA_DOS_MP4 [--vence]` (os vídeos pelo servidor: link só com liberação válida, vídeo inteiro igual ao arquivo, Range 0-1/meio/sufixo/aberto, HEAD, 416, link vencido ou mexido 403, nome fora da lista e truques de caminho 404, amostra sem liberação; no navegador, celular e computador: quem assina toca a 2.1 e pula para o meio, exemplo e `?teste` tocam a abertura e a 1.1, quem não assina não consegue a 2.1, sem servidor aparece o aviso e o toque tenta de novo, nenhum `.mp4` sai do site. Com `--vence`, contra um servidor com `--var ESCOLA_LINK_S:30`: o link vence de verdade e o tocador continua do mesmo ponto). O servidor local precisa confiar no gerador de teste e ter os vídeos no KV local (veja `servidor/LEIA-ME.md`).
