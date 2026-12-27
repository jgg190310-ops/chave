# Servidor do painel (Cloudflare Worker `painel-servidor`)

Endereço no ar: `https://painel-servidor.jgg190310.workers.dev` (conferência rápida: `curl https://painel-servidor.jgg190310.workers.dev/ping`).

**Esta pasta é a fonte do que está no ar.** Em 17/12/2026 o worker publicado saiu do mesmo `worker.js` e do mesmo
`wrangler.toml` que estão aqui (deploy pelo GitHub Actions a partir do commit `5da6b5a`, cópia byte a byte).
Qualquer mudança no servidor passa a ser feita aqui e publicada daqui.

O painel (`index.html` + `painel.js`) funciona sozinho no aparelho. O servidor acrescenta:

1. **Conta na nuvem**: guarda os dados de cada conta **cifrados** no aparelho do dono; aqui chega só o embrulho.
   O servidor não recebe e-mail nem senha: guarda um número derivado do e-mail e um hash de autenticação.
2. **Calendários**: busca o `.ics` do Airbnb e do Booking (o navegador não consegue) e publica a agenda do painel
   (datas ocupadas, sem nomes nem valores) para as plataformas fecharem as datas umas das outras.
3. **Resumo com IA** (Claude), quando há `ANTHROPIC_API_KEY`.
4. **Pagamento e liberação automática** pelo Mercado Pago, quando há `MP_ACCESS_TOKEN`: abre a página de pagamento,
   confere o pagamento com o token do vendedor e **assina o código que libera o painel**.
5. **Renovação sozinha no cartão**: uma assinatura do Mercado Pago por painel; cada cobrança aprovada soma o período e
   gera um código novo, que o painel aplica ao abrir.

## Como publicar

### Pelo GitHub Actions (recomendado)

1. Neste repositório: **Settings → Secrets and variables → Actions → New repository secret**, com os nomes da tabela
   abaixo (`CLOUDFLARE_API_TOKEN` é obrigatório; os outros dois ligam a IA e o pagamento).
2. **Actions → Servidor do painel (Cloudflare) → Run workflow**. Em um ou dois minutos o worker está no ar, os secrets
   do worker são gravados e o fim da execução mostra o `/ping` e um teste de conta real (criada e apagada).
3. Depois disso, todo push na `main` que mexer em `servidor/**` publica sozinho.

O deploy roda **só por este repositório** (`jgg190310-ops/chave`) desde 19/12/2026; o workflow antigo do repositório
CLAUDE.md foi removido. O secret do token da Cloudflare foi salvo com o nome `CLOUDFARE_API_TOKEN` (sem o L) e o workflow
aceita os dois nomes. Sem o secret, o workflow só avisa e não publica nada. Os secrets do worker (`MP_ACCESS_TOKEN`,
`ANTHROPIC_API_KEY`) continuam guardados na Cloudflare: para trocá-los, use `npx wrangler secret put NOME` ou o painel da
Cloudflare (Workers & Pages → painel-servidor → Settings → Variables and Secrets), ou crie o secret de mesmo nome neste
repositório, que o workflow grava no worker a cada publicação.

### Pelo terminal (Node 22)

```
cd servidor
npm ci
npx wrangler login                      # abre o navegador na conta Cloudflare que tem o worker
npx wrangler deploy                     # publica worker.js com o wrangler.toml desta pasta
npx wrangler secret put MP_ACCESS_TOKEN # cola o valor quando pedir (não fica no código)
npx wrangler secret put ANTHROPIC_API_KEY
curl https://painel-servidor.jgg190310.workers.dev/ping
```

`npx wrangler deploy --dry-run` só monta o pacote e mostra os bindings, sem publicar. `npx wrangler tail` mostra os
erros ao vivo (o Mercado Pago, por exemplo, é logado como `mercado pago <método> <caminho> <status> <resposta>`).

## Secrets (só os nomes; os valores nunca vão para o código nem para mensagens)

