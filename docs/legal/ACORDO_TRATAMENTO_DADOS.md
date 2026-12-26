# Acordo de Tratamento de Dados Pessoais

> **Rascunho para revisão jurídica.** Este texto foi escrito a partir do que o sistema faz hoje e
> conferido com o texto das leis citadas (LGPD, Marco Civil da Internet, Código de Defesa do
> Consumidor e Lei 14.063/2020, tiradas do acervo github.com/ctresb/leis). Ele não substitui a
> revisão de um advogado, que continua necessária antes de assinar. Os campos que só você pode
> preencher estão entre chaves `{...}`. As notas para você, que não entram no contrato, estão no
> fim do documento.

---

**ACORDO DE TRATAMENTO DE DADOS PESSOAIS**

Anexo ao Contrato de Licença de Uso do Sistema CorpoFit IA nº `{NÚMERO DO CONTRATO}`, celebrado entre:

- **CONTROLADORA:** `{RAZÃO SOCIAL DA ACADEMIA}`, inscrita no CNPJ sob o nº `{CNPJ}`, com sede em
  `{ENDEREÇO}`, neste ato representada por `{NOME E CARGO}`, doravante "Academia"; e
- **OPERADOR:** `{SEU NOME OU RAZÃO SOCIAL}`, inscrito no `{CPF/CNPJ}` sob o nº `{NÚMERO}`, com sede em
  `{ENDEREÇO}`, doravante "Operador".

Este Acordo é regido pela Lei nº 13.709/2018 (Lei Geral de Proteção de Dados Pessoais, "LGPD"), pela
Lei nº 12.965/2014 (Marco Civil da Internet) e pelas resoluções da Autoridade Nacional de Proteção de
Dados ("ANPD") aplicáveis.

---

## Cláusula 1. Partes e papéis

1.1. A Academia é a **controladora** dos dados pessoais tratados no sistema: é ela que decide quais
dados coleta de seus alunos e de sua equipe, para quais finalidades e por quanto tempo.

1.2. O Operador é o **operador** desses dados: fornece, hospeda e mantém o sistema CorpoFit IA
(painel da academia, aplicativo do aluno e do professor, e servidor) e trata os dados **em nome da
Academia e conforme as instruções dela**.

1.3. Cada parte cumpre as obrigações que a LGPD atribui ao seu papel. Cabe à Academia, como
controladora, definir a base legal de cada tratamento, informar os titulares e atender aos pedidos
deles, com o auxílio do Operador previsto na Cláusula 7.

## Cláusula 2. Objeto e finalidade

2.1. O Operador tratará os dados pessoais exclusivamente para prestar à Academia os serviços do
sistema, a saber:

a) cadastro e gestão de alunos, planos e mensalidades;
b) controle de acesso à academia (passe com QR e registro das entradas);
c) gestão da equipe (gerente, recepção e professores);
d) aplicativo do aluno, com registro de treinos, rotinas, evolução, peso e medidas;
e) montagem e acompanhamento de treinos pelos professores da Academia;
f) contrato da Academia com o aluno e registro do aceite;
g) assistente de treino com inteligência artificial ("Coach"), **somente se a Academia o contratar**;
h) geração do aplicativo com a marca da Academia (nome, logo e cores).

2.2. **Titulares:** alunos da Academia, os responsáveis pelos alunos menores de idade e membros da
equipe da Academia (gerentes, recepção e professores).

2.3. **Categorias de dados:**

