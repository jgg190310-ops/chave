# Servidor do painel do imóvel

O painel funciona sozinho no aparelho. Este servidor (um Cloudflare Worker) acrescenta três coisas:

- **Nuvem:** o mesmo painel no celular e no computador. Os dados vão **cifrados** com o código
  da conta, que só existe nos seus aparelhos. O servidor guarda um embrulho que ele não consegue abrir.
- **Calendários automáticos:** busca o calendário do Airbnb e do Booking a cada 30 minutos e
  publica um link com os dias ocupados (sem nomes nem valores) para colar nas plataformas.
- **Resumo com IA:** o resumo do dia e até três sugestões no Início, escritos pelo Claude
  (modelo `claude-opus-5-5`) com os números do painel.

São 3 passos. Leva uns 10 minutos.

## 1. Pegue as duas chaves

**Cloudflare** (grátis, a mesma conta do `whoop-worker`):

1. Entre em **https://dash.cloudflare.com** → ícone da pessoa → **My Profile** → **API Tokens** → **Create Token**.
2. Escolha o modelo **Edit Cloudflare Workers** → **Continue to summary** → **Create Token**.
3. Copie o token. Ele aparece uma vez só.

**Anthropic** (para o resumo com IA; sem ela, a nuvem e os calendários funcionam igual):

1. Entre em **https://console.anthropic.com** → **API Keys** → **Create Key** e copie a chave.
2. Em **Billing**, coloque um pouco de crédito e, se quiser, um limite de gasto por mês.

Não cole essas chaves no código nem mande para ninguém.

## 2. Guarde as chaves no GitHub

No repositório, vá em **Settings → Secrets and variables → Actions → New repository secret** e crie:

| Nome | Valor |
|---|---|
| `CLOUDFLARE_API_TOKEN` | o token da Cloudflare |
| `ANTHROPIC_API_KEY` | a chave da Anthropic |

## 3. Coloque no ar

Em **Actions → Servidor do painel (Cloudflare) → Run workflow**. Em um ou dois minutos ele publica
o worker `painel-servidor` e testa. O resumo da execução mostra o endereço, que deve ser
`https://painel-servidor.jgg190310.workers.dev`. Depois disso, toda mudança nesta pasta que chegar
na branch principal é publicada sozinha.

Pelo terminal, se preferir (precisa do Node 22): dentro de `painel/servidor/`, rode `npm install`,
`npx wrangler login`, `npx wrangler deploy` e `npx wrangler secret put ANTHROPIC_API_KEY`.

Pronto. No painel: **Ajustes → Nuvem e outros aparelhos → Ligar a nuvem**. Guarde o código que
aparece e use ele para entrar no outro aparelho.

## Bom saber

- **Quanto custa:** a Cloudflare é grátis neste tamanho. Cada resumo da IA custa até uns
  US$ 0,04. O painel pede um por dia (e de novo quando os números mudam, no máximo a cada 3 horas, ou
  quando você toca em Atualizar). O servidor aceita até 12 resumos por conta e 60 no total por dia;
  dá para mudar em `wrangler.toml` (`IA_LIMITE_CONTA` e `IA_LIMITE_DIA`).
- **Se o modelo estiver indisponível,** a Anthropic pode responder com um modelo reserva
  (opção `fallbacks: 'default'`), para o resumo não falhar. O painel continua com o resumo por
  regras quando a IA não responde.
- **O que vai para a IA:** os números do mês, as entradas e saídas dos próximos dias com o primeiro
  nome dos hóspedes, os alertas e as tarefas. Telefone, observações, Pix e o código da conta não vão.
  Dá para desligar em Ajustes → Resumo do dia com IA.
- **Perdeu o código?** Ele não fica no servidor. Enquanto um aparelho estiver ligado, veja em
  Ajustes → Ver o código. Sem código e sem aparelho, os dados da nuvem não têm como ser abertos.
- **Outro endereço:** se o worker ficar com outro nome ou conta, troque `SERVIDOR_PADRAO` em
  `painel/painel.js` e `ORIGENS` em `wrangler.toml` (o endereço do site do painel).

## Testar no computador

```
npm install
npx wrangler dev --var "ORIGENS:http://localhost:8000" --var "ANTHROPIC_API_KEY:sua-chave"
```

Abra o painel em `http://localhost:8000/painel/` (por exemplo com `python3 -m http.server 8000` na raiz
do repositório) e, no console do navegador, rode
`localStorage.setItem('painel:servidor', 'http://localhost:8787')` para ele usar o servidor local.
Para voltar ao servidor de verdade: `localStorage.removeItem('painel:servidor')`.