| Nome | Onde fica | Para quê |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` (salvo como `CLOUDFARE_API_TOKEN`) | GitHub (Actions) | Publicar o worker. Modelo "Edit Cloudflare Workers" em dash.cloudflare.com → My Profile → API Tokens. Token "deploy painel", criado em 19/12/2026. |
| `CLOUDFLARE_ACCOUNT_ID` | GitHub (Actions), opcional | Só se o token enxergar mais de uma conta Cloudflare. |
| `MP_ACCESS_TOKEN` | GitHub (Actions) e secret do worker | Access Token de **produção** da aplicação do Mercado Pago que recebe. Sem ele, `/ping` responde `mp: false` e o painel usa o caminho manual (Pix pela chave, comprovante no WhatsApp, código gerado à mão). |
| `ANTHROPIC_API_KEY` | GitHub (Actions) e secret do worker | Resumo do dia com IA. Sem ele, `ia: false` e o painel usa o resumo por regras. |

Para trocar um secret: atualize no GitHub e rode o workflow de novo, ou `npx wrangler secret put NOME` no terminal.
O worker lê os secrets como variáveis de ambiente (`env.MP_ACCESS_TOKEN`, `env.ANTHROPIC_API_KEY`).

## Variáveis (`wrangler.toml`, bloco `[vars]`)

| Variável | Hoje | Para quê |
|---|---|---|
| `ORIGENS` | github.io, painelchave.com.br, www | Sites que podem chamar o servidor pelo navegador (CORS). Se o painel mudar de endereço, mude aqui. |
| `EXIGIR_ASSINATURA` | `"sim"` | A IA, a Assistente e a publicação dos links do hóspede e da faxineira só respondem a quem manda um código de liberação válido (pago ou nos dias grátis), com 3 dias de folga depois do vencimento. Sem ele: recusa com 402. Vazio desliga a conferência (só para emergência). |
| `IA_LIMITE_DIA` / `IA_LIMITE_CONTA` | 2000 / 12 | Resumos com IA por dia: o primeiro é só um disjuntor do servidor inteiro; o segundo vale por conta e por número de painel. |
| `PAGAMENTO_ABERTO` | `"sim"` | Pagamento automático para todos os painéis. Vazio = só o painel de teste. |
| `ASSINATURA_ABERTA` | `"sim"` | Renovação sozinha no cartão para todos. Vazio = só o painel de teste. |
| `MES_GRATIS` | `""` | Promoção de fim de ano: 1º imóvel grátis, cada imóvel a mais R$ 89,90, mensalidade só depois de `PROMO_ATE`; o código só sai com o cartão cadastrado. Vazio = sem promoção. |
| `PROMO_ATE` | `"2026-12-31"` | Último dia da promoção. Depois dela o servidor volta sozinho ao preço normal. |
| `PLANOS` | `"casas"` | Liga a oferta por número de casas: sem taxa de liberação, mensalidade de R$ 49,90 (1 casa), R$ 79,90 (2 a 5), R$ 109,90 (6 a 10) ou R$ 119,90 (mais de 10), com o cartão cadastrado antes de abrir. Vazio = modelo antigo (R$ 150 por imóvel + mensalidade). |
| `DIAS_GRATIS` | `"15"` | Dias sem cobrança para quem abre o painel pela primeira vez (só com `PLANOS`). `0` desliga os dias grátis e cobra na hora. |
| `COLETA` (service binding) | ligado | Liga a contagem do dashboard interno (veja `dashboard/LEIA-ME.md`). Comentado, `POST /cofre/:id/medida` não faz nada. |
| `PID_TESTE` | `"0DA6EFWV"` | Número de um painel de teste: paga R$ 1,00 (ou R$ 1,00 por mês na assinatura) e fica liberado por 1 dia. Vale mesmo com os interruptores fechados. |

Só para teste local, passadas com `--var` no `wrangler dev` (não estão no toml): `MP_API_BASE` (endereço de um Mercado Pago
de mentira), `ANTHROPIC_BASE_URL`, `ASSINATURA_ESPERA` (milissegundos entre consultas da assinatura; padrão 90000) e `ESCOLA_LINK_S` (segundos que vale o endereço
de um vídeo da escola; padrão e máximo 900, para testar o link vencendo).

Preços e planos estão no código: `PLANOS_CASAS` (c1 49,90 / c5 79,90 / c10 109,90 / c99 119,90, com o limite `n` de casas de cada um),
`PRECO` (150), `PLANOS` (m 49,90 / t 134,90 / a 499,90), `PROMO_EXTRA` (89,90) e `VALOR_TESTE` (1) em `worker.js`; o painel tem os mesmos
valores em `PIX` dentro de `painel.js` (`PIX.casas`, `PIX.preco`, `PIX.planos`). Mude juntos e publique os dois.

### Como funcionam os planos por casas

1. O painel pergunta `/ping?p=PID`; com `casas: true` ele mostra os quatro planos e `diasGratis`.
2. `POST /pagar` com `{ casas: true, modo: 'novo', plano: 'c5' }` não cobra nada: cria um pedido já "pago" com o código da liberação
   (`n` = casas do plano, `ate` = hoje + dias grátis; 0 dias para quem já teve liberação neste painel) e devolve `semPagamento: true`.
3. `GET /liberacao?pedido=` responde `cartao: true` enquanto a assinatura não estiver ativa: o painel mostra "Último passo: o cartão".
4. `POST /assinar` com `{ casas: true, plano, pedido }` cria o plano no Mercado Pago (`free_trial` até `ate`) e a pessoa cadastra o cartão lá.
5. Ao voltar, o painel pergunta `/assinatura?id=`; o servidor vê `authorized`, marca o pedido com `cartaoOk` e aí `/liberacao` entrega o código.
6. Cada cobrança aprovada soma 1 mês e assina um código novo, que o painel aplica ao abrir.
7. Mudar de plano é `POST /pagar` com `modo: 'plano'` (e `anterior` = assinatura atual): nasce uma assinatura nova com carência até o fim
   do período pago, o limite de casas muda assim que o cartão é cadastrado, e a assinatura antiga é cancelada no Mercado Pago pelo servidor.
8. O painel não aceita mais casas do que o plano cobre (`LIC.n`): a casa a mais abre "Mude de plano".
9. O servidor confere de novo nos links do hóspede e da faxineira (`foraDoPlano` em `worker.js`): conta as casas pelo nome que
   as páginas mostram (sem acento, maiúscula nem espaço; reserva cancelada não conta). Acima do plano, `PUT /cofre/:id/publicos`
   responde 402 (`assinatura: 'casas'`) e nada novo vai ao ar; o que já está no ar continua abrindo e tirar do ar segue valendo.
   A página que vai mudar e ainda não chegou (o painel manda em partes de 40) fica fora da conta, para trocar o nome de uma
   casa não travar no meio. É uma segunda barreira, não a única: o resto do painel roda no aparelho da pessoa.

## Bindings, rotas e crons

- **Durable Object** `COFRES` → classe `Cofre` (SQLite, migração `v1`). Guarda tudo, menos os vídeos da escola.
- **Workers KV** `VIDEOS` → namespace `chave-escola-videos`: só os vídeos da Escola Chave (veja "Vídeos da escola").
- Sem D1, sem cron. O servidor só reage a pedidos; o painel é quem busca os calendários (ao abrir e a cada 30 min
  enquanto está aberto) e quem pergunta pelo pagamento e pela assinatura.
- Sem rota própria: o endereço é o `workers.dev`. O painel aponta para ele em `SERVIDOR_PADRAO` (`painel.js`).

| Caminho | Para quê |
|---|---|
| `GET /ping?p=PID` | Estado: `mp`, `pagamento`, `assinatura`, `gratis`, `teste` (para aquele painel) e `licpub`. |
| `GET/PUT/DELETE /cofre/:id`, `PUT /cofre/:id/senha`, `PUT /cofre/:id/agendas` | Conta na nuvem (headers `x-cofre-auth`, `x-cofre-aparelho`). |
| `GET /agenda/:token.ics?sem=airbnb\|booking`, `GET /ics?url=` | Agenda publicada e busca de calendário. |
| `POST /ia` | Resumo com IA (só com conta). |
| `POST /pagar` → `GET /liberacao?pedido=` | Pedido de pagamento e consulta (devolve o código quando pago). |
| `POST /assinar` → `GET /assinatura?id=` | Assinatura no cartão e consulta (devolve código novo a cada cobrança). |
| `POST /mp/aviso` | Aviso (webhook) do Mercado Pago: só dispara uma conferência; o que vale é a consulta com o token. |
| `POST /escola/link` `{ id }` | Endereço assinado de um vídeo da escola, que vale de 15 a 20 minutos (headers `x-painel` e `x-licenca`; sem liberação válida, 403). |
| `GET`/`HEAD /escola/v/<id>.mp4?exp=&s=` | O vídeo, com Range. A abertura e a aula 1.1 abrem sem `exp` e `s`. |
| `GET /escola/lista` | As aulas que já têm vídeo aqui: `{ videos: { "6-3": 1798390000 } }`. A escola do painel pergunta ao abrir. |

## Vídeos da escola (Workers KV, desde 24/12/2026)

Os vídeos da Escola Chave não vão para o git (o repositório é público e o curso é pago). Ficam no **Workers KV** (plano grátis da
Cloudflare, sem cartão; o R2 pediria cartão), uma chave por vídeo, e só saem por este servidor:

- **Chave** `<id>.mp4` (`abertura`, `1-1`… `9-15`), com a **metadata** `{ "type": "video/mp4", "tam": <bytes>, "sha": "<sha256>" }`.
  O servidor só entrega os nomes da lista `VIDEOS` do `worker.js` (as 54 aulas e a abertura): qualquer outro nome dá 404 sem chegar ao KV.
- **Chave** `lista.json`: quais aulas já têm vídeo e desde quando vale (segundos). Quem escreve é o `sobe-videos.mjs`; quem lê é a escola do
  painel, por `GET /escola/lista` (guardada 5 minutos na borda). Aula fora da lista aparece no painel como aula para ler. Sem a chave, o
  painel fica com os sete vídeos de 24/12 (`abertura`, `1-1`, `2-1`, `3-2`, `4-2`, `5-2`, `6-2`), com a legenda antiga deles.
- **A amostra** (`VIDEOS_AMOSTRA`: `abertura` e `1-1`) abre sem nada em `/escola/v/<id>.mp4`, com `Cache-Control: public, max-age=86400`.
- **As outras**: `POST /escola/link { id }` com `x-painel` e `x-licenca` confere a liberação como a IA (`assinante()`: assinatura do
  código e validade, com os mesmos 3 dias de folga). O interruptor `EXIGIR_ASSINATURA` não abre os vídeos: eles sempre pedem a
  liberação. A resposta é `{ caminho: "/escola/v/<id>.mp4?exp=<unix>&s=<assinatura>", validade }`. O `exp` cai num múltiplo de
  5 minutos, entre 15 e 20 minutos à frente (quem pede de novo logo depois recebe o mesmo endereço e o navegador reaproveita).
- **A assinatura do endereço** é HMAC-SHA256 de `escola|<id>|<exp>` com a chave SHA-256(`painel:escola-videos:` + segredo), e o
  segredo são 32 bytes que o próprio servidor sorteia na primeira vez e guarda no Durable Object `licencas` (`segredoVideos`).
  Nenhum secret para configurar. Sem o KV, `/escola/link` responde 503 e a amostra continua abrindo. O `/ping` diz `escola: true`
  quando o KV está ligado.
- **O vídeo**: `GET /escola/v/<id>.mp4` confere `exp` e `s` (403 se venceu ou não confere), lê o KV uma vez e responde com
  `Accept-Ranges: bytes`, `Content-Length`, `ETag` (o sha) e `Cache-Control: private, max-age=<o que falta para o exp>`.
  `Range: bytes=a-b`, `bytes=a-` e `bytes=-n` dão 206 com `Content-Range` (o iPhone começa com `bytes=0-1`); faixa que não cabe dá
  416 com `Content-Range: bytes */<tam>`; várias faixas são ignoradas (200 com o vídeo inteiro); `HEAD` responde só os cabeçalhos.
  Uma faixa é lida do KV em sequência e cortada no caminho (`fatiar`): o vídeo inteiro nunca fica na memória, nem quando alguém
  pede 1 byte de cada vez.
- **Plano grátis**: 100 mil leituras do KV por dia e 10 ms de CPU por pedido. Cada pedido faz no máximo uma leitura (com
  `cacheTtl` de 1 hora na borda). Sem Range (ou `bytes=0-`), o vídeo passa direto do KV para a resposta, sem cópia; com Range,
  o vídeo é lido inteiro e a resposta leva só a faixa. Uma aula vista gasta de 2 a 10 leituras (o link, o começo, os pulos),
  então o limite cobre milhares de aulas por dia. O Cache API da Cloudflare não é usado: no endereço `workers.dev` ele não
  guarda nada (só em domínio próprio). Escritas: 1 mil por dia, e subir os sete vídeos gasta 7.

### Subir vídeos (um comando, pode repetir quando quiser)

```
cd servidor
npx wrangler login                            # só na primeira vez
node sobe-videos.mjs ~/Downloads/videos       # a pasta com os <aula>.mp4
```

Ele confere os nomes, sobe cada vídeo com o tamanho e o sha256, e atualiza a `lista.json`. **Não precisa mexer em código nem publicar nada**:
em até 5 minutos a aula aparece em vídeo no painel, com a legenda certa. Vídeo que substitui um dos sete de 24/12 passa a valer em cerca de
1 hora (a borda da Cloudflare guarda a cópia antiga por esse tempo; até lá o painel fica com a legenda antiga). `--mostra` só diz o que faria.
Para tirar um vídeo do ar: apague o nome dele da `lista.json` (`npx wrangler kv key get/put --binding VIDEOS lista.json … --remote`).

Os `.mp4` nunca vão para o git. Até 8 MB cada um é o combinado; o limite do KV é 25 MB por arquivo e 1 GB no total.

### Ligar o KV (só se um dia for em outra conta da Cloudflare)

**O namespace e o id no `wrangler.toml` vêm antes de publicar.** Com o id de mentira (`PREENCHER_ID_DO_KV`), o deploy falha em vez de subir
um servidor sem os vídeos: `npx wrangler kv namespace create chave-escola-videos` mostra o id; cole no bloco `[[kv_namespaces]]`. Depois de
publicar, confira `curl -sI https://painel-servidor.jgg190310.workers.dev/escola/v/abertura.mp4` (200, `Content-Length` do arquivo) e o
`/ping` com `escola: true`.