| Titular | Dados |
|---|---|
| Aluno | nome, CPF (para identificar o aluno no contrato e no aceite), e-mail, telefone, plano, situação e histórico de mensalidades, registros de entrada na catraca, conta de acesso (e-mail e senha protegida por hash), treinos, rotinas, cargas e repetições, observações do próprio aluno, preferências do aplicativo, data de nascimento (opcional, só para saber se é menor de idade), o registro do aceite do contrato (versão, data e hora, nome, CPF, e-mail e telefone na hora do aceite, endereço IP, aparelho e versão do aplicativo), o histórico do contrato (quando cada versão foi publicada, mostrada e aceita, e quem da equipe abriu o comprovante ou mudou os dados do aluno) e o registro da decisão sobre os dados de saúde |
| Responsável pelo aluno menor | nome e e-mail informados pela Academia, e o nome e o vínculo (mãe, pai ou responsável legal) confirmados no aplicativo ao aceitar o contrato e decidir sobre os dados de saúde |
| Aluno, dados de saúde | peso corporal, medidas corporais, fotos de progresso, frequência cardíaca e outros dados de saúde que o aluno escolha sincronizar do celular, e limitações físicas ou lesões que o aluno informe ao Coach |
| Equipe | nome, e-mail, função na Academia e conta de acesso |
| Todos | registros técnicos de uso e segurança (logs), incluindo data, hora e endereço IP de acessos relevantes |

2.4. **Dados sensíveis (art. 11 da LGPD):** os dados de saúde listados acima são dados pessoais
sensíveis, tratados com base no consentimento específico e destacado do aluno (art. 11, I). O sistema
pede esse consentimento no aplicativo, em separado do contrato, permite recusá-lo sem perder o resto
do serviço e revogá-lo a qualquer momento em Ajustes (art. 8º, § 5º). Enquanto o aluno não autoriza,
o aplicativo deixa desligados o peso, as medidas, as fotos e a sincronização com os apps de saúde, e o
Coach não recebe dados de saúde. Cada decisão fica registrada com data, hora, IP, aparelho e quem
decidiu. A Academia continua responsável pela base legal e pelo texto que apresenta aos alunos.

2.5. **Dados de menores (art. 14 da LGPD):** ao cadastrar um aluno com menos de 18 anos, a Academia
informa a data de nascimento e o nome e o e-mail do responsável; o sistema não aceita o cadastro de
menor sem responsável. No aplicativo, o contrato e a decisão sobre os dados de saúde de um menor só
são aceitos com o responsável confirmando o próprio nome e o vínculo, e o comprovante mostra que foi o
responsável quem decidiu. Cabe à Academia conferir quem é o responsável e manter esses dados atualizados.

2.6. **Vedações:** o Operador não usará os dados para finalidade própria, não os venderá, não os
compartilhará com terceiros além dos suboperadores do Anexo II, não os usará para publicidade e não
os usará para treinar modelos de inteligência artificial.

2.7. **Duração:** enquanto vigorar o Contrato de Licença, e depois apenas pelo necessário ao
cumprimento da Cláusula 9.

## Cláusula 3. Instruções da Academia

3.1. Nos termos do art. 39 da LGPD, o Operador tratará os dados **somente** conforme as instruções
documentadas da Academia. São
instruções da Academia: este Acordo, o Contrato de Licença, as configurações que a Academia faz no
painel (como ativar ou não o Coach) e os pedidos escritos que ela enviar ao Operador.

3.2. Se a lei obrigar o Operador a tratar os dados de outra forma, ele avisará a Academia antes,
salvo se a própria lei proibir o aviso.

3.3. O Operador avisará a Academia imediatamente se considerar que uma instrução dela viola a LGPD.

## Cláusula 4. Confidencialidade

4.1. Somente pessoas autorizadas pelo Operador, sob dever de confidencialidade contratual ou legal,
terão acesso aos dados, e apenas na medida necessária à prestação do serviço, como suporte técnico,
correção de falhas e manutenção.

4.2. O Operador registrará as ações administrativas que fizer pelo sistema sobre os dados da
Academia (como exportar, apagar ou emitir comprovantes) e as informará à Academia quando ela pedir.
Acessos técnicos diretos ao banco de dados serão feitos apenas para suporte ou correção de falhas e
informados à Academia quando ela pedir.

