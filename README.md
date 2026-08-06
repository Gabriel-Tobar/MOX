# MOX — Material Opportunity Exchange

**Trading desk de materiais industriais** — o sistema que qualifica cada lead, do ativo parado até a proposta na mesa. Um único app com três experiências: **Comprador**, **Vendedor** e **Administração** (ADM opera os dois).

Construído sobre a identidade visual do MOX (navy profundo com accent teal, tipografia Space Grotesk + Inter). V1.

---

## 🚀 Rodar agora (modo demo)

Não precisa de nada além do Node instalado. O sistema já sobe **populado com dados de exemplo** e um login funcional (modo demo, sem nuvem):

```bash
npm install
npm run dev
```

Abra **http://localhost:3000**.

### Como entrar (modo demo)

| Quero entrar como | E-mail | Senha |
|---|---|---|
| **Comprador** | qualquer e-mail válido (ex: `comprador@teste.com`) | qualquer (mín. 6 caracteres) |
| **Vendedor** | qualquer e-mail válido | qualquer (mín. 6 caracteres) |
| **Administrador** | `admin@elementos.com` | qualquer (mín. 6 caracteres) |

> No modo demo a sessão fica salva no navegador. É só escolher **Comprador** ou **Vendedor** na tela de login. O **ADM** só entra pelo e-mail de administrador acima — ninguém comum acessa esse nível.

Também funcionam: **Continuar com Google** (simulado no demo), **Esqueci minha senha** e **Criar conta**.

---

## 🔐 Ligar o backend real (Supabase) — dados protegidos

Para transformar em produção com **login Google/senha de verdade, recuperação de senha e banco Postgres protegido por Row-Level Security**:

1. Crie um projeto grátis em **https://supabase.com**.
2. Copie `.env.local.example` para **`.env.local`** e preencha:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```
   (em *Project Settings → API*).
3. No **SQL Editor** do Supabase, rode o arquivo **`supabase/schema.sql`** — ele cria todas as tabelas, os gatilhos e as políticas de segurança.
4. Em **Authentication → Providers**, habilite **Email** e **Google**.

Pronto: o app detecta as variáveis e passa a usar o Supabase automaticamente (o modo demo desliga sozinho).

### Segurança (sem furos)

- **RLS ligado em todas as tabelas** — nada é público por padrão.
- Cada oportunidade/projeto só é visível para o **dono ou o ADM**.
- **Empresas, insights e encerramentos** têm escrita restrita ao **ADM**.
- Função `is_admin()` com `security definer` evita brechas de recursão em política.
- Perfil auto-criado no cadastro; segredos nunca vão para o Git (`.gitignore`).

---

## 🧭 As 7 páginas do sistema

| # | Página | O que faz | Quem vê |
|---|---|---|---|
| 1 | **Dashboard** | Visão geral: KPIs, funil de qualificação, atividade e próximas ações | todos |
| 2 | **Nova Oportunidade** | Cadastro de ativo com **score de qualificação ao vivo** | vendedor, ADM |
| 3 | **Projetos** | Projetos com **ID único** (ex: `ELM-7K3Q`), progresso e volume | todos |
| 4 | **Caracterização** | Inteligência de mercado: preço, teor recuperável, compradores por material | todos |
| 5 | **Banco das Empresas** | Rede global qualificada; ADM concede acesso, edita e remove | comprador, ADM |
| 6 | **Pipeline Comercial** | CRM em kanban — avança estágios e nunca perde uma ação | vendedor, ADM |
| 7 | **Encerramentos** | Registro auditável com destino final verificado | ADM |

Todo item mostra **data/hora de criação e de última atualização**.

---

## ✨ Recursos

- **Login** com escolha de Comprador/Vendedor, Google, "esqueci a senha" e **erros bonitos inline** (nada de tela de erro feia).
- **Sequência de entrada temática** — materiais orbitam a marca e convergem ao "destino", depois um selo de **Acesso liberado** (nada de spinner genérico).
- **Tema claro/escuro** (escuro é o padrão) e **idioma PT/EN** para o sistema inteiro.
- **Troca de papel** dentro do app: criou como comprador, pode virar vendedor — mas **vendedor exige verificação** (comprador é mais fácil).
- **Perfil editável** com **visibilidade pública / restrita / privada**.
- **Configurações** do sistema com itens gerenciados pela plataforma (o usuário comum não altera o núcleo).

---

## 🗂️ Estrutura

```
src/
  app/
    login/                 tela de login + sequência de entrada
    (app)/                 área logada (protegida)
      dashboard/  oportunidade/  projetos/  caracterizacao/
      empresas/   pipeline/      encerramento/
      perfil/     configuracoes/
      layout.tsx           app shell + guarda de acesso
    layout.tsx  providers.tsx  globals.css
  components/              UI, gráficos (SVG puro), shell, toasts, brand
  lib/
    auth/                  contexto de sessão (demo + Supabase)
    i18n/                  dicionário PT/EN + provider
    data/seed.ts           dados de exemplo
    supabase/              client
    meta.ts  nav.ts  types.ts  utils.ts
supabase/schema.sql        tabelas + RLS (rode no Supabase)
```

## 🛠️ Stack

Next.js 14 (App Router) · TypeScript · TailwindCSS · Framer Motion · next-themes · Supabase (auth + Postgres + RLS) · lucide-react.

## 📜 Scripts

```bash
npm run dev     # desenvolvimento
npm run build   # build de produção
npm run start   # servir o build
```

---

Created by **Gabriel Tobar**.
