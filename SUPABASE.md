# Supabase + Vercel

O front (React/Vite) fica hospedado na **Vercel** e fala direto com o **Supabase**, que
guarda as equipes, os códigos enviados (C e Java), as notas e faz o login dos avaliadores.
Não existe servidor intermediário: a segurança fica no banco, com **RLS** (Row Level Security).

| Quem         | Precisa de login? | Pode                                                                 |
| ------------ | ----------------- | -------------------------------------------------------------------- |
| Visitante    | não               | ver desafios e ranking; **enviar código** (equipe + nome do líder)  |
| Avaliador    | sim (e-mail/senha)| cadastrar/editar/excluir equipes, ler os códigos, lançar notas       |

## 1. Criar o banco

1. Crie um projeto em <https://supabase.com>.
2. Abra **SQL Editor → New query**, cole todo o arquivo
   [`supabase/migrations/0001_codeplac_schema.sql`](supabase/migrations/0001_codeplac_schema.sql)
   e clique em **Run**. (Pode rodar de novo sem problema.)
3. Faça o mesmo com [`supabase/migrations/0002_code_rules.sql`](supabase/migrations/0002_code_rules.sql)
   (premissas do código enviado). Sempre rode as migrações em ordem.

Isso cria:

| Objeto                   | Para quê                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| `challenges`             | Os 3 desafios. Ids iguais aos de `src/data/challenges.ts`                                |
| `admins`                 | Liga um usuário do Supabase Auth ao papel de avaliador                                  |
| `teams`                  | Equipes (nome único + nome completo do líder)                                            |
| `submissions`            | Códigos enviados (`language` = `C` ou `Java`, até 100.000 caracteres)                    |
| `grades`                 | Uma nota (0–10) por avaliador por envio; o avaliador é carimbado pelo banco              |
| `list_teams_public()`    | RPC pública: nomes das equipes para o formulário (sem o líder)                           |
| `submit_solution(...)`   | RPC pública: confere o nome do líder e grava o envio (antiflood de 10 s por equipe)     |
| `get_ranking()`          | RPC pública: ranking pronto (mesmas regras de `src/services/ranking.ts`)                 |

### Como o envio sem login reconhece a equipe

A equipe escolhe o nome dela numa lista e digita o **nome completo do líder**. O banco compara
ignorando acentos, maiúsculas e espaços extras (`"jose  DA silva"` = `"José da Silva"`).
Se não bater, o envio é recusado. Por isso **o nome do líder funciona como senha**: ele nunca
aparece no site público, só no painel dos avaliadores.

Ninguém consegue gravar direto na tabela `submissions` nem ler os códigos sem ser avaliador.

## 2. Criar os avaliadores

1. **Authentication → Sign In / Providers**: desligue **Allow new users to sign up**
   (só você cria contas).
2. **Authentication → Users → Add user → Create new user**: e-mail + senha, marque
   **Auto Confirm User**. Repita para o segundo avaliador.
3. No **SQL Editor**, transforme cada conta em avaliador:

```sql
insert into public.admins (user_id, name)
select id, 'Avaliador 1' from auth.users where email = 'avaliador1@exemplo.com';

insert into public.admins (user_id, name)
select id, 'Avaliador 2' from auth.users where email = 'avaliador2@exemplo.com';
```

Uma conta que existe no Auth mas não está em `admins` não entra no painel.

## 3. Rodar localmente

1. Copie `.env.example` para `.env.local`.
2. Preencha com **Project Settings → API Keys** (e a URL do projeto):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: a chave **publishable** (ou a antiga **anon**).
     **Nunca** use a `service_role`/secret no front.
3. `npm run dev`

Sem essas variáveis o site roda em **modo demonstração** (`src/services/localApi.ts`):
tudo fica no navegador, com avaliadores de teste `avaliador1@demo.local / codeplac1`
e `avaliador2@demo.local / codeplac2`.

## 4. Publicar na Vercel

1. **Add New → Project** e importe o repositório. A Vercel detecta o Vite sozinha
   (build `vite build`, saída `dist`).
2. Em **Settings → Environment Variables**, cadastre `VITE_SUPABASE_URL` e
   `VITE_SUPABASE_PUBLISHABLE_KEY` (Production e Preview).
3. Faça o deploy. Ao mudar variáveis, faça **Redeploy**: o Vite as embute no build.
4. No Supabase, em **Authentication → URL Configuration**, coloque a URL da Vercel em
   **Site URL**.

## Premissas do código enviado

O envio só é aceito se o conteúdo for um código C ou Java de verdade. As regras ficam em
`public.validate_code()` (banco, decide) e em `src/lib/codeRules.ts` (front, avisa na hora,
com uma lista de conferência abaixo do editor). **Se mudar uma, mude a outra.**

1. Só texto (sem caracteres de arquivo binário)
2. De 20 caracteres úteis até 100.000 caracteres / 3.000 linhas
3. Não pode ser só o modelo que aparece no editor
4. A linguagem bate com o código (`#include` não passa como Java; `public class`/`System.out` não passa como C)
5. C precisa de `main(`; Java precisa de uma classe com `static void main(`
6. Chaves `{}` e parênteses `()` fechados (fora de comentários e strings)
7. Sem comandos do sistema: `system`, `popen`, `fork`, `exec*`, `Runtime.getRuntime`, `ProcessBuilder`
8. Arquivo opcional: só `.c` (C) ou `.java` (Java), até 100 KB; a linguagem segue a extensão

## Tempo real

- **Painel dos avaliadores**: eventos em tempo real do Supabase (tabelas `teams`,
  `submissions` e `grades` estão na publicação `supabase_realtime`).
- **Ranking público**: o visitante não tem acesso às tabelas, então a página consulta
  `get_ranking()` a cada 5 segundos (`POLL_MS` em `src/services/supabaseApi.ts`).

## Arquivos do front

| Arquivo                         | Papel                                                        |
| ------------------------------- | ------------------------------------------------------------ |
| `src/services/types.ts`         | Tipos e a interface `Api`                                    |
| `src/services/supabaseApi.ts`   | Implementação com o Supabase                                 |
| `src/services/localApi.ts`      | Modo demonstração (localStorage)                             |
| `src/services/api.ts`           | Escolhe qual usar conforme as variáveis de ambiente          |
| `src/services/ranking.ts`       | Regra do ranking no front (usada no modo demonstração)       |

## Mudar os desafios

Os ids precisam existir nos dois lugares: `src/data/challenges.ts` (enunciado exibido) e
a tabela `challenges` (o `insert ... on conflict` no fim da seção de tabelas da migração).