No computador, o `wrangler dev` usa um KV local: `node sobe-videos.mjs <pasta> --local <a mesma pasta do --persist-to do wrangler dev>`. O teste é `~/chave/testes/escola-videos.mjs`.

## Onde ficam os dados

Tudo está em instâncias do Durable Object `Cofre`, uma por nome, dentro da conta Cloudflare que roda o worker:

| Instância | O que guarda |
|---|---|
| `cofre:<id>` | Uma conta: o embrulho cifrado dos dados (`base`, `dados`), o hash de autenticação, os aparelhos conhecidos, as tentativas erradas, as agendas publicadas. `<id>` nasce do e-mail (ou do código antigo de 20 letras); o servidor não sabe o e-mail. |
| `painel:<pid>` | A última liberação de cada painel: `codigo`, `n` (imóveis), `ate` (último dia pago). |
| `pedido:<id>` | Cada pedido de pagamento: painel, modo, valor, situação, código emitido, `gratis`/`cartaoOk` na promoção. |
| `assinatura:<id>` | Cada assinatura: plano, `mpPlano`, `mpAssinatura`, cobranças já contadas (`aplicados`), período e código. |
| `licencas` | O par de chaves que assina os códigos (veja abaixo). |
| `geral` | Contadores do dia (limites de IA, de pedidos). |
| `agenda:<token>` | Uma agenda publicada (datas ocupadas por imóvel). |

