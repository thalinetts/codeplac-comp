-- =============================================================================
-- CodePlac — banco de dados (Supabase / PostgreSQL)
--
-- Como aplicar: Supabase > SQL Editor > New query > cole este arquivo > Run.
-- (ou `supabase db push` se usar a CLI). Pode rodar mais de uma vez.
--
-- Quem faz o quê:
--   • Visitante (anon)      → vê desafios e ranking, lista nomes das equipes e
--                              ENVIA CÓDIGO sem login (equipe + nome do líder).
--   • Avaliador (admin)     → login por e-mail/senha (Supabase Auth); cadastra
--                              equipes, lê os códigos e lança notas.
--
-- Todo acesso às tabelas passa pelo RLS. O envio público NÃO grava direto na
-- tabela: só pela função submit_solution(), que confere o nome do líder.
-- =============================================================================

create extension if not exists unaccent with schema extensions;

-- -----------------------------------------------------------------------------
-- Utilitários
-- -----------------------------------------------------------------------------

-- "  José   da SILVA " → "jose da silva" (ignora acentos, caixa e espaços extras)
create or replace function public.normalize_name(value text)
returns text
language sql
stable
set search_path = ''
as $$
  select lower(extensions.unaccent(regexp_replace(btrim(coalesce(value, '')), '\s+', ' ', 'g')))
$$;

-- -----------------------------------------------------------------------------
-- Tabelas
-- -----------------------------------------------------------------------------

-- Desafios. Os ids PRECISAM ser iguais aos de src/data/challenges.ts
create table if not exists public.challenges (
  id         text primary key,
  number     text not null,
  title      text not null,
  position   int  not null unique
);

insert into public.challenges (id, number, title, position) values
  ('soma-de-matrizes',     '01', 'Soma de Matrizes',     1),
  ('sinal-mais-forte',     '02', 'Sinal Mais Forte',     2),
  ('transferencia-maxima', '03', 'Transferência Máxima', 3)
on conflict (id) do update
  set number = excluded.number, title = excluded.title, position = excluded.position;

-- Avaliadores. Cada linha liga um usuário do Supabase Auth ao papel de admin.
-- (Cadastro: veja SUPABASE.md → "Criar os avaliadores".)
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

-- Equipes, cadastradas pelos avaliadores.
create table if not exists public.teams (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  leader     text not null check (char_length(btrim(leader)) between 3 and 120),
  created_at timestamptz not null default now()
);

-- Nome de equipe único, sem diferenciar maiúsculas/espaços
create unique index if not exists teams_name_unique
  on public.teams (lower(regexp_replace(btrim(name), '\s+', ' ', 'g')));

-- Códigos enviados (C ou Java). Vale o último envio de cada equipe/desafio.
create table if not exists public.submissions (
  id           uuid primary key default gen_random_uuid(),
  team_id      uuid not null references public.teams (id) on delete cascade,
  challenge_id text not null references public.challenges (id),
  language     text not null check (language in ('C', 'Java')),
  code         text not null check (char_length(code) between 1 and 100000),
  file_name    text check (file_name is null or char_length(file_name) <= 255),
  submitted_at timestamptz not null default now()
);

create index if not exists submissions_team_challenge_idx
  on public.submissions (team_id, challenge_id, submitted_at desc);
create index if not exists submissions_submitted_at_idx
  on public.submissions (submitted_at desc);

-- Notas: uma por avaliador por envio (enviar de novo substitui).
create table if not exists public.grades (
  submission_id  uuid not null references public.submissions (id) on delete cascade,
  evaluator_id   uuid not null default auth.uid() references public.admins (user_id) on delete cascade,
  evaluator_name text not null default '',
  score          numeric(4, 2) not null check (score between 0 and 10),
  comment        text not null default '' check (char_length(comment) <= 1000),
  graded_at      timestamptz not null default now(),
  primary key (submission_id, evaluator_id)
);

create index if not exists grades_evaluator_idx on public.grades (evaluator_id);

-- -----------------------------------------------------------------------------
-- Funções de apoio ao RLS
-- -----------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;

