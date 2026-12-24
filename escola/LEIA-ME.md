# Escola Chave dentro do painel

O curso do João (cópia de `~/chave/escola-chave-joao`) mora em `painelchave.com.br/escola/`. Ele vale R$ 96,50 e vem de brinde para quem assina o Chave, inclusive nos 15 dias grátis.

## Quem vê o quê (`acesso.js`)

| Situação | O que aparece |
|---|---|
| Liberação válida (assinante ou nos 15 dias grátis) | o curso inteiro: 6 cursos, 29 aulas, 15 ferramentas, provas e certificado |
| Exemplo do painel (`#exemplo`) | amostra: a abertura e a aula 1.1. O resto mostra o aviso do brinde |
| Versão de teste (`/escola/?teste`, o link do menu do `/teste/`) | a mesma amostra, com "Voltar ao teste" |
| Sem conta neste aparelho | a tela do brinde: vale R$ 96,50, a pilha de valor e o botão de ouro "Começar 15 dias grátis" para `chavetemporada.com.br/comecar/`, mais "Já assino: entrar no painel" |
| Conta sem pagar (o painel está no aparelho, sem liberação) | a mesma tela, mas o botão leva para o próprio painel, onde a pessoa libera. Sem "Já assino" |
| Assinatura que parece vencida | "Abra o painel para atualizar a sua assinatura. O curso volta na hora, com o seu progresso." e o botão "Abrir o painel" (o painel troca o código sozinho quando a mensalidade caiu) |

A escola lê o estado do painel no mesmo aparelho (mesmo endereço) e **sempre confere a assinatura do código de liberação** (`codigoVale`, a mesma conta do painel). Um valor gravado à mão no aparelho não abre o curso. As chaves públicas (`LIC_PUBS`) estão copiadas em `acesso.js` e no `painel.js`: **mudou lá, mude aqui.** O teste `escola.mjs` compara as duas listas e falha se forem diferentes.

A trava é do navegador: o site é estático. Os textos (`conteudo.js`, com o gabarito das provas) e as imagens podem ser baixados por quem souber o endereço. Os vídeos ficam fora do git (veja "Vídeos").

## Progresso na conta

- A escola grava o progresso em `painel:escola` (`de: 'escola'`) **junto com a versão do painel em que se baseou** (`base`). O painel junta as duas coisas com o que ele tem (mescla de três vias, a mesma da conta) e manda para a conta. Assim uma escola parada há horas (aba esquecida, página guardada pelo botão de voltar do iPhone) não apaga a aula que veio de outro aparelho depois.
- Antes de gravar, e sempre que a página volta para a frente (`pageshow`, `visibilitychange`, `focus`, `storage`), a escola relê o que o painel deixou e junta antes de deixar a pessoa mexer.
- O que vem da conta o painel devolve em `painel:escola` (`de: 'painel'`), e a escola mostra. Com uma aula aberta, ela só repinta o botão e as tarefas (o vídeo não para).
- **Sem painel aberto neste aparelho** (a pessoa entra direto pela escola, por favorito ou atalho): depois de gravar, a escola pergunta pelo `BroadcastChannel` se há painel aberto. Se ninguém responde, ela abre o painel escondido (`/?sinc-escola`, num iframe invisível), que pega o progresso, sincroniza com a conta e avisa que terminou. Ele não desenha nada. Se depois uma aba velha do painel volta (botão de voltar, aba congelada no celular), ela recarrega (`painel:escola:sinc`).
- Fica só no aparelho: o ponto do vídeo, a velocidade, a legenda (`painel:escola:aparelho`) e as fotos das ferramentas (IndexedDB `escola`, uma chave por painel: `painel:fotos:<pid>`).
- Sair da conta e "Apagar tudo e começar do zero" apagam do aparelho o progresso e o banco `escola` (fotos). O progresso volta da conta quando a pessoa entra de novo; as fotos, não (nunca saíram do aparelho).
- A amostra guarda à parte (`painel:escola:amostra`, fotos em `painel:fotos:amostra`) e nunca vai para a conta.

## Certificado

O nome vem do perfil do painel (Ajustes, Você). A pessoa pode trocar o nome só no certificado. O botão "Baixar o certificado" gera o PNG no aparelho.

## Abrir no painel

As ferramentas que têm tela no painel levam direto para ela: `#ajustes/epocas`, `#ajustes/mensagens`, `#ajustes/taxas`, `#ajustes/imoveis`, `#reservas`, `#assistente`. O painel abre a aba e rola até o bloco.

## Vídeos

H.264, altura 720, `+faststart`, até 8 MB cada (`midia/*.mp4`, 49 MB os sete), com os pôsteres `midia/*.webp` (estes vão no git).

**Os `.mp4` NÃO estão no git** (`.gitignore`): o repositório do painel é público e o curso é do João. Os comprimidos ficam na pasta `midia/` de quem trabalha; os originais, maiores, em `~/chave/escola-chave-joao/midia`, e saem de novo com o comando abaixo. Antes de publicar, alguém decide onde eles moram:

1. **No próprio site (GitHub Pages), públicos.** Mais simples: `git add -f escola/midia/*.mp4` e commit. Quem souber o endereço baixa, e eles ficam no histórico público do git para sempre. O GitHub Pages aguenta uns 100 GB por mês (umas 1.800 vezes o curso inteiro).
2. **No servidor do painel, só para quem assina.** Os vídeos vão para um bucket R2 e o Worker entrega um endereço que vale poucos minutos depois de conferir o código de liberação (pid + código). Na escola, só muda `VIDEOS` em `acesso.js`. Precisa criar o bucket, subir os vídeos e publicar a rota nova do servidor.

Enquanto nenhum dos dois acontece, o painel publicado mostra a aula com o pôster, a transcrição e o resumo, e o tocador avisa que o vídeo não abriu.

Para trocar um vídeo: comprimir com duas passadas (`-vf scale=-2:720 -c:v libx264 -preset slow -profile:v high -pix_fmt yuv420p -c:a aac -b:a 64k -movflags +faststart`) e subir o `?v=` em `index.html` se o nome mudar.

No iPhone, a tela cheia é a do aparelho: a legenda vai junto no vídeo como faixa de texto (captions, feita da própria legenda do `midia.js`) e a pergunta do meio sai da tela cheia antes de aparecer.

## Peso

O Início baixa só a foto da tarde (`hero/tarde.webp`, 108 KB). A casa viva (WebGL) baixa as outras três (`dia`, `noite`, `mapa`) só depois que a página carregou, e não liga com economia de dados ou rede 2G/3G. Enquanto a escola descobre quem é, aparece a moldura da página (nada de tela preta).

## Teste

`~/chave/testes/escola.mjs PAINEL SERVIDOR SAIDA [GERADOR_TESTE.json]` (sem pagar vê o aviso, conta sem pagar libera no painel, vencida pede para abrir o painel, passe forjado não abre, `LIC_PUBS` iguais, exemplo e teste veem a amostra, quem paga vê tudo, vídeo toca, pergunta e legenda na tela cheia do iPhone, certificado com o nome, progresso em outro aparelho da mesma conta, escola parada não apaga nada, aparelho que só usa a escola leva o progresso sozinho, fotos por conta e apagadas ao sair, painel claro mesmo com o aparelho no modo escuro).