4.3. Cada parte mantém o registro das operações de tratamento que realizar, como pede o art. 37 da
LGPD.

## Cláusula 5. Segurança (art. 46 da LGPD)

5.1. O Operador adotará medidas técnicas e administrativas aptas a proteger os dados contra acessos
não autorizados e contra situações acidentais ou ilícitas de destruição, perda, alteração ou
divulgação. As medidas em uso constam do **Anexo I**.

5.2. O Operador poderá trocar uma medida por outra de eficácia igual ou maior, sem reduzir o nível
de proteção.

## Cláusula 6. Suboperadores

6.1. A Academia autoriza o Operador a contratar os suboperadores listados no **Anexo II**.

6.2. Para incluir ou trocar um suboperador, o Operador avisará a Academia com pelo menos
30 (trinta) dias de antecedência. A Academia poderá se opor por motivo razoável ligado à proteção de dados;
se as partes não chegarem a um acordo, a Academia poderá encerrar o Contrato de Licença sem multa.

6.3. O Operador exigirá dos suboperadores obrigações de proteção de dados equivalentes às deste
Acordo e responde perante a Academia pelos atos deles, na forma da LGPD.

## Cláusula 7. Direitos dos titulares (art. 18 da LGPD)

7.1. O Operador auxiliará a Academia a atender os pedidos dos titulares, como confirmação, acesso,
correção, portabilidade e eliminação, fornecendo os dados ou executando a ação pedida em até
5 (cinco) dias úteis do pedido da Academia. O sistema já permite à Academia, sem depender do
Operador, consultar, corrigir e cancelar o cadastro de alunos pelo painel.

7.2. Se um titular fizer um pedido diretamente ao Operador, este o encaminhará à Academia em até
2 (dois) dias úteis e não o responderá por conta própria, salvo instrução da Academia.

## Cláusula 8. Incidentes de segurança (art. 48 da LGPD e Resolução CD/ANPD nº 15/2024)

8.1. O Operador avisará a Academia de qualquer incidente de segurança que possa trazer risco ou dano
relevante aos titulares **assim que tiver conhecimento dele, e em no máximo 24 horas**.

8.2. O aviso informará, na medida do que for conhecido: a natureza do incidente, os dados e os
titulares afetados, as medidas tomadas para conter e reverter o incidente, e um contato para
acompanhamento. O Operador complementará as informações conforme a investigação avançar.

8.3. O Operador colaborará com a Academia para que ela cumpra a comunicação à ANPD e aos titulares
exigida pelo art. 48 da LGPD, no prazo fixado pela ANPD (3 dias úteis, pela Resolução CD/ANPD
nº 15/2024), com as informações do § 1º daquele artigo.

## Cláusula 9. Fim do contrato: devolução e eliminação

9.1. Encerrado o Contrato de Licença, a Academia poderá pedir, em até 30 (trinta) dias, uma cópia dos
dados em formato estruturado e de uso comum (arquivo JSON com todos os registros da Academia e, se
ela pedir, os treinos das contas de seus alunos).

9.2. Passado esse prazo, ou antes se a Academia pedir, o Operador eliminará os dados da Academia de
seus sistemas em até 30 (trinta) dias, nos termos do art. 16 da LGPD, e enviará à Academia uma
declaração de eliminação com a data em que ela ocorreu.

9.3. Cópias de segurança mantidas pelos suboperadores (o histórico de restauração do banco de dados)
serão eliminadas no ciclo normal de retenção delas, hoje de 6 (seis) horas e em nenhum caso maior que
30 (trinta) dias, ficando protegidas e sem uso até lá.

9.4. O Operador poderá manter apenas o que a lei exigir, pelo prazo que ela exigir (art. 16, I, da
LGPD), em especial os registros de acesso a aplicações de internet, guardados sob sigilo por 6 (seis)
meses quando o Operador estiver constituído como pessoa jurídica (art. 15 da Lei nº 12.965/2014), e
o registro da própria eliminação.

