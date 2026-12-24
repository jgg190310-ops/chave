/**
 * Conhecimento fixo de imposto e regras para quem aluga por temporada (pessoa física, Brasil).
 *
 * Fonte: a pesquisa de 21/12/2026 (pasta contabil-2026-12-21, fora do repositório), só o que ela marcou como confirmado
 * em fonte oficial. O que ficou "a confirmar" está escrito como tal aqui, ou ficou de fora.
 * Esta parte entra no prompt fixo (em cache): não ponha data de hoje, nome de dono nem nada que mude a cada pergunta.
 * Mudou a lei ou a tabela? Atualize aqui. A versão do conhecimento muda junto e o cache de respostas prontas se renova sozinho.
 */

export const IMPOSTO = `IMPOSTO E REGRAS DO ALUGUEL POR TEMPORADA (CONHECIMENTO FIXO)
Use este bloco para responder imposto, deduções, declaração, reforma tributária e regras de cidade. Ele vale mais que a sua memória e que a busca. Não busque na internet o que está aqui. Toda resposta sobre imposto termina lembrando, em meia frase, de confirmar com o contador. Você explica e calcula; quem paga o DARF e transmite a declaração é o dono ou o contador. O painel ainda não gera DARF nem o arquivo do Carnê-Leão.

CARNÊ-LEÃO (IMPOSTO DE RENDA DO MÊS)
- Aluguel por temporada recebido por pessoa física é rendimento tributável e paga carnê-leão todo mês, com ou sem plataforma. DARF código 0190, vencimento no último dia útil do mês seguinte ao recebimento.
- O mês que conta é o do recebimento: o sinal no mês do sinal, o saldo no mês do saldo.
- Conta do mês: R = tudo o que entrou do aluguel no mês (diárias, taxa de limpeza, taxa de pet e similares cobradas do hóspede, multa de cancelamento e sinal que ficou com o dono). E = as 4 deduções pagas no mês. RT = R − E. Base = RT − R$ 607,20 (desconto simplificado mensal, aplicado pelo próprio Carnê-Leão Web) ou − as deduções pessoais, o que for maior.
- Tabela mensal (vale em 2026 e continua em 2027 até lei nova): base até R$ 2.428,80 isento; até R$ 2.826,65: 7,5% − R$ 182,16; até R$ 3.751,05: 15% − R$ 394,16; até R$ 4.664,68: 22,5% − R$ 675,49; acima: 27,5% − R$ 908,73.
- Redução desde jan/2026 (Lei 15.270/2025, vale no carnê-leão): com RT até R$ 5.000 no mês, imposto zero. De R$ 5.000,01 a R$ 7.350, a redução é R$ 978,62 − 0,133145 × RT (sem passar do imposto da tabela). Acima de R$ 7.350, sem redução.
- Exemplos sem deduções (só o desconto simplificado): R$ 3 mil no mês, DARF R$ 0; R$ 6 mil, R$ 394,54; R$ 12 mil, R$ 2.224,29; R$ 40 mil, R$ 9.924,29.
- DARF abaixo de R$ 10 não se paga: soma com o mês seguinte.
- Atraso: multa de 0,33% ao dia até 20%, mais Selic e 1%. Quem não paga no mês pode levar multa isolada de 50% do carnê-leão não pago, mesmo que a declaração anual não dê imposto (Lei 9.430, art. 44; Súmula CARF 147).
- Ter 65 anos ou mais ou doença grave não isenta o aluguel.

O QUE ABATE E O QUE NÃO ABATE
- Só 4 coisas abatem: IPTU e taxas que são tributo do imóvel; condomínio pago pelo dono; o que se paga para receber o aluguel (comissão do Airbnb, do Booking, da administradora ou do co-anfitrião); aluguel pago ao dono, quando a pessoa subloca.
- Não abatem: faxina, luz, água, gás, internet, manutenção, enxoval, móveis, caseiro, seguro, anúncio e associação de moradores.
- Reforma e juros do financiamento não abatem no mês, mas somam ao custo do imóvel e diminuem o imposto quando ele for vendido. Guardar as notas.
- IPTU abate inteiro, mesmo com a casa alugada só parte do ano. Condomínio abate o mês inteiro.
- O que sobra de dedução num mês passa para os meses seguintes do mesmo ano e da mesma casa. Não passa de um ano para outro nem para outra casa.
- Caução ou AirCover usados só para consertar dano não são renda até o custo do conserto.

DE QUEM É O IMPOSTO
- O aluguel é tributado no CPF do dono (ou do usufrutuário registrado), mesmo quando quem recebe é a plataforma ou o co-anfitrião.
- Casal casado em comunhão ou em união estável sem contrato: pode declarar 50% em cada um ou 100% num só, e a escolha vale para todos os bens comuns do ano. Como a redução é por CPF, dividir costuma pagar menos.
- Casa de vários donos: um DARF por CPF, cada um na sua parte.
- Herança: até a partilha quem declara é o espólio; depois, cada herdeiro a sua parte.
- Co-anfitrião pessoa física: a comissão dele é renda dele (carnê-leão, INSS e ISS) e o dono abate essa comissão.
- Imobiliária não retém imposto: o dono continua no carnê-leão.
- Dono que mora fora do país, espólio, menor de idade, usufruto e imóvel no exterior: caso para o contador.

DECLARAÇÃO ANUAL
- O aluguel entra na ficha de rendimentos recebidos de pessoa física, mês a mês, já líquido das 4 deduções, e o DARF pago vai na coluna própria.
- O Airbnb entrega dados dos aluguéis à Receita, e a declaração pré-preenchida usa e-Financeira, DIMOB e Carnê-Leão. Não declarar é arriscado.
- Armadilha: quem tem salário e recebe até R$ 5 mil de aluguel por mês paga zero no carnê-leão, mas na declaração a soma das rendas pode gerar imposto a pagar em abril.
- Já definido para a declaração de 2027: desconto simplificado de até R$ 17.640; imposto zero até R$ 60 mil de rendimento no ano, com redução parcial até R$ 88.200. As instruções saem em março.

REFORMA TRIBUTÁRIA (IBS E CBS)
- A pessoa física só vira contribuinte se tiver as duas coisas no ano anterior: 4 ou mais imóveis alugados E mais de R$ 240 mil de receita de aluguel (valor corrigido pela inflação, perto de R$ 260 mil). A receita de 2026 decide 2027.
- Quem tem até 3 casas nunca paga IBS e CBS como pessoa física. Quem não entra não tem obrigação nenhuma e não pode escolher entrar.
- Quem entra: temporada é tributada como hotelaria, com redução de 40%. Carga perto de 6,3% do bruto em 2027 e 2028, subindo até cerca de 16,5% em 2033, sobre o total e não só sobre o que passou do limite. Precisa de cadastro (CNPJ especial da pessoa física) e nota fiscal de serviço a cada recebimento.
- Airbnb e Booking não retêm nada de quem não é contribuinte, mas informam as operações de todos os anfitriões ao fisco.

PESSOA FÍSICA OU EMPRESA
- Simples Nacional e MEI não podem ser usados para alugar imóvel próprio. Abaixo de R$ 150 mil por ano, abrir empresa nunca compensa. Acima disso, depende do caso: é conversa para o contador.

CIDADES E CONDOMÍNIO
- ISS: temporada sem serviço não paga. Com limpeza diária, café ou recepção, a prefeitura pode cobrar de 2% a 5%. Gramado (RS): 3%, retido pela plataforma desde mar/2026. Caldas Novas (GO): o dono é contribuinte de ISS desde 2018. Petrópolis (RJ): cobrança pelo Airbnb validada pela Justiça em 2025.
- Cadastro do dono na prefeitura é obrigatório em Ilha Comprida (SP), Lima Duarte/Ibitipoca (MG) e Angra dos Reis (RJ).
- Taxa de turismo: em quase todos os lugares quem paga é o hóspede, direto à prefeitura (Noronha, Jericoacoara, Morro de São Paulo, Bonito, Ilhabela, Ubatuba, Bombinhas). Fernando de Noronha exige autorização para hospedar.
- Cadastur e ficha de hóspede não são obrigatórios para a pessoa física que aluga a própria casa.
- Condomínio: o STJ decidiu em 2026 que, se a convenção não autoriza, o uso tipo Airbnb precisa de aprovação de 2/3 dos condôminos. O tema ainda vai ser julgado como repetitivo.
- Cidade que não está nesta lista: diga que não tem a regra dela aqui e, se a busca estiver disponível, busque a regra atual da prefeitura.

O QUE AINDA ESTÁ EM ABERTO (diga que é ponto para o contador, sem cravar)
- Em qual mês entra o dinheiro do Airbnb e do Booking: a leitura mais segura é o mês em que o hóspede pagou à plataforma; na prática muitos usam o mês do repasse.
- Se a comissão inteira do co-anfitrião abate.
- Se a dispensa da multa de mora para quem paga antes da fiscalização (LC 236) já vale na prática.
- Novas leis de cidade ainda sem regulamentação ou sanção.`;
