# App Android de cada academia

Cada academia tem o próprio app: nome e ícone próprios na tela do celular, instalado como um app
separado (`br.com.corpofitai.app.<endereço>`), abrindo o app do aluno já ligado àquela academia.

## O que muda sem APK novo

Nome, logo e cores dentro do app vêm do super-admin (Academias > Marca do app) e chegam ao aluno na
próxima vez que ele abre o app. Telas e correções chegam com o deploy da API (apicfia).

## O que precisa de APK novo

O ícone e o nome na tela inicial do celular, e o identificador do app. Depois de mudar a marca no
painel, gere o APK de novo e envie em "App Android" da academia.

## Gerar o APK

Precisa de JDK 21 e do Android SDK (o mesmo do Android Studio).

```powershell
$env:GYM_JAVA_HOME = "C:\Program Files\Java\jdk-21.0.13.1"
node scripts/gym-apk/build.mjs --academia demo-fit
```

O APK sai em `dist-apk/`. Opções: `--versao 1.2.0`, `--logo arquivo.png` (para testar um logo antes
de enviar ao painel), `--api` (de onde vem a marca, padrão `https://apicfia.vercel.app`) e `--app`
(o endereço que o celular abre, quando for outro).

### Assinatura

Sem chave, o APK é assinado com a chave de teste do Android: serve para testar no seu celular, não
para os alunos. Para distribuir, crie **uma** chave e guarde em lugar seguro (sem ela, o aluno não
consegue atualizar o app por cima):

```powershell
keytool -genkeypair -v -keystore corpofitai.jks -alias corpofitai -keyalg RSA -keysize 4096 -validity 10000
```

E informe antes de gerar: `GYM_KEYSTORE` (caminho do .jks), `GYM_KEYSTORE_PASSWORD`, `GYM_KEY_ALIAS`
e `GYM_KEY_PASSWORD`. Nunca commite a chave nem as senhas.

### Mídia dos exercícios

As imagens dos exercícios são licenciadas só para o openGym. O script gera o app web sem elas e
confere o APK arquivo por arquivo: se achar alguma, não salva nada.

## Gerar o APK pelo painel (um clique)

No super-admin, cada academia tem **Gerar APK**. O painel pede ao GitHub Actions o build
(`.github/workflows/gym-apk.yml`), que roda o mesmo `scripts/gym-apk/build.mjs` com o nome, o logo e
as cores atuais, assina com a chave real e envia o APK direto ao Blob privado do painel. Leva uns 5
minutos; a linha da academia mostra "Gerando…" e se atualiza sozinha. Pronto, o APK novo substitui o
anterior, e o app dos alunos mostra **Nova versão do app disponível**: baixa dentro do app, confere o
SHA-256 e abre o instalador do Android por cima, sem perder nada. Se falhar, a linha mostra o motivo
e o link do log no GitHub.

A versão de cada build é a data e a hora (UTC), ex.: `2026.12.25.1430`, sempre maior que a anterior.

### Configuração (uma vez)

Segredos no GitHub: no ambiente `secret` (Settings > Environments > secret > Add environment secret) ou como segredos do repositório (Settings > Secrets and variables > Actions):

| Segredo | Valor |
|---|---|
| `GYM_KEYSTORE_B64` | o arquivo `.jks` em base64 (comando abaixo) |
| `GYM_KEY_ALIAS` | `corpofitai` |
| `GYM_KEYSTORE_PASSWORD` | a senha da chave |
| `GYM_KEY_PASSWORD` | a mesma senha |
| `GYM_BUILD_TOKEN` | um texto aleatório de 32+ caracteres, igual ao da Vercel |

O `.jks` em base64, copiado para colar no GitHub:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\chaves\corpofitai.jks")) | Set-Clipboard
```

Variáveis na Vercel:

| Projeto | Variável | Valor |
|---|---|---|
| painel (corpofitaiadm) | `GYM_BUILD_TOKEN` | o mesmo do GitHub |
| painel (corpofitaiadm) | `GITHUB_DISPATCH_TOKEN` | token do GitHub (fine-grained), só este repositório, permissão **Actions: Read and write** |
| API (apicfia) | `GYM_BUILD_TOKEN` | o mesmo do GitHub |
| API (apicfia) | `PANEL_URL` | `https://corpofitaiadm.vercel.app` (o link de atualização do app) |

Opcionais: `GITHUB_REPO` e `GITHUB_REF` no painel; `PANEL_URL` e `GYM_API_URL` como variáveis do
repositório no GitHub, se os endereços mudarem.

O token do build não é sessão: só abre o envio do APK pelo workflow e o registro dele na API. A chave
nunca sai dos segredos do GitHub; o workflow a grava num arquivo temporário e apaga no fim.