Não existe endpoint que liste contas, pedidos ou códigos: isso é de propósito (nada de dados de terceiros pela API).
Para contar o que existe, use o painel da Cloudflare (Workers & Pages → painel-servidor → Durable Objects / Metrics)
ou escreva um script com a API da Cloudflare. Os dados das contas são cifrados: nem quem administra a Cloudflare consegue lê-los.

**A troca do código de 20 letras pelo login com e-mail e senha já está no ar.** As contas antigas continuam entrando
(`Entrar com o código`) e migram para e-mail e senha em Ajustes (`Passar para e-mail e senha`). Nenhuma conta precisa ser
derrubada para isso.

## Páginas públicas, indicação e avaliações (desde 21/12/2026, `VERSAO = 2`)

**Links públicos.** O painel cria, por conta, páginas que quem tem o link abre sem senha: o **link do hóspede**
(`painelchave.com.br/h/?t=TOKEN`, uma por reserva) e o **link da faxineira** (`painelchave.com.br/f/?t=TOKEN`, uma por casa).
As páginas vivem na pasta `h/` e `f/` do repositório (GitHub Pages) e falam com estas rotas:

| Rota | Quem chama | O que faz |
|---|---|---|
| `POST /cofre/:id/publicos` `{ novos: 1..10 }` | o painel (autenticado, só quem assina) | sorteia endereços novos (16 bytes, base64url) e guarda na conta como `cunhados` (até 200 à espera, por 60 dias; cheio, responde 429 com mensagem e **não apaga nenhum**; o aparelho só usa os de até 30 dias). **Só o servidor cria o endereço de um link**: ninguém escolhe o texto da URL. O painel guarda alguns por aparelho (`painel:publicos:livres`) para criar o link na hora. |
| `PUT /cofre/:id/publicos` `{ tokens, hashes, publicos, remover }` | o painel (autenticado, só quem assina) | `tokens` são os links que este aparelho conhece; `hashes`, a marca de cada página; `publicos`, só as páginas pedidas; `remover`, os links que o dono tirou do ar (trocou, desligou, apagou a reserva ou a casa). **Um link só sai do ar por `remover` ou quando passa da data `ate`**: um aparelho desatualizado que não manda um link na lista não derruba o link de ninguém. O servidor aceita só token desta conta (já publicado ou sorteado para ela) e devolve `recusados`, `vivos` e `faltam` (páginas que ele não tem como estão no painel): o painel manda essas em seguida, em partes de até 40. Um token tirado do ar vai para `retirados` (para de abrir na hora, as fotos continuam abrindo para o dono, e a página é apagada 90 dias depois) e **nunca volta**. Mais de 150 links abertos: 413 com mensagem, sem apagar nada. O painel antigo manda só `publicos`: vale para os tokens que já são da conta, cortado nas 60 primeiras páginas, e nunca tira nada do ar. |
| `GET /p/:token` | a página pública | faxineira: `{ tipo, dados, feitas }`. Hóspede: `{ tipo, dados, resposta }`, em que `resposta` é só `{ nome (primeiro nome), quantos, acompanhantes: [], em }` (`acompanhantes` vazio é para a página antiga que ainda está aberta em algum celular): **quem abre o link não recebe documento nem telefone**. Reserva cancelada: `dados.cancelada` e sem endereço nem Wi-Fi (a página diz que foi cancelada; o mesmo link volta ao normal se a reserva for reativada). 410 depois da data `ate`; 404 se o link foi tirado do ar. |
| `PUT /p/:token` | a página pública | hóspede: `{ nome, doc, fone, chegada, acompanhantes: [{ nome, doc }] }` (40/dia por link; 410 se a reserva foi cancelada). Faxineira: `{ saida, obs, fotos: [dataURL jpeg ≤ 220 KB, até 4] }` (60/dia). As fotos ficam em pedaços de 100 KB na instância `publico:TOKEN`. |
| `GET /cofre/:id/respostas?v=N` | o painel | o que chegou por todos os links da conta. Cada resposta nova sobe o número `respV` da conta: se o painel manda o `v` que já tem, o servidor responde `{ igual: true }` sem abrir página nenhuma (economiza pedidos à Cloudflare). O painel pergunta a cada 90 s quando há links. |
| `GET /cofre/:id/foto?t=&s=&i=` | o painel | uma foto da faxineira (data URL), de link no ar ou já tirado do ar. |