9.5. A Academia escolhe, na eliminação, se as contas de aplicativo dos seus alunos são apagadas junto.
Não são apagadas as contas de quem também é aluno de outra academia atendida pelo Operador. Antes da
eliminação, o próprio aluno pode exportar os seus treinos pelo aplicativo.

## Cláusula 10. Auditoria

10.1. O Operador fornecerá à Academia as informações necessárias para demonstrar o cumprimento deste
Acordo e responderá a questionários de segurança razoáveis.

10.2. A Academia poderá, uma vez por ano ou após um incidente, auditar o cumprimento deste Acordo,
diretamente ou por auditor sob confidencialidade, com aviso prévio de 15 (quinze) dias, sem acesso aos
dados de outras academias e sem prejudicar a operação do sistema.

## Cláusula 11. Responsabilidade

11.1. As partes respondem nos termos dos arts. 42 a 45 da LGPD. Pelo art. 42, § 1º, I, o Operador
responde solidariamente pelos danos quando descumprir a LGPD ou não seguir as instruções lícitas da
Academia, e só se exime nas hipóteses do art. 43. Quem indenizar o titular tem direito de regresso
contra a outra parte, na medida da participação dela no dano (art. 42, § 4º).

11.2. O Operador responde pelos danos causados quando descumprir a LGPD ou as instruções lícitas da
Academia. A Academia responde pelas decisões que tomar como controladora, como a coleta de dados
sem base legal ou o uso dos dados para finalidade não informada ao titular.

11.3. Entre as partes, a responsabilidade de cada uma por danos diretos fica limitada ao valor total
pago pela Academia ao Operador nos 12 (doze) meses anteriores ao fato, exceto em caso de dolo ou culpa
grave. Esse limite vale só entre as partes: não reduz os direitos dos titulares nem afasta a
responsabilidade perante eles prevista nos arts. 42 a 45 da LGPD.

## Cláusula 12. Transferência internacional (arts. 33 a 36 da LGPD e Resolução CD/ANPD nº 19/2024)

12.1. Os suboperadores do Anexo II podem tratar os dados fora do Brasil, em especial nos Estados
Unidos. A Academia autoriza essa transferência para as finalidades deste Acordo.

12.2. A transferência se apoiará nas cláusulas-padrão contratuais aprovadas pela Resolução CD/ANPD
nº 19/2024, ou em outro mecanismo válido do art. 33 da LGPD, conforme o **Anexo III**.

12.3. A Academia informará aos titulares, em sua política de privacidade, que os dados podem ser
tratados fora do Brasil.

## Cláusula 13. Encarregado e comunicações

13.1. A Academia indica o seu encarregado pelo tratamento de dados (art. 41 da LGPD) e divulga o
contato dele aos alunos. Os pedidos dos titulares e os avisos de incidente seguem por escrito entre os
contatos abaixo, ou outros que uma parte informar à outra:

- Academia: `{NOME E E-MAIL DO ENCARREGADO DA ACADEMIA}`
- Operador: `{SEU E-MAIL PARA ASSUNTOS DE DADOS}`

## Cláusula 14. Disposições gerais

14.1. Em caso de conflito sobre proteção de dados entre este Acordo e o Contrato de Licença,
prevalece este Acordo.

14.2. Fica eleito o foro da comarca do domicílio do Operador, com renúncia a qualquer outro.

---

## Anexo I. Medidas de segurança

