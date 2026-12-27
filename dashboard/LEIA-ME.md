# Dashboard interno da Chave

Só para o João e o sócio. Só leitura. Esta pasta fica num repositório público: **nenhum e-mail, chave ou token entra aqui**.

| Parte | O que faz |
|---|---|
| `coleta/` (servidor `chave-coleta`) | O único que grava no banco. Recebe visitas do site em `/v`, o que o servidor do painel conta e, a cada 30 minutos, confere o Mercado Pago. |
| `site/` (servidor `chave-dashboard`) | As telas. Só lê o banco e só abre para os e-mails autorizados. |
| `migracoes/` | As tabelas do banco D1 `chave-dados`. |
| `testes/tudo.mjs` | O teste inteiro, sem sair do computador. |

## Colocar no ar (uma vez)

Nada disso acontece sozinho ao juntar o código: o workflow só roda quando alguém aperta o botão.

1. **Permissão do banco.** dash.cloudflare.com → foto do perfil → My Profile → API Tokens → no token "deploy painel", Edit → Add more → `Account` · `D1` · `Edit` → Continue → Update token. O token continua o mesmo.
2. **Quem entra e quem não conta.** No GitHub, repositório `chave` → Settings → Secrets and variables → Actions → New repository secret:
   - `EMAILS_AUTORIZADOS`: os dois e-mails, separados por vírgula.
   - `CONTAS_IGNORADAS`: os e-mails das contas de vocês e de teste no painel, separados por vírgula.
   - `MP_ACCESS_TOKEN`: o Access Token de produção do Mercado Pago, o mesmo do servidor do painel. Sem ele, vendas aparecem como "não conectado".
   Depois, Actions → **Dashboard interno** → Run workflow. No fim, o dashboard existe e está fechado para todos.
3. **Login com duas etapas.** Na Cloudflare: Workers & Pages → `chave-dashboard` → Settings → Domains & Routes → na linha `workers.dev`, Enable Cloudflare Access → Manage Cloudflare Access.
   - Na regra (policy) Allow, em Include, escolha Emails e ponha só os dois e-mails.
   - Em Zero Trust → Access controls → Access settings, ligue "Allow multi-factor authentication (MFA)" com aplicativo autenticador ou biometria, e exija na regra. Se o plano grátis não deixar, use o login do Google com a verificação em duas etapas ligada nas duas contas.
   - A janela do Access mostra o endereço da equipe (`https://NOME.cloudflareaccess.com`) e o "Application Audience (AUD) Tag". No GitHub, na mesma tela dos secrets, aba **Variables**: `ACCESS_EQUIPE` e `ACCESS_PUBLICO`. Rode o workflow de novo.
   - Confira numa janela anônima: um terceiro e-mail não pode entrar.
4. **Painel ligado** (feito em 27/12/2026): o bloco `[[services]]` da COLETA em `servidor/wrangler.toml`. Só pode existir com a `chave-coleta` no ar; sem ela, o deploy do servidor do painel falha (o servidor antigo continua no ar).
5. **Não contar vocês.** Em cada aparelho dos dois, abra uma vez `chavetemporada.com.br/?nao-contar` e `painelchave.com.br/?nao-contar`. Para voltar a contar: `?contar`.
6. **Conferir com a fonte.** Compare assinaturas e pagamentos com o aplicativo do Mercado Pago, principalmente depois da primeira cobrança de verdade (02/01/2027): é quando se prova que o pagamento da mensalidade traz o número da assinatura.

## O que é contado

Eventos: `visita`, `clique_principal`, `clique_whatsapp`, `checkout` (site); `cadastro`, `login`, `imovel_cadastrado`, `calendario_conectado`, `reserva_criada` (painel). Uso de ferramenta fica na tabela `uso`; vendas, em `assinaturas` e `pagamentos`.

- O painel manda só **quantas** casas, calendários e reservas existem. Nome de casa, hóspede, valor e data nunca saem (o teste confere).
- Contato só entra de quem aceitou os termos com as cláusulas 10.12 e 10.13. Quem já era cliente vê o aviso "Os termos mudaram" no painel; até aceitar, aparece como "Sem contato ainda".
- Visitante é um número que muda todo dia. O mesmo visitante em dois dias conta duas vezes, e a tela diz isso.
- O que aconteceu antes de ligar não existe no banco. As assinaturas e os pagamentos são a exceção: vêm inteiros do Mercado Pago, desde 01/12/2026.
- Avisos do Mercado Pago que chegam em `/mp/aviso` adiantam a conferência; sem aviso, ela vem em até 30 minutos.
- Apagar a conta no painel apaga o contato e o uso daqui. Se isto falhar, o painel não apaga nada e pede para tentar de novo.

## Links com UTM

Tudo em minúsculas, sem acento e sem espaço. `utm_medium=anuncio` é **só** para anúncio pago: é o que separa pago de orgânico.

| Onde | Link |
|---|---|
| Bio do Instagram | `https://chavetemporada.com.br/?utm_source=instagram&utm_medium=bio&utm_campaign=perfil` |
| Reels e stories | `https://chavetemporada.com.br/?utm_source=instagram&utm_medium=reels&utm_campaign=NOME-DO-REEL` |
| Meta Ads (campo "Parâmetros de URL") | `utm_source=instagram&utm_medium=anuncio&utm_campaign={{campaign.name}}&utm_content={{ad.name}}` |
| OLX | `https://chavetemporada.com.br/?utm_source=olx&utm_medium=classificado&utm_campaign=CIDADE` |
| WhatsApp | `https://chavetemporada.com.br/?utm_source=whatsapp&utm_medium=mensagem&utm_campaign=prospeccao` |

## Teste

`cd servidor && npm ci && cd .. && node dashboard/testes/tudo.mjs ../landing PASTA_DOS_PRINTS` (precisa do Playwright com o Chromium).