Instâncias: `publico:<token>` (campos `dono`, `tipo`, `dados`, `resposta`, `feitas`, `foto:<saida>:<i>:<pedaço>`); na conta,
`publicos` (lista), `cunhados` (sorteados à espera), `publicadoH` (a marca do que está no ar), `pubAte` (a data de cada página),
`casaDe` (a casa de cada página, para o limite de casas do plano),
`retirados` (`{ em, desligada }` dos links tirados do ar) e `respV`. Uma página só aceita ser publicada pela conta dona dela
(`dono`) e nunca depois de desligada. Apagar a conta apaga as páginas.
Fotos: cada página da faxineira guarda as fotos das últimas 20 limpezas e apaga as mais antigas.

No painel: o link da faxineira só nasce quando o dono toca em "Criar o link da faxineira" (no formulário da casa), e pode ser
trocado (o antigo para de abrir) ou desligado, os dois com confirmação (o formulário volta com o que estava digitado);
os links tirados do ar ficam em `S.pubFora` até o servidor confirmar (60 dias), para nenhum aparelho publicar de novo; a página mostra as saídas das próximas 2 semanas. A 1ª resposta do hóspede entra
sozinha; as seguintes ficam em `hNova` até o dono tocar em "Usar os dados novos" (quem tem o link pode ter mexido). As páginas
`h/` e `f/` trazem uma linha fixa "O Chave não recebe pagamento nem pede senha por esta página" e o link "Denunciar esta página".