| Medida | Como é feita hoje |
|---|---|
| Criptografia em trânsito | todo o acesso ao painel, ao aplicativo e ao servidor é feito por HTTPS (TLS) |
| Criptografia em repouso | banco de dados e arquivos hospedados em provedores que criptografam os dados armazenados |
| Senhas | guardadas apenas como hash; nunca em texto |
| Acesso por função | o painel separa gerente, recepção e professor; cada função vê só o que precisa |
| Separação entre academias | cada academia só acessa os próprios alunos, equipe e registros |
| Privacidade do aluno diante do professor | o professor monta e acompanha treinos, mas não vê fotos, notas pessoais nem alimentação do aluno |
| Sessões | assinadas e com prazo de validade |
| Registros (logs) | ações administrativas relevantes ficam registradas, como cadastro de aluno, mudança de equipe, mudança de contrato e emissão de comprovante de aceite |
| Proteção contra abuso | limite de tentativas de login e de uso das rotas sensíveis |
| Segredos | chaves e senhas do sistema ficam em variáveis de ambiente do provedor, fora do código |
| Cópias de segurança | histórico de restauração do banco de dados (Neon), que permite voltar o banco a um momento anterior; retenção de 6 horas no plano atual, nunca mais de 30 dias |
| Dados de saúde | consentimento à parte no aplicativo, revogável em Ajustes; sem ele, o peso, as medidas, as fotos e os apps de saúde ficam desligados e o Coach não recebe esses dados |
| Menores de idade | cadastro exige o responsável; o contrato e o consentimento de saúde de um menor só são aceitos com o responsável identificado no aplicativo |
| Fim do contrato | exportação de todos os dados da Academia em JSON e eliminação completa (cadastro, alunos, mensalidades, entradas, planos, aparelhos, contrato, aceites, logo e APKs), pelo painel do Operador, com registro da ação |
| Prova do aceite do contrato | data e hora, versão, impressão digital (SHA-256) do texto, endereço IP, aparelho e versão do aplicativo, guardados sem acesso pelo aplicativo |
| Atualizações | dependências e sistema atualizados com correções de segurança |

## Anexo II. Suboperadores autorizados

| Suboperador | Para que | Dados | País | Salvaguarda |
|---|---|---|---|---|
| Vercel Inc. | hospedagem do servidor, do painel e do aplicativo web; armazenamento de arquivos (Vercel Blob) | todos os dados listados na Cláusula 2 | Estados Unidos (servidor na região iad1, Washington, D.C.) | acordo de tratamento de dados da Vercel e cláusulas do Anexo III |
| Neon, Inc. | banco de dados (PostgreSQL) | todos os dados listados na Cláusula 2 | Estados Unidos (região us-east-2, Ohio, na Amazon Web Services) | acordo de tratamento de dados da Neon e cláusulas do Anexo III |
| Anthropic, PBC | inteligência artificial do Coach, **somente para academias que contratarem o Coach** | o que o aluno escreve ao Coach e os dados de treino e de perfil necessários à resposta, como objetivos, treinos, peso e limitações | Estados Unidos | termos comerciais e acordo de tratamento de dados da Anthropic e cláusulas do Anexo III |
| GitHub, Inc. | geração do aplicativo da Academia | apenas nome, logo e cores da Academia; **nenhum dado de aluno ou de equipe** | Estados Unidos | não se aplica a dados de titulares |

## Anexo III. Transferência internacional

A transferência para os suboperadores do Anexo II se apoia no art. 33, II, "b", da LGPD
(cláusulas-padrão contratuais). Integram este Anexo, sem alteração, as cláusulas-padrão contratuais
publicadas pela ANPD no Anexo II da Resolução CD/ANPD nº 19/2024, tendo o Operador como exportador e
cada suboperador como importador, ou o instrumento equivalente que o suboperador oferecer e que a
ANPD reconheça.

`{ANEXAR AQUI O TEXTO OFICIAL DAS CLÁUSULAS-PADRÃO, COPIADO DO SITE DA ANPD.}`

---

**Assinaturas**

Academia (Controladora): ______________________________  Data: ___/___/______

Operador: ______________________________  Data: ___/___/______

---
---

## Notas para você (não fazem parte do contrato)

