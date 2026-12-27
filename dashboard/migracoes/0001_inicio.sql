-- Banco do dashboard interno da Chave (D1 "chave-dados"). Só eventos, contagens e situação de pagamento.
-- Nunca entram aqui: senha, dados de cartão, nada dos hóspedes (nome, documento, telefone, datas de estadia), IP.
CREATE TABLE eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  em INTEGER NOT NULL,              -- quando (ms)
  dia TEXT NOT NULL,                -- dia em Brasília, AAAA-MM-DD
  nome TEXT NOT NULL,               -- veja a lista em coleta/eventos.js
  conta TEXT NOT NULL DEFAULT '',   -- número da conta (hash do e-mail), nos eventos do painel e de vendas
  visitante TEXT NOT NULL DEFAULT '', -- número anônimo que muda todo dia, só nos eventos do site
  entrada INTEGER NOT NULL DEFAULT 0, -- 1 na primeira página de cada visita
  pagina TEXT NOT NULL DEFAULT '',
  alvo TEXT NOT NULL DEFAULT '',    -- qual botão, qual etapa do checkout
  origem TEXT NOT NULL DEFAULT '',  -- instagram, anuncio, olx, whatsapp, google, facebook, indicacao, direto, outros
  campanha TEXT NOT NULL DEFAULT '',
  conteudo TEXT NOT NULL DEFAULT '',
  cidade TEXT NOT NULL DEFAULT '',
  aparelho TEXT NOT NULL DEFAULT '', -- celular ou computador
  n INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX eventos_nome_dia ON eventos (nome, dia);
CREATE INDEX eventos_visitante ON eventos (visitante, dia) WHERE visitante <> '';
CREATE INDEX eventos_conta ON eventos (conta) WHERE conta <> '';

CREATE TABLE clientes (
  conta TEXT PRIMARY KEY,
  painel TEXT NOT NULL DEFAULT '',
  nome TEXT NOT NULL DEFAULT '',     -- nome, e-mail e WhatsApp: só de quem aceitou os termos que falam disso
  email TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  origem TEXT NOT NULL DEFAULT '',
  campanha TEXT NOT NULL DEFAULT '',
  casas INTEGER,                     -- NULL: o painel ainda não contou
  calendarios INTEGER,
  reservas INTEGER,
  cadastro_em INTEGER,
  primeira_casa_em INTEGER,
  primeiro_calendario_em INTEGER,
  ultimo_acesso INTEGER,
  interno INTEGER NOT NULL DEFAULT 0 -- 1: João, sócio ou teste; fica fora de todas as contas
);
CREATE INDEX clientes_painel ON clientes (painel) WHERE painel <> '';

CREATE TABLE uso (                   -- quantas vezes cada conta abriu cada ferramenta, por dia
  dia TEXT NOT NULL, conta TEXT NOT NULL, ferramenta TEXT NOT NULL, n INTEGER NOT NULL,
  PRIMARY KEY (dia, conta, ferramenta)
) WITHOUT ROWID;

CREATE TABLE assinaturas (
  id TEXT PRIMARY KEY,               -- número no Mercado Pago
  ref TEXT NOT NULL DEFAULT '',      -- número da assinatura no servidor do painel
  plano_mp TEXT NOT NULL DEFAULT '',
  conta TEXT NOT NULL DEFAULT '',
  valor REAL NOT NULL,
  situacao TEXT NOT NULL,            -- authorized, paused, cancelled, pending (as palavras do Mercado Pago)
  criada_em INTEGER NOT NULL,
  primeira_cobranca TEXT NOT NULL DEFAULT '', -- dia combinado da 1ª cobrança
  proxima TEXT NOT NULL DEFAULT '',
  cancelada_em INTEGER
);
CREATE INDEX assinaturas_ref ON assinaturas (ref) WHERE ref <> '';
CREATE INDEX assinaturas_conta ON assinaturas (conta) WHERE conta <> '';

CREATE TABLE ligacoes (              -- o que o servidor do painel sabe e o Mercado Pago não: de qual conta é cada assinatura
  ref TEXT PRIMARY KEY, conta TEXT NOT NULL, plano_mp TEXT NOT NULL DEFAULT ''
) WITHOUT ROWID;

CREATE TABLE pagamentos (
  id TEXT PRIMARY KEY,
  assinatura TEXT NOT NULL DEFAULT '',
  valor REAL NOT NULL,
  devolvido REAL NOT NULL DEFAULT 0,
  situacao TEXT NOT NULL,            -- approved, rejected, refunded, charged_back, pending...
  motivo TEXT NOT NULL DEFAULT '',
  criado_em INTEGER NOT NULL,
  aprovado_em INTEGER,
  mudou_em INTEGER NOT NULL
);
CREATE INDEX pagamentos_assinatura ON pagamentos (assinatura);

CREATE TABLE fontes (                -- a hora da última atualização de cada fonte
  nome TEXT PRIMARY KEY, ok_em INTEGER, erro_em INTEGER, erro TEXT NOT NULL DEFAULT '', marca TEXT NOT NULL DEFAULT ''
) WITHOUT ROWID;

CREATE TABLE sal (dia TEXT PRIMARY KEY, valor TEXT NOT NULL) WITHOUT ROWID; -- some todo dia: sem ele, ninguém refaz o número do visitante
