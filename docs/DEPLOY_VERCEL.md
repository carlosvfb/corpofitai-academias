# Deploy na Vercel com banco Neon

São **dois projetos na Vercel**, saídos do mesmo repositório, e **um banco no Neon**:

| Projeto Vercel | Root Directory | O que publica |
| --- | --- | --- |
| **API + app do aluno** | `.` (raiz do repositório) | `api/` (função Node, dados no Neon) e `frontend/` (o app web do aluno), pelo `vercel.json` da raiz |
| **Painel das academias** | `painel` | O Next.js de `/login/admin` e `/login/academias`. Fala com a API pelo servidor e guarda os APKs no Vercel Blob |

```
navegador do aluno ──► projeto API + app ──► Neon (tabela "KvFile")
navegador da academia ─► projeto Painel ──► projeto API (API_URL)
                                    └──────► Vercel Blob privado (APKs)
```

## 1. Banco no Neon (antes do primeiro deploy)

1. Crie um projeto no [Neon](https://console.neon.tech). A região pode ser a mesma da função na Vercel (por exemplo, `aws-us-east-1` com a região `iad1`).
2. Abra o **SQL Editor** e rode, **nesta ordem**, o conteúdo de cada arquivo:
   1. [`api/db/migrations/001_kv_storage.sql`](../api/db/migrations/001_kv_storage.sql): a tabela `"KvFile"`, onde ficam os dados.
   2. [`api/db/migrations/002_kv_path_search.sql`](../api/db/migrations/002_kv_path_search.sql): o índice que acha os arquivos de cada aluno.

   Os dois podem ser rodados de novo sem estrago. Para conferir:
   ```sql
   SELECT version, "appliedAt" FROM "SchemaMigration" ORDER BY version;
   ```
3. Em **Connect**, copie a string de conexão **pooled** (o host tem `-pooler`). Ela vira o `DATABASE_URL`.

> Como os dados ficam guardados: a API é o openGym de sempre, que grava arquivos (`db.json`, `state-<id>.json`...). No modo Vercel cada arquivo é uma linha de `"KvFile"`, e cada gravação confere a revisão (`rev`). Se duas requisições gravarem a mesma linha ao mesmo tempo, a segunda refaz o trabalho com os dados novos. Nada é perdido. A academia, os alunos, as mensalidades e os APKs registrados ficam em `db.json`.

## 2. Projeto "API + app do aluno"

1. Na Vercel: **Add New > Project**, importe o repositório e deixe o **Root Directory na raiz**. O `vercel.json` já define os dois serviços (`web` e `api`) e as rotas (`/api/*` vai para a API, o resto para o app).
2. Em **Settings > Environment Variables** (Production e Preview), siga [`api/.env.vercel.example`](../api/.env.vercel.example):

   | Variável | Valor |
   | --- | --- |
   | `DATABASE_URL` | a string pooled do Neon |
   | `APP_SECRET` | 32+ caracteres aleatórios: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
   | `CRON_SECRET` | 16+ caracteres aleatórios (protege `/api/cron/tick`) |
   | `ADMIN_UIDS` | deixe vazio no primeiro deploy (passo 3) |
   | `FIRST_USER_ADMIN` | `1` só no primeiro deploy, se preferir esse caminho (passo 3) |

3. **Deploy.** Depois, abra `https://SEU-PROJETO.vercel.app/api/health`. A resposta esperada é `{"ok":true,...}`.

**Agendamento:** o `vercel.json` traz o schedule `api-tick`, que chama `GET /api/cron/tick` a cada 15 minutos para os lembretes de treino, as revisões do Coach e a limpeza do log. A Vercel manda o `CRON_SECRET` sozinha. No plano Hobby a hora exata varia em até 15 minutos.

## 3. O primeiro super-admin

Escolha **um** dos caminhos:

- **A. `FIRST_USER_ADMIN=1`**: com ele ligado e o banco vazio, o primeiro cadastro vira admin.
  1. Cadastre-se no app (`https://SEU-PROJETO.vercel.app`, "Criar conta" com e-mail e senha).
  2. Remova a variável e faça um redeploy.
- **B. `ADMIN_UIDS`**:
  1. Cadastre-se no app.
  2. Pegue o id do seu perfil no SQL Editor do Neon:
     ```sql
     SELECT u->>'id' AS id, u->>'name' AS nome, u->>'email' AS email
     FROM "KvFile", jsonb_array_elements(content::jsonb->'users') AS u
     WHERE path = 'db.json';
     ```
  3. Coloque o id em `ADMIN_UIDS` (vários: separados por vírgula) e faça um redeploy.

## 4. Projeto "Painel das academias"

1. **Add New > Project** com o **mesmo repositório**. Em **Root Directory** escolha `painel`; o framework é detectado como Next.js.
2. Variável `API_URL`: a URL de produção do projeto da API, sem barra no fim (ex.: `https://corpofitai-academias.vercel.app`).
3. **Storage > Create > Blob**, com acesso **Private**, conectado a este projeto. A Vercel cria `BLOB_READ_WRITE_TOKEN` sozinha. É onde ficam os APKs.
4. **Deploy** e entre em `https://SEU-PAINEL.vercel.app/login/admin` com a conta do passo 3.

## 5. APK de cada academia (super-admin)

Em **Academias**, cada academia tem a faixa **App Android**:

- **Enviar APK / Substituir**: escolha o `.apk` (até 300 MB) e, se quiser, a versão. O arquivo vai do navegador **direto** para o Blob privado. A função da Vercel só aceita 4,5 MB por requisição, então o painel apenas autoriza o envio (só para o super-admin, só na pasta daquela academia, só `.apk`) e depois registra na API o tamanho conferido no Blob. Ao substituir, o arquivo antigo é apagado.
- **Baixar APK**: o painel confere que quem pede é super-admin e entrega o arquivo em fluxo, com o nome `<endereço-da-academia>-<versão>.apk`. O Blob é privado: não existe link público para o arquivo.
- **Remover**: apaga o registro e o arquivo.

Cada envio e cada remoção ficam no log de auditoria da API (`admin.academia.apk`).

## O que fica de fora no modo Vercel

- **Mídia dos exercícios**: é licenciada só para o openGym, então o `.vercelignore` não sobe `catalogue/media` e o app é construído com `VITE_NO_MEDIA=1` (sem imagens, sem link quebrado).
- **Fotos e vídeos de exercícios próprios** (`MEDIA_UPLOADS=0`) e **integrações/webhooks** (`INTEGRATIONS`): precisam de disco ou de processo contínuo.
- **Limite de tentativas de login da equipe**: os logins do painel chegam à API a partir dos servidores do painel, então a API vê o endereço do painel, não o de cada pessoa. O limite por conta continua valendo para cada um, mas o limite por endereço é dividido por toda a equipe.

## Domínio próprio

Ao ligar um domínio ao projeto da API, defina `ORIGIN=https://seu.dominio` e `RP_ID=seu.dominio` (as passkeys ficam presas a esse nome) e atualize o `API_URL` do painel.

## Testar o modo Vercel na sua máquina

Qualquer Postgres serve (o Neon de um branch de teste, ou um local):

1. Rode `001` e `002` nesse banco.
2. Suba a API como na Vercel:
   ```bash
   cd api
   DATABASE_URL=postgresql://... APP_SECRET=<32+ caracteres> ORIGIN=http://localhost:3000 \
     node -e "import('./vercel-entry.js').then(m => require('http').createServer(m.default).listen(3000))"
   ```
3. Suba o painel com `API_URL=http://127.0.0.1:3000`. O APK só funciona com um `BLOB_READ_WRITE_TOKEN` de verdade (`vercel env pull` no projeto do painel).

Sem `STORAGE=postgres`, `node server.js` continua sendo o openGym de sempre, com os dados em `DATA_DIR`.