**Indicação.** Cada conta ganha um código (`S.indicacao.codigo`, 6 letras) e o link `chavetemporada.com.br/comecar/?ind=CÓDIGO`.
`PUT /cofre/:id/indicacao { codigo, pid }` registra (instância `indicacao:<código>`: `dono`, `pid`, `indicados`), **só com a prova de
que o painel é de quem pede**: os cabeçalhos `x-painel` (igual a `pid`) e `x-licenca` com um código de liberação válido desse
painel (vencido também serve). Sem isso, 403; código de outra conta, 409. Um código apagado (`DELETE`) fica marcado como
`apagado` e não pode ser registrado por outra conta.
O checkout da landing e o `/pagar` do painel aceitam `ind`; a assinatura nasce com `indicadoPor`. Quando a **primeira
mensalidade** do indicado é aplicada (`conferirAssinatura`), `darBonusIndicacao` dá um mês a quem indicou: emite uma licença
com `ate` + 1 mês em `painel:<pid>` (campo `bonusEm`) e, se ele tem assinatura ativa no cartão, pausa a assinatura no
Mercado Pago (`status: paused`) e marca um **alarme da Durable Object** (`pausaBonusAte`) que volta a autorizar
sozinho (`alarm()`); enquanto isso `/assinatura` responde `ativa`. O mês entra na liberação e na assinatura **antes** do
pedido ao Mercado Pago: se a pausa falha, o mês continua valendo e a cobrança do dia soma com ele. Os meses são somados de
forma atômica (`somarMesBonus`), cada indicado dá mês uma vez só (`reservarBonus` na indicação, `marcarUmaVez` na assinatura),
e se chega outro mês enquanto o alarme religava o cartão, ele pausa de novo e vai para a pausa nova. Só o plano mensal no
cartão é pausado. A pausa vai até 2 dias depois de começar o último mês
ganho (`voltaDoBonus`): com vários bônus os meses se somam e a pausa estica junto, sem um segundo pedido ao Mercado Pago.
Antes de religar, o alarme confere a assinatura no Mercado Pago: se a pessoa cancelou por lá, não religa; se o Mercado Pago
falha, tenta de novo a cada 6 horas, por até 7 dias. Só a 1ª mensalidade de valor cheio conta (o painel de teste, R$ 1, não
dá mês), e indicar o próprio painel também não. Se quem indicou ainda não tem liberação, o mês fica em `bonusPendentes` do
`painel:<pid>` e entra quando a assinatura dele fica ativa (`bonusGuardados`). `GET /cofre/:id/indicacao?codigo=&pid=` devolve os
indicados (`teste`, `pagou`, `bonus`) e, só com a mesma prova (`x-painel` e `x-licenca`), o código novo (`bonus`), que o painel
aplica. Os meses guardados entram um por vez (`tirarBonusPendente`), e voltam para a fila se der erro.

