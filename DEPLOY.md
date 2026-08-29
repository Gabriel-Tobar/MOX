# Deploy do MOX (Railway + Supabase)

Este guia liga o backend de produção (banco de dados real + login com Google) e publica o app no Railway.

O MOX já sai pronto pra isso: hoje ele roda em **modo demo** (sem `.env.local`, dados só no navegador). Ligar produção é só preencher 2 variáveis de ambiente — nenhum código precisa mudar.

## Por que Supabase para o banco, se o deploy é no Railway?

O Railway hospeda muito bem o **app Next.js**, mas o Postgres genérico dele (Railway Database) não tem sistema de autenticação embutido — sem login por senha, sem "Entrar com Google", sem RLS pronta. O código do MOX já usa a Auth do **Supabase** (`src/lib/auth/index.tsx`, `src/lib/supabase/client.ts`) e o schema em `supabase/schema.sql` depende das tabelas internas do Supabase (`auth.users`, `auth.uid()`).

Então o caminho recomendado — e o único que funciona sem reescrever a autenticação do zero — é:

- **Banco de dados + login (incluindo Google) → Supabase** (grátis, é só um Postgres com Auth por cima; a região não importa).
- **App Next.js (o site em si) → Railway** (é pra isso que o Railway é ótimo).

Se no futuro você quiser tirar o Supabase e usar só o Postgres do Railway, dá pra fazer — mas exige trocar toda a camada de autenticação para algo como NextAuth.js com provider Google, o que é um projeto à parte. Me avise se quiser que eu faça essa migração depois.

## Passo a passo

### 1. Criar o banco (Supabase)

