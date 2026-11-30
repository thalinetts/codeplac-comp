-- =============================================================================
-- CodePlac — premissas do código enviado
--
-- Aplicar DEPOIS da 0001: Supabase > SQL Editor > New query > cole > Run.
-- Pode rodar mais de uma vez.
--
-- O front confere as mesmas regras (src/lib/codeRules.ts) para avisar na hora,
-- mas quem decide é o banco: um envio que fuja das regras é recusado aqui,
-- mesmo que alguém chame a API sem passar pelo site.
-- =============================================================================

-- Devolve NULL se o código pode ser aceito, ou a mensagem do primeiro problema.
create or replace function public.validate_code(p_language text, p_code text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_code    text := coalesce(p_code, '');
  v_clean   text;
  v_compact  text;
  v_template text;
begin
  if p_language is null or p_language not in ('C', 'Java') then
    return 'Linguagem inválida. Use C ou Java.';
  end if;

  -- 1. Só texto
  if v_code ~ $re$[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]$re$ then
    return 'O conteúdo tem caracteres inválidos (parece um arquivo binário).';
  end if;

  -- Sem comentários, strings e caracteres literais
  v_clean := regexp_replace(
    v_code,
    $re$"(\\.|[^"\\\n])*"|'(\\.|[^'\\\n])*'|/\*([^*]|\*+[^*/])*\*+/|//[^\n]*$re$,
    ' ',
    'g'
  );
  v_compact := regexp_replace(v_clean, '\s+', '', 'g');

  -- 2. Tamanho
  if char_length(v_compact) < 20 then
    return 'O código está muito curto para ser uma solução.';
  end if;
  if char_length(v_code) > 100000
     or char_length(v_code) - char_length(replace(v_code, chr(10), '')) >= 3000 then
    return 'O código passou do limite de 100.000 caracteres ou 3.000 linhas.';
  end if;

  -- 3. Não é o modelo do editor
  v_template := case p_language
                  when 'C' then '#include<stdio.h>intmain(){return0;}'
                  else 'publicclassMain{publicstaticvoidmain(String[]args){}}'
                end;
  if v_compact = v_template then
    return 'Esse é só o modelo do editor. Escreva a sua solução.';
  end if;

  -- 4. A linguagem bate com o código
  if p_language = 'C'
     and v_clean ~ $re$\ypublic\s+class\y|\ySystem\s*\.\s*out\y|\yimport\s+java\.$re$ then
    return 'Isso parece Java. Selecione a linguagem Java ou envie código C.';
  end if;
  if p_language = 'Java' and v_clean ~ $re$#\s*include\y$re$ then
    return 'Isso parece C. Selecione a linguagem C ou envie código Java.';
  end if;

  -- 5. Ponto de entrada
  if p_language = 'C' and v_clean !~ $re$\ymain\s*\($re$ then
    return 'Código C precisa ter a função main().';
  end if;
  if p_language = 'Java'
     and (v_clean !~ $re$\yclass\s+[A-Za-z_$][A-Za-z0-9_$]*$re$
          or v_clean !~ $re$\ystatic\s+void\s+main\s*\($re$) then
    return 'Código Java precisa ter uma classe com public static void main(String[] args).';
  end if;

  -- 6. Chaves e parênteses fechados
  if char_length(v_clean) - char_length(replace(v_clean, '{', ''))
       <> char_length(v_clean) - char_length(replace(v_clean, '}', ''))
     or char_length(v_clean) - char_length(replace(v_clean, '(', ''))
       <> char_length(v_clean) - char_length(replace(v_clean, ')', '')) then
    return 'As chaves { } ou os parênteses ( ) não estão fechados. Confira se o código está completo.';
  end if;

  -- 7. Sem comandos do sistema
  if v_clean ~ $re$\ysystem\s*\(|\ypopen\s*\(|\yfork\s*\(|\yexec(l|lp|le|v|vp|ve)\s*\(|\yRuntime\s*\.\s*getRuntime\y|\yProcessBuilder\y$re$ then
    return 'O código usa comandos do sistema (system, exec, fork, ProcessBuilder…), que não são permitidos.';
  end if;

  return null;
end;
$$;

revoke execute on function public.validate_code(text, text) from public, anon, authenticated;

-- Envio público agora passa pelas premissas acima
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
  v_team    public.teams%rowtype;
  v_id      uuid;
  v_problem text;
  v_file    text := nullif(btrim(coalesce(p_file_name, '')), '');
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

  if p_code is null or btrim(p_code) = '' then
    raise exception 'O código está vazio.';
  end if;

  v_problem := public.validate_code(p_language, p_code);
  if v_problem is not null then
    raise exception '%', v_problem;
  end if;

  -- Arquivo (opcional): só .c para C e .java para Java
  if v_file is not null then
    if char_length(v_file) > 255 then
      raise exception 'Nome de arquivo muito longo.';
    end if;
    if (p_language = 'C' and lower(v_file) !~ '\.c$')
       or (p_language = 'Java' and lower(v_file) !~ '\.java$') then
      raise exception 'O arquivo % não combina com a linguagem %. Envie .c para C ou .java para Java.', v_file, p_language;
    end if;
  end if;

  -- Antiflood: um envio por equipe a cada 10 segundos
  if exists (
    select 1 from public.submissions
    where team_id = v_team.id and submitted_at > now() - interval '10 seconds'
  ) then
    raise exception 'Aguarde alguns segundos antes de enviar novamente.';
  end if;

  insert into public.submissions (team_id, challenge_id, language, code, file_name)
  values (v_team.id, p_challenge_id, p_language, p_code, v_file)
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.submit_solution(uuid, text, text, text, text, text) from public;
grant  execute on function public.submit_solution(uuid, text, text, text, text, text) to anon, authenticated;