-- A nota sempre fica no nome de quem está logado (o front não consegue forjar)
create or replace function public.grades_stamp_evaluator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.evaluator_id := auth.uid();
  select a.name into new.evaluator_name from public.admins a where a.user_id = new.evaluator_id;
  if new.evaluator_name is null then
    raise exception 'Acesso restrito aos avaliadores.' using errcode = '42501';
  end if;
  new.comment := btrim(coalesce(new.comment, ''));
  new.graded_at := now();
  return new;
end;
$$;

drop trigger if exists grades_stamp_evaluator on public.grades;
create trigger grades_stamp_evaluator
  before insert or update on public.grades
  for each row execute function public.grades_stamp_evaluator();

-- Remove espaços sobrando dos nomes das equipes
create or replace function public.teams_trim()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := regexp_replace(btrim(new.name), '\s+', ' ', 'g');
  new.leader := regexp_replace(btrim(new.leader), '\s+', ' ', 'g');
  return new;
end;
$$;

drop trigger if exists teams_trim on public.teams;
create trigger teams_trim
  before insert or update on public.teams
  for each row execute function public.teams_trim();

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------

alter table public.challenges  enable row level security;
alter table public.admins      enable row level security;
alter table public.teams       enable row level security;
alter table public.submissions enable row level security;
alter table public.grades      enable row level security;

-- challenges: leitura pública
drop policy if exists "challenges: leitura pública" on public.challenges;
create policy "challenges: leitura pública" on public.challenges
  for select to anon, authenticated using (true);

-- admins: avaliadores veem a lista de avaliadores (cadastro só pelo painel do Supabase)
drop policy if exists "admins: leitura por admin" on public.admins;
create policy "admins: leitura por admin" on public.admins
  for select to authenticated using ((select public.is_admin()));

-- teams: CRUD só para admin (o público usa list_teams_public())
drop policy if exists "teams: admin" on public.teams;
create policy "teams: admin" on public.teams
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- submissions: admin lê e apaga. Ninguém insere direto (só via submit_solution)
drop policy if exists "submissions: admin lê" on public.submissions;
create policy "submissions: admin lê" on public.submissions
  for select to authenticated using ((select public.is_admin()));

drop policy if exists "submissions: admin apaga" on public.submissions;
create policy "submissions: admin apaga" on public.submissions
  for delete to authenticated using ((select public.is_admin()));

-- grades: admin lê todas; cada avaliador grava/edita/apaga só as próprias
drop policy if exists "grades: admin lê" on public.grades;
create policy "grades: admin lê" on public.grades
  for select to authenticated using ((select public.is_admin()));

drop policy if exists "grades: avaliador insere a sua" on public.grades;
create policy "grades: avaliador insere a sua" on public.grades
  for insert to authenticated
  with check ((select public.is_admin()) and evaluator_id = (select auth.uid()));

drop policy if exists "grades: avaliador edita a sua" on public.grades;
create policy "grades: avaliador edita a sua" on public.grades
  for update to authenticated
  using (evaluator_id = (select auth.uid()))
  with check (evaluator_id = (select auth.uid()));

drop policy if exists "grades: avaliador apaga a sua" on public.grades;
create policy "grades: avaliador apaga a sua" on public.grades
  for delete to authenticated using (evaluator_id = (select auth.uid()));

-- Camada extra: o visitante não tem nenhum privilégio de escrita nas tabelas
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke insert, update, truncate on public.submissions from authenticated;
revoke insert, update, delete, truncate on public.challenges, public.admins from authenticated;

-- -----------------------------------------------------------------------------
-- Funções públicas (RPC)
-- -----------------------------------------------------------------------------

-- Lista de equipes para o formulário de envio (sem o nome do líder!)
create or replace function public.list_teams_public()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.name from public.teams t order by lower(t.name)
$$;

