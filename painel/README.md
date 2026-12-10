# Painel das academias (Next.js)

Sistema web separado do app do aluno, só para:

- **/login/admin**: administradores CorpoFit (as contas em `ADMIN_UIDS` da API). Cadastram as academias.
- **/login/academias**: a equipe de cada academia cadastrada (gerente e recepção). Alunos,
  mensalidades, catraca, planos, equipamentos e equipe.

Nenhuma tela do app do aluno existe aqui.

## Como funciona

O painel não tem banco próprio. Ele conversa com a mesma API do app (`../api`), servidor com
servidor, então o que a recepção registra aqui é o que o aluno vê no app.

- `app/api/sessao`: login e logout. Entra com a senha da conta, confere o papel
  (`GET /api/academia/minhas`) e guarda a sessão da API num cookie httpOnly do painel.
- `app/bff/[...path]`: ponte do navegador para a API, só com as rotas `/api/academia/*` e
  `/api/admin/academias*` (`lib/bff.ts`), e POST só vindo do próprio painel.
- `proxy.ts`: sem sessão, `/admin` e `/academias` mandam para o login certo.
- `app/api/apk/*`: o APK de cada academia, só para o super-admin. O navegador envia direto ao
  Vercel Blob privado (`upload`), o painel registra na API (`POST /api/admin/academias/apk`) e entrega o
  download em fluxo. Precisa de `BLOB_READ_WRITE_TOKEN`.
- Quem pode o quê continua decidido pela API.

## Deploy

Projeto próprio na Vercel com Root Directory `painel`, `API_URL` e um Blob store privado. O passo a
passo completo (Neon, API, primeiro admin, APK) está em [docs/DEPLOY_VERCEL.md](../docs/DEPLOY_VERCEL.md).

## Rodar

```bash
cp .env.example .env.local      # API_URL aponta para a API
npm install
npm run dev                     # http://localhost:3200
```

A API precisa de `PASSWORD_LOGIN=1` (o painel entra por senha) e de `ADMIN_UIDS` para o admin.

```bash
npm test          # regras puras em lib/
npm run typecheck
npm run build
```