**Avaliações.** `POST /cofre/:id/avaliacao { nota 1-5, texto, publicar, nome, cidade }` guarda na instância `avaliacoes`
(uma por conta). `GET /avaliacoes` (público, sem autenticação) lista as autorizadas com nota ≥ 4, para a landing mostrar.

## Como os códigos de liberação são assinados (e quem consegue gerar)

- O código é texto em base32 (alfabeto `0123456789ABCDEFGHJKMNPQRSTVWXYZ`) de `[n, dias, assinatura]`, onde `n` é quantos
  imóveis libera e `dias` é o último dia pago contado a partir de `DIA0` (2026-01-01). A assinatura é **ECDSA P-256 com
  SHA-256** sobre `chave|3|<PID>|<n>|<dias>` (ou `chave|2|<PID>|<n>` nas liberações sem validade). O código só vale para o
  painel de número `PID`.
- **Chave do servidor**: nasce na primeira vez em que a instância `licencas` do Durable Object é usada e fica guardada só lá
  (JWK). Ninguém a exporta. A parte pública aparece em `/ping` como `licpub` e precisa estar em `LIC_PUBS` em `painel.js`: o
  painel só liga o pagamento automático se reconhecer esse `licpub`. Se o worker for apagado ou mudar de conta Cloudflare,
  nasce outra chave, `licpub` muda, e os códigos emitidos pelo servidor antigo deixam de ser reconhecidos como dele:
  **o acesso à conta Cloudflare é crítico.**
- **Geradores à mão** (`gerador.html`, na raiz do site): cada gerador cria o seu par de chaves no navegador e a chave privada
  fica no `localStorage` daquele aparelho. Hoje existem dois, os dois nos celulares do João; as chaves públicas estão em
  `LIC_PUBS` (`painel.js`) e em `LIC_GERADORES` (`worker.js`). Para aposentar um gerador, tire a chave pública das duas listas
  e publique painel e servidor.
- **Quem consegue gerar código hoje**: o servidor (pagamento aprovado, cobrança de assinatura aprovada ou liberação da
  promoção depois do cartão) e os dois geradores do João. Mais ninguém. Nos testes locais entra uma chave de teste que não
  está no código publicado.

## Mercado Pago

- O servidor usa o Access Token guardado em `MP_ACCESS_TOKEN`. O token em uso veio da aplicação **Painel Chave**
  (Client ID `1249825111977308`) da conta do Henrique. Trocar de aplicação ou de conta é trocar o secret e publicar de novo.
- A cada pedido o servidor cria uma *preference* (Checkout Pro) com `notification_url` = `<endereço do worker>/mp/aviso`
  e `external_reference` = id do pedido. Não é preciso cadastrar webhook no painel do Mercado Pago: o aviso só adianta a
  conferência, e o servidor confere sozinho em `/liberacao` (a cada 8 s enquanto o painel espera) e em `/assinatura`.
- As assinaturas são um `preapproval_plan` por pedido, com `free_trial` em dias até o fim do período já pago (ou até o fim
  da promoção). Só conta cobrança **aprovada, em BRL e com o valor do plano**.
- **Atenção ao trocar de conta Mercado Pago**: as assinaturas já criadas ficam na conta antiga. Com outro token, o servidor
  não consegue mais consultá-las e para de renovar esses painéis. Antes de trocar, liste as assinaturas ativas na conta
  antiga e combine como migrar cada uma (cancelar e criar de novo pelo painel, por exemplo).

## Testar no computador