### O que só você pode preencher
1. Os seus dados e os da academia na identificação das partes, o número do contrato e as assinaturas.
2. O contato do encarregado da academia e o seu e-mail para assuntos de dados (Cláusula 13).
3. O texto oficial das cláusulas-padrão da ANPD no Anexo III. Ele está no Anexo II da Resolução
   CD/ANPD nº 19/2024, no site da ANPD. As resoluções da ANPD não estão no acervo
   github.com/ctresb/leis, então os números citados delas (prazo de 3 dias úteis da Resolução
   15/2024 e as cláusulas-padrão da 19/2024) devem ser conferidos no site oficial.

### O que conferir antes de vender
4. **Revisão de um advogado.** Os prazos e o limite de responsabilidade (11.3) foram preenchidos com
   valores comuns no mercado, mas são escolhas comerciais suas.
5. **Acordos dos fornecedores.** Vercel, Neon e Anthropic publicam acordos de tratamento de dados.
   Confirme que valem para o seu plano. O servidor está na região iad1 da Vercel (Washington, D.C.)
   e o banco na região us-east-2 da Neon (Ohio), que guarda 6 horas de histórico de restauração. Se
   mudar de plano ou de região, atualize o Anexo II e a Cláusula 9.3.
6. **Você como pessoa física ou empresa.** Se você vender como empresa (CNPJ), o art. 15 do Marco
   Civil obriga a guardar os registros de acesso por 6 meses. O sistema já registra as ações
   importantes; confirme com o advogado se isso basta.

### O que o sistema já cumpre
- Exportar e apagar uma academia inteira (Cláusula 9): botões no super-admin, com a academia pausada e
  o endereço dela digitado para confirmar.
- Corrigir e cancelar alunos pelo painel (Cláusula 7).
- Separar academias, funções e o que o professor vê (Anexo I).
- Prova do aceite do contrato com data, versão, impressão digital do texto, IP e aparelho.

### Pontos do contrato da academia com o aluno (Código de Defesa do Consumidor)
- **Letra legível e destaque (art. 54, §§ 3º e 4º):** contrato de adesão precisa de letra de pelo
  menos corpo 12, e as cláusulas que limitam direitos do aluno (multa, fidelidade, cancelamento)
  precisam de destaque. O aplicativo mostra o contrato em letra grande e deixa destacar trechos
  escritos entre dois asteriscos, `**assim**`.
- **Direito de arrependimento (art. 49):** quando o aluno contrata fora da academia, como pelo
  aplicativo ou pelo site, ele pode desistir em 7 dias e receber de volta o que pagou. O contrato da
  academia deve prever isso.

### Sobre a assinatura do contrato pelo aluno
- A Lei 14.063/2020 classifica as assinaturas eletrônicas, mas trata das interações com o poder
  público, de atos de pessoas jurídicas e de questões de saúde (art. 1º). Entre particulares, como
  academia e aluno, o aceite eletrônico vale pela liberdade de forma dos contratos e pela Medida
  Provisória 2.200-2/2001 (art. 10, § 2º), que aceita outros meios de provar autoria e integridade.
  A prova que o sistema guarda serve a isso.

### Dados sensíveis e menores
- **Saúde (art. 11 da LGPD):** o aplicativo já pede o consentimento à parte, deixa recusar e revogar,
  e desliga o que depende dele. O texto do pedido está no aplicativo (Dados de saúde); se o advogado
  quiser outra redação, ela fica em `frontend/src/components/HealthChoice.jsx`.
- **Crianças e adolescentes (art. 14 da LGPD):** o painel exige o responsável para quem tem menos de
  18 anos, e o aplicativo só aceita o contrato e a escolha de saúde com o responsável identificado.
  A confirmação acontece no aparelho do aluno; o sistema não confere documentos. Para crianças
  pequenas, a academia pode preferir colher também a assinatura do responsável no balcão.
- **Avisos:** o sistema não envia e-mail ao responsável. Se o advogado pedir um aviso por e-mail a
  cada aceite, isso precisa de um serviço de e-mail, que ainda não está ligado.
