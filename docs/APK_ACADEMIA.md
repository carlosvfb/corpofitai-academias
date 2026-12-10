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