```
cd servidor && npm ci
npx wrangler dev --port 8787 --var "ORIGENS:http://127.0.0.1:8765" PAGAMENTO_ABERTO:sim ASSINATURA_ABERTA:sim \
  MP_ACCESS_TOKEN:qualquer MP_API_BASE:http://127.0.0.1:8798 ASSINATURA_ESPERA:300
```

Sirva o painel (`python3 -m http.server 8765` na raiz do repositório) e, no console do navegador,
`localStorage.setItem('painel:servidor', 'http://127.0.0.1:8787')`. Com `MP_API_BASE` apontando para um Mercado Pago de
mentira (um servidor local que responda `/checkout/preferences`, `/v1/payments/...`, `/preapproval_plan`, `/preapproval/...`
e `/authorized_payments/search`), dá para testar pagamento e assinatura sem gastar um centavo. Para voltar ao servidor
de verdade: `localStorage.removeItem('painel:servidor')`.

## Assistente (conversa com a IA)

Rota `POST /assistente`: o painel manda a pergunta, a conversa até ali e os dados do dono; o servidor junta o prompt da Chave
(o texto do João vem do secret `ASSISTENTE_PROMPT`; o complemento do painel está em `conhecimento.js`), chama a Anthropic (com busca na internet quando precisa) e devolve texto, número em destaque, lista,
texto pronto, botão do Google Maps e páginas consultadas. Usa o mesmo secret `ANTHROPIC_API_KEY` do resumo do dia.

- Modelo: `ASSISTENTE_MODELO` em `wrangler.toml` (hoje `claude-haiku-5-5`; para o Sonnet, `claude-sonnet-5-5`). O Haiku não aceita o
  "plano B automático", então o código só o liga nos outros modelos.
- Só para quem assina: o painel manda o número dele (`x-painel`) e o código de liberação (`x-licenca`), e o servidor confere (veja `EXIGIR_ASSINATURA`).
- Limites por conta e por número de painel (o mesmo código copiado em várias contas divide a cota): `ASSISTENTE_LIMITE_CONTA` por dia (hoje 30) e `ASSISTENTE_LIMITE_MES` por mês (hoje 200); teto do servidor, só como disjuntor: `ASSISTENTE_LIMITE_DIA`.
- Imposto e regras: o conhecimento fixo fica em `conhecimento-imposto.js` (carnê-leão, deduções, declaração, reforma tributária, cidades), feito só com o que a pesquisa de 21/12/2026 confirmou. Ele entra na parte fixa do prompt, em cache, e a Assistente responde imposto por ele, sem buscar na internet. Mudou a lei ou a tabela: atualize esse arquivo.
- Busca na internet: no máximo 2 por pergunta (`max_uses` em `BUSCA_WEB`), só para o que muda (prestador na cidade, notícia, regra de cidade que não está no conhecimento).
- Respostas prontas: pergunta genérica (a mesma resposta para qualquer dono, como "faxina abate do imposto?") tem a primeira resposta guardada por 30 dias, numa instância `resp:<versão>:<pergunta>`. As próximas saem dali, sem chamar a IA e sem gastar pergunta do cliente (a conta ainda é conferida). Só guarda quando é a primeira pergunta da conversa, a IA marcou `generica`, não houve busca, não há texto pronto nem mapa, e nenhum nome, cidade ou texto dos dados do dono aparece na resposta. A versão é um hash do prompt fixo e do modelo: mudou o conhecimento, o prompt ou o modelo, as respostas antigas deixam de valer sozinhas.
- A versão guardada nunca é a que o dono recebeu: o servidor faz a mesma pergunta de novo SEM os dados do painel (`fatos: {}`) e guarda essa. Assim um texto que uma conta escreva no painel (até de propósito, para a IA repetir) não chega às outras contas. Custa uma chamada a mais, uma vez por pergunta a cada 30 dias, e roda depois da resposta (`ctx.waitUntil`). Teste: `~/chave/testes/assistente-pronta.mjs`.
- `ASSISTENTE_BUSCA = "nao"` desliga a busca na internet.
- A aba aparece para todos os clientes. Na versão de teste ela não responde (lá não há conta na nuvem, e o servidor não aceita a liberação de teste). O resumo do dia usa o modelo de `RESUMO_MODELO` (hoje `claude-haiku-5-5`). O texto do prompt NÃO fica no repositório (ele é público): crie o secret `ASSISTENTE_PROMPT` em GitHub, Settings, Secrets and variables, Actions. Sem ele a Assistente fica desligada (`assistente: false` no /ping). Para testar no computador, ponha o texto num arquivo `servidor/.dev.vars` (ignorado pelo git): `ASSISTENTE_PROMPT="..."`.