1. Crie uma conta grátis em [supabase.com](https://supabase.com) → **New project**.
2. Espere o projeto provisionar (~2 min).
3. Vá em **SQL Editor** → cole o conteúdo inteiro de [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   - Isso cria todas as tabelas (perfis, empresas, oportunidades, projetos, negócios/pipeline, caracterizações, tarefas, agenda, encerramentos, pedidos de vendedor, alertas de admin, novidades/changelog, notificações, banners, suporte/tickets, "em breve") já com Row Level Security ligada em tudo.
4. Vá em **Project Settings → API** e anote:
   - **Project URL**
   - **anon public key**

### 2. Código de confirmação por e-mail (obrigatório)

Ao criar a conta, o app pede um **código de 6 dígitos** enviado por e-mail (tela "Confirme seu e-mail").
Por padrão o Supabase manda um **link** de confirmação em vez de um código — sem o ajuste abaixo,
o e-mail chega com um link e a pessoa não tem código nenhum pra digitar.

1. No painel do Supabase: **Authentication → Providers → Email** → mantenha **Confirm email** ligado.
   (Se você desligar, o app pula a tela de código e entra direto — também funciona.)
2. Em **Authentication → Emails → Templates → Confirm signup**, troque o corpo do e-mail para usar
   o token em vez da URL. O mínimo é:

   ```html
   <h2>Confirme seu cadastro na MOX</h2>
   <p>Seu código de confirmação é:</p>
   <p style="font-size:28px;letter-spacing:6px;font-weight:700">{{ .Token }}</p>
   <p>Ele expira em 1 hora.</p>
   ```

   O que importa é usar `{{ .Token }}` (o código de 6 dígitos). `{{ .ConfirmationURL }}` continua
   funcionando se você quiser oferecer as duas formas, mas o app só lê o código.
3. Em **Authentication → Rate Limits**, confira o limite de e-mails. O SMTP nativo do Supabase é
   limitado (poucos e-mails por hora) e serve só pra teste — pra produção, configure um SMTP próprio
   em **Project Settings → Authentication → SMTP Settings**.

> Sem Supabase configurado (modo demo), nenhum e-mail é enviado: a tela de código aparece do mesmo
> jeito e qualquer código de 6 dígitos confirma a conta.

### 3. Ligar login com Google

1. No [Google Cloud Console](https://console.cloud.google.com/), crie (ou reuse) um projeto → **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
2. Tipo de aplicação: **Web application**.
3. Em **Authorized redirect URIs**, adicione a URL de callback do Supabase (copie exatamente do próximo passo — algo como `https://SEU-PROJETO.supabase.co/auth/v1/callback`).
4. Copie o **Client ID** e o **Client Secret** gerados.
5. No painel do Supabase: **Authentication → Providers → Google** → habilite → cole Client ID/Secret → **Save**. É essa tela que mostra a redirect URI exata do passo 3.
6. Em **Authentication → URL Configuration**, defina a **Site URL** como o domínio final do app no Railway (ex. `https://mox.up.railway.app`) — sem isso o redirect do Google volta pro lugar errado depois do login.

Login por e-mail/senha já funciona sem nenhum passo extra (é o padrão do Supabase Auth).

### 4. Publicar o app no Railway

1. No [Railway](https://railway.app), **New Project → Deploy from GitHub repo** e selecione este repositório.
2. Railway detecta o Next.js automaticamente (build `npm run build`, start `npm start`).
3. Em **Variables**, adicione:
   ```
   NEXT_PUBLIC_SUPABASE_URL=<Project URL do passo 1>
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon public key do passo 1>
   ```
4. Deploy. Assim que subir, o app já sai do modo demo automaticamente — essas duas variáveis são o único gatilho (ver `src/lib/supabase/client.ts`).
5. Volte no Supabase → **Authentication → URL Configuration** e confirme que a Site URL bate com o domínio que o Railway gerou (ou seu domínio próprio, se você apontar um).

### 5. Primeiro acesso como ADM

O e-mail de administrador é fixo no código (`ADMIN_EMAILS` em `src/lib/auth/index.tsx`, hoje `admin@elementos.com` / `adm@elementos.com`). Cadastre-se com um desses e-mails para cair direto como ADM, ou me peça para trocar por um e-mail real seu antes do deploy final.

### 6. Subir o código para o GitHub

1. Crie um repositório vazio (sem README/licença) em [github.com/new](https://github.com/new).
2. No terminal, dentro da pasta do projeto:
   ```
   git remote add origin https://github.com/SEU-USUARIO/SEU-REPO.git
   git branch -M main
   git push -u origin main
   ```
3. No Railway, use **Deploy from GitHub repo** apontando pra esse repositório (passo 3 acima já cobre o resto).

### 7. Integrações futuras — WhatsApp e IA (OpenAI)

O app já está preparado no modelo de dados pra essas duas frentes, mas nenhuma das duas está ligada ainda (é código futuro, não algo que já roda):

- **WhatsApp**: o Mercado já gera link direto de conversa a partir do `contactPhone` de cada oportunidade — hoje isso abre o WhatsApp Web/app do usuário (`wa.me`), sem precisar de credenciais. Pra automatizar (responder perguntas, notificar automaticamente etc.) você vai precisar da **WhatsApp Business Cloud API** da Meta — as variáveis (`WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`) já estão documentadas em `.env.local.example`; falta criar as rotas de servidor (`app/api/whatsapp/...`) que vão usá-las quando for a hora.
- **IA de suporte (OpenAI)**: o chamado de Suporte (`SupportMessage.from`) já aceita `"ai"` como autor — é só a IA responder chamando `replySupportTicket(ticketId, texto, "MIE", "ai")` no lugar do ADM. A variável `OPENAI_API_KEY` já está documentada em `.env.local.example`; falta criar a rota de servidor que chama a API da OpenAI e liga esse fio.

Me avise quando quiser que eu implemente qualquer uma das duas — é trabalho novo (rotas de API + lógica), não configuração que falta.

### Checklist rápido

- [ ] Projeto Supabase criado e `supabase/schema.sql` rodado sem erro
- [ ] Google OAuth configurado (Client ID/Secret + redirect URI + Site URL)
- [ ] Variáveis `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` setadas no Railway
- [ ] Domínio final do Railway configurado como Site URL no Supabase
- [ ] `ADMIN_EMAILS` atualizado com o e-mail real do administrador
- [ ] Código no GitHub e Railway apontado pro repositório
- [ ] (Futuro) WhatsApp Business API e OpenAI — ver seção 6 acima