-- Envio de código sem login. A equipe é reconhecida pelo nome completo do líder.
create or replace function public.submit_solution(
  p_team_id      uuid,
  p_leader       text,
  p_challenge_id text,
  p_language     text,
  p_code         text,
  p_file_name    text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_team public.teams%rowtype;
  v_id   uuid;
begin
  select * into v_team from public.teams where id = p_team_id;
  if not found then
    raise exception 'Equipe não encontrada. Atualize a página e escolha a equipe novamente.';
  end if;

  if public.normalize_name(p_leader) = '' then
    raise exception 'Informe o nome completo do líder da equipe.';
  end if;

  if public.normalize_name(p_leader) <> public.normalize_name(v_team.leader) then
    raise exception 'O nome do líder não confere com o cadastro da equipe. Digite o nome completo, como foi informado à organização.';
  end if;

  if not exists (select 1 from public.challenges where id = p_challenge_id) then
    raise exception 'Desafio inválido.';
  end if;

  if p_language is null or p_language not in ('C', 'Java') then
    raise exception 'Linguagem inválida. Use C ou Java.';
  end if;

  if p_code is null or btrim(p_code) = '' then
    raise exception 'O código está vazio.';
  end if;

  if char_length(p_code) > 100000 then
    raise exception 'O código passou do limite de 100.000 caracteres.';
  end if;

  -- Antiflood: um envio por equipe a cada 10 segundos
  if exists (
    select 1 from public.submissions
    where team_id = v_team.id and submitted_at > now() - interval '10 seconds'
  ) then
    raise exception 'Aguarde alguns segundos antes de enviar novamente.';
  end if;

  insert into public.submissions (team_id, challenge_id, language, code, file_name)
  values (v_team.id, p_challenge_id, p_language, p_code, nullif(btrim(coalesce(p_file_name, '')), ''))
  returning id into v_id;

  return v_id;
end;
$$;

-- Ranking público, já no formato RankingEntry[] do front (src/services/types.ts).
-- Regras (iguais a src/services/ranking.ts):
--   • vale o ÚLTIMO envio de cada equipe em cada desafio;
--   • nota do desafio = média das notas dos avaliadores;
--   • total = soma das médias; parcial = algum envio com menos de 2 notas;
--   • empate: quem enviou primeiro (última atividade mais antiga) fica à frente.
create or replace function public.get_ranking()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with latest as (
    select distinct on (s.team_id, s.challenge_id)
      s.id, s.team_id, s.challenge_id, s.submitted_at
    from public.submissions s
    order by s.team_id, s.challenge_id, s.submitted_at desc, s.id desc
  ),
  scored as (
    select l.*,
      (select avg(g.score) from public.grades g where g.submission_id = l.id)       as avg_score,
      (select count(*)     from public.grades g where g.submission_id = l.id)::int  as n_grades
    from latest l
  ),
  per_team as (
    select
      t.id,
      t.name,
      round(coalesce(sum(sc.avg_score), 0), 2)                     as total,
      coalesce(bool_or(sc.id is not null and sc.n_grades < 2), false) as partial,
      count(sc.id)::int                                            as submitted,
      max(sc.submitted_at)                                         as last_activity,
      jsonb_agg(
        jsonb_build_object(
          'challengeId', c.id,
          'average',     round(sc.avg_score, 4),
          'grades',      coalesce(sc.n_grades, 0)
        ) order by c.position
      )                                                            as challenges
    from public.teams t
    cross join public.challenges c
    left join scored sc on sc.team_id = t.id and sc.challenge_id = c.id
    group by t.id, t.name
  ),
  ordered as (
    select p.*,
      row_number() over (order by p.total desc, p.last_activity asc nulls last, lower(p.name)) as pos
    from per_team p
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'position',   o.pos,
        'teamId',     o.id,
        'teamName',   o.name,
        'total',      o.total,
        'partial',    o.partial,
        'submitted',  o.submitted,
        'challenges', o.challenges
      ) order by o.pos
    ),
    '[]'::jsonb
  )
  from ordered o
$$;

-- Quem pode chamar o quê
revoke execute on function public.normalize_name(text)            from public, anon, authenticated;
revoke execute on function public.grades_stamp_evaluator()        from public, anon, authenticated;
revoke execute on function public.teams_trim()                    from public, anon, authenticated;
revoke execute on function public.is_admin()                      from public, anon;
grant  execute on function public.is_admin()                      to authenticated;
revoke execute on function public.list_teams_public()             from public;
grant  execute on function public.list_teams_public()             to anon, authenticated;
revoke execute on function public.submit_solution(uuid, text, text, text, text, text) from public;
grant  execute on function public.submit_solution(uuid, text, text, text, text, text) to anon, authenticated;
revoke execute on function public.get_ranking()                   from public;
grant  execute on function public.get_ranking()                   to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Tempo real (painel do avaliador). O RLS vale também aqui: o visitante não
-- recebe nada; o ranking público se atualiza por consulta periódica.
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['teams', 'submissions', 'grades'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end;
$$;
