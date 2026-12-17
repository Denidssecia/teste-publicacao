-- Plataforma de controle de pneus · Fase 1 etapa 2 (empresa, locais, responsáveis, frota, autorização)

alter table empresas add column if not exists modo text not null default 'coleta';
alter table empresas drop constraint if exists empresas_modo_ck;
alter table empresas add constraint empresas_modo_ck check (modo in ('coleta','completo'));
alter table empresas add column if not exists autorizacao jsonb;
alter table locais add column if not exists responsavel jsonb;
alter table locais add column if not exists frota jsonb not null default '[]'::jsonb;
alter table locais add column if not exists criado_em timestamptz default now();
alter table perfis add column if not exists local_id uuid references locais(id) on delete set null;
create index if not exists perfis_local_idx on perfis(local_id);
create index if not exists pedidos_local_idx on pedidos(local_id);

-- local de quem entrou (null = direção, vê todos os locais)
create or replace function public.meu_local() returns uuid language sql stable security definer set search_path to 'public'
as $$ select local_id from perfis where id = auth.uid() and ativo $$;

-- quem pediu (campo calculado: pedidos?select=*,quem)
create or replace function public.quem(pedidos) returns jsonb language sql stable security definer set search_path to 'public'
as $$
  select jsonb_build_object('nome', coalesce(nullif(u.cadastro->>'nome',''), u.email), 'funcao', u.cadastro->>'funcao')
  from pedidos d join perfis u on u.id = d.criado_por
  where d.id = $1.id
    and (papel() in ('logistica','gestor','recebimento','supervisor','motorista')
         or (papel() = 'cliente' and d.empresa_id = minha_empresa() and (meu_local() is null or d.local_id = meu_local()))
         or eh_minha_carteira(d.empresa_id))
$$;

-- visão por local: quem é de um local vê só o dele
drop policy if exists ped_ver on pedidos;
create policy ped_ver on pedidos for select using (
  (papel() = any (array['logistica','gestor','recebimento','supervisor']))
  or ((papel() = 'cliente') and (empresa_id = minha_empresa()) and (meu_local() is null or local_id = meu_local()))
  or eh_minha_carteira(empresa_id)
  or ((papel() = 'motorista') and ((status = any (array['Confirmado','Em rota de devolução']))
      or ((status = any (array['Coletado','Devolvido'])) and (coalesce(devolvido_em, coletado_em) >= (((now() at time zone 'America/Sao_Paulo'))::date - 7))))));

drop policy if exists loc_ver on locais;
create policy loc_ver on locais for select using (
  (papel() = any (array['logistica','gestor','recebimento','supervisor']))
  or ((papel() = 'cliente') and (empresa_id = minha_empresa()) and (meu_local() is null or id = meu_local()))
  or eh_minha_carteira(empresa_id)
  or ((papel() = 'motorista') and (exists (select 1 from pedidos p where p.local_id = locais.id))));

drop policy if exists pneus_ver on pneus;
create policy pneus_ver on pneus for select using (
  (papel() = any (array['logistica','gestor','recebimento','supervisor','motorista']))
  or ((papel() = 'cliente') and (empresa_id = minha_empresa()) and (meu_local() is null
      or exists (select 1 from pedido_pneus x join pedidos p on p.id = x.pedido_id where x.pneu_id = pneus.id and p.local_id = meu_local())))
  or eh_minha_carteira(empresa_id));

-- confere a frota informada (tipo × quantidade)
create or replace function public.frota_ok(f jsonb) returns jsonb language plpgsql immutable set search_path to 'public'
as $$
declare x jsonb; out jsonb := '[]'::jsonb; q int;
begin
  if f is null or jsonb_typeof(f) <> 'array' then return '[]'::jsonb; end if;
  for x in select * from jsonb_array_elements(f) loop
    if coalesce(x->>'tipo','') not in ('urbano','rodoviario','micro','toco','truck','bitruck','cavalo','carreta') then
      raise exception 'Tipo de veículo inválido: %', coalesce(x->>'tipo','');
    end if;
    q := coalesce((x->>'qtd')::int, 0);
    if q < 0 or q > 5000 then raise exception 'Quantidade de veículos inválida'; end if;
    if q > 0 then out := out || jsonb_build_array(jsonb_build_object('tipo', x->>'tipo', 'qtd', q)); end if;
  end loop;
  return out;
end $$;

-- cliente cadastra ou edita um local (direção: qualquer local; responsável: só o dele)
create or replace function public.salvar_local(p_local jsonb) returns uuid language plpgsql security definer set search_path to 'public'
as $$
declare emp uuid := minha_empresa(); ml uuid := meu_local(); lid uuid; r jsonb; nm text;
begin
  if coalesce(papel(),'') <> 'cliente' or emp is null then raise exception 'Sem permissão'; end if;
  nm := left(btrim(coalesce(p_local->>'nome','')), 120);
  if nm = '' then raise exception 'Dê um nome ao local.'; end if;
  r := coalesce(p_local->'responsavel', '{}'::jsonb);
  if btrim(coalesce(r->>'nome','')) = '' then raise exception 'Informe o responsável pelo local.'; end if;
  r := jsonb_build_object('nome', left(btrim(r->>'nome'), 80), 'funcao', left(btrim(coalesce(r->>'funcao','')), 60),
                          'whatsapp', left(regexp_replace(coalesce(r->>'whatsapp',''), '\D', '', 'g'), 15));
  lid := nullif(p_local->>'id','')::uuid;
  if lid is null then
    if ml is not null then raise exception 'Só a direção da empresa cadastra local novo.'; end if;
    if (select count(*) from locais where empresa_id = emp) >= 200 then raise exception 'Limite de locais atingido'; end if;
    insert into locais (empresa_id, nome, endereco, bairro, cidade, responsavel, frota)
      values (emp, nm, left(p_local->>'endereco',160), left(p_local->>'bairro',80), left(p_local->>'cidade',80), r, frota_ok(p_local->'frota'))
      returning id into lid;
  else
    if not exists (select 1 from locais where id = lid and empresa_id = emp) then raise exception 'Local não encontrado'; end if;
    if ml is not null and lid <> ml then raise exception 'Você só pode editar o seu local.'; end if;
    update locais set nome = nm, endereco = left(p_local->>'endereco',160), bairro = left(p_local->>'bairro',80),
           cidade = left(p_local->>'cidade',80), responsavel = r, frota = frota_ok(p_local->'frota')
     where id = lid;
  end if;
  return lid;
end $$;

-- acessos da empresa (direção vê todos; responsável vê os do seu local)
create or replace function public.acessos_empresa() returns table(nome text, funcao text, email text, local_id uuid, ativo boolean)
language sql stable security definer set search_path to 'public'
as $$
  select coalesce(nullif(u.cadastro->>'nome',''), u.email), u.cadastro->>'funcao', u.email, u.local_id, u.ativo
  from perfis u
  where coalesce(papel(),'') = 'cliente' and u.papel = 'cliente' and u.ativo and u.empresa_id = minha_empresa()
    and (meu_local() is null or u.local_id = meu_local())
  order by u.local_id nulls first, 1
$$;

-- link de autorização da direção (para mandar pelo WhatsApp)
create or replace function public.link_autorizacao() returns jsonb language plpgsql security definer set search_path to 'public'
as $$
declare u perfis%rowtype; a jsonb; emp empresas%rowtype;
begin
  select * into u from perfis where id = auth.uid();
  if not found or u.papel <> 'cliente' then raise exception 'Sem permissão'; end if;
  if u.empresa_id is not null and u.ativo then
    select * into emp from empresas where id = u.empresa_id for update;
    a := coalesce(emp.autorizacao, '{}'::jsonb);
    if coalesce(a->>'token','') = '' then
      a := a || jsonb_build_object('token', gen_random_uuid()::text);
      update empresas set autorizacao = a where id = emp.id;
    end if;
    return a || jsonb_build_object('empresa', coalesce(emp.razao_social, emp.nome));
  end if;
  a := coalesce(u.cadastro->'autorizacao', '{}'::jsonb);
  if coalesce(a->>'token','') = '' then
    a := a || jsonb_build_object('token', gen_random_uuid()::text);
    update perfis set cadastro = jsonb_set(coalesce(cadastro,'{}'::jsonb), '{autorizacao}', a) where id = u.id;
  end if;
  return a || jsonb_build_object('empresa', coalesce(nullif(u.cadastro->>'razao_social',''), u.cadastro->>'empresa'));
end $$;

-- página pública do link: o que a direção vai autorizar
create or replace function public.ver_autorizacao(p_token text) returns jsonb language plpgsql stable security definer set search_path to 'public'
as $$
declare e empresas%rowtype; u perfis%rowtype;
begin
  if coalesce(length(p_token),0) < 30 then return null; end if;
  select * into e from empresas where autorizacao->>'token' = p_token limit 1;
  if found then
    return jsonb_build_object('empresa', coalesce(e.razao_social, e.nome), 'cnpj', e.cnpj, 'autorizador', e.autorizacao->>'nome',
      'cargo', e.autorizacao->>'cargo', 'autorizado_em', e.autorizacao->>'autorizado_em',
      'pedido_por', (select coalesce(nullif(cadastro->>'nome',''), email) from perfis where empresa_id = e.id and papel = 'cliente' order by ativo desc limit 1));
  end if;
  select * into u from perfis where cadastro->'autorizacao'->>'token' = p_token limit 1;
  if found then
    return jsonb_build_object('empresa', coalesce(nullif(u.cadastro->>'razao_social',''), u.cadastro->>'empresa'), 'cnpj', u.cadastro->>'cnpj',
      'autorizador', u.cadastro->'autorizacao'->>'nome', 'cargo', u.cadastro->'autorizacao'->>'cargo',
      'autorizado_em', u.cadastro->'autorizacao'->>'autorizado_em', 'pedido_por', u.cadastro->>'nome');
  end if;
  return null;
end $$;

-- a direção toca em "Autorizo": grava data e hora
create or replace function public.autorizar_empresa(p_token text) returns jsonb language plpgsql security definer set search_path to 'public'
as $$
declare n int := 0; m int := 0; quando text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS"-03:00"');
begin
  if coalesce(length(p_token),0) < 30 then raise exception 'Link inválido'; end if;
  update empresas set autorizacao = autorizacao || jsonb_build_object('autorizado_em', quando)
   where autorizacao->>'token' = p_token and coalesce(autorizacao->>'autorizado_em','') = '';
  get diagnostics n = row_count;
  update perfis set cadastro = jsonb_set(cadastro, '{autorizacao}', (cadastro->'autorizacao') || jsonb_build_object('autorizado_em', quando))
   where cadastro->'autorizacao'->>'token' = p_token and coalesce(cadastro->'autorizacao'->>'autorizado_em','') = '';
  get diagnostics m = row_count;
  if n + m = 0 and ver_autorizacao(p_token) is null then raise exception 'Link inválido ou vencido'; end if;
  return ver_autorizacao(p_token);
end $$;

-- Assistente: vendedor ou gestão liga o modo de uso
create or replace function public.definir_modo(p_empresa uuid, p_modo text) returns void language plpgsql security definer set search_path to 'public'
as $$
begin
  if not (coalesce(papel(),'') in ('gestor','supervisor') or eh_minha_carteira(p_empresa)) then raise exception 'Sem permissão'; end if;
  if p_modo not in ('coleta','completo') then raise exception 'Modo inválido'; end if;
  update empresas set modo = p_modo where id = p_empresa;
  if not found then raise exception 'Empresa não encontrada'; end if;
end $$;

-- Assistente: app do cliente na ficha (modo, autorização, locais, responsáveis, frota, acessos)
create or replace function public.ac_app_cliente(p_empresa uuid) returns jsonb language plpgsql stable security definer set search_path to 'public'
as $$
declare e empresas%rowtype;
begin
  if not (coalesce(papel(),'') in ('gestor','supervisor','logistica','recebimento') or eh_minha_carteira(p_empresa)) then raise exception 'Sem permissão'; end if;
  select * into e from empresas where id = p_empresa;
  if not found then return null; end if;
  return jsonb_build_object(
    'modo', e.modo, 'razao_social', e.razao_social, 'cnpj', e.cnpj, 'autorizacao', e.autorizacao,
    'locais', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'nome', l.nome, 'endereco', l.endereco, 'bairro', l.bairro, 'cidade', l.cidade,
        'responsavel', l.responsavel, 'frota', l.frota,
        'andamento', (select count(*) from pedidos p where p.local_id = l.id and p.status not in ('Devolvido','Cancelado')),
        'ult_pedido', (select max(p.criado_em) from pedidos p where p.local_id = l.id)) order by l.nome)
      from locais l where l.empresa_id = e.id), '[]'::jsonb),
    'acessos', coalesce((select jsonb_agg(jsonb_build_object('nome', coalesce(nullif(u.cadastro->>'nome',''), u.email), 'funcao', u.cadastro->>'funcao',
        'email', u.email, 'telefone', u.cadastro->>'telefone', 'local_id', u.local_id) order by u.local_id nulls first)
      from perfis u where u.empresa_id = e.id and u.papel = 'cliente' and u.ativo), '[]'::jsonb));
end $$;

-- aprovação (app de Coleta): cria empresa com razão social, endereço e autorização, local com responsável,
-- liga a pessoa ao local (direção = todos) e respeita até 3 acessos por local
drop function if exists public.aprovar(uuid, uuid, uuid);
create or replace function public.aprovar(p uuid, p_vendedor uuid default null, p_empresa uuid default null, p_local uuid default null)
returns void language plpgsql security definer set search_path to 'public'
as $$
declare r perfis%rowtype; c jsonb; e uuid; l uuid; dir boolean; resp jsonb;
begin
  if coalesce(papel(), '') <> 'gestor' then raise exception 'Sem permissão'; end if;
  select * into r from perfis where id = p for update;
  if not found then raise exception 'Cadastro não encontrado'; end if;
  if r.ativo or r.empresa_id is not null then raise exception 'Este cadastro já foi aprovado'; end if;
  if r.papel <> 'cliente' then raise exception 'Só cadastro de cliente passa por aprovação'; end if;
  if eh_cadastro_equipe(p) then
    raise exception 'Este cadastro é da equipe Alta Performance. Libere em Mais › Usuários e cargos.';
  end if;
  if p_vendedor is not null and not exists (select 1 from perfis where id = p_vendedor and papel = 'vendedor' and ativo) then
    raise exception 'Vendedor inválido';
  end if;
  c := coalesce(r.cadastro, '{}'::jsonb);
  dir := coalesce(c->>'funcao','') ilike 'diretor%';
  resp := jsonb_build_object('nome', left(coalesce(c->>'nome',''), 80), 'funcao', left(coalesce(c->>'funcao',''), 60),
                             'whatsapp', left(regexp_replace(coalesce(c->>'telefone',''), '\D', '', 'g'), 15));
  if p_empresa is not null then
    if not exists (select 1 from empresas where id = p_empresa) then raise exception 'Empresa não encontrada'; end if;
    e := p_empresa;
    if p_vendedor is not null then update empresas set vendedor_id = p_vendedor where id = e; end if;
    if p_local is not null then
      if not exists (select 1 from locais where id = p_local and empresa_id = e) then raise exception 'Local não encontrado nesta empresa'; end if;
      l := p_local;
    elsif not dir then
      select id into l from locais where empresa_id = e and lower(btrim(nome)) = lower(btrim(coalesce(c->>'local',''))) limit 1;
      if l is null and coalesce(btrim(c->>'local'),'') <> '' then
        insert into locais (empresa_id, nome, endereco, bairro, cidade, responsavel)
          values (e, left(btrim(c->>'local'), 120), left(coalesce(c->>'local_endereco', c->>'endereco'), 160),
                  left(coalesce(c->>'local_bairro', c->>'bairro'), 80), left(coalesce(c->>'local_cidade', c->>'cidade'), 80), resp)
          returning id into l;
      end if;
      if l is null then select id into l from locais where empresa_id = e order by nome limit 1; end if;
    end if;
  else
    if coalesce(trim(c->>'empresa'), '') = '' or coalesce(trim(c->>'local'), '') = '' then
      raise exception 'Cadastro incompleto: faltam empresa ou local de coleta';
    end if;
    insert into empresas (nome, razao_social, cnpj, endereco, bairro, cidade, vendedor_id, modo, autorizacao)
      values (left(trim(c->>'empresa'), 120), left(nullif(trim(c->>'razao_social'),''), 160), left(c->>'cnpj', 20),
              left(c->>'endereco', 160), left(c->>'bairro', 80), left(c->>'cidade', 80), p_vendedor, 'coleta',
              case when jsonb_typeof(c->'autorizacao') = 'object' then c->'autorizacao' else null end)
      returning id into e;
    insert into locais (empresa_id, nome, endereco, bairro, cidade, responsavel)
      values (e, left(trim(c->>'local'), 120), left(coalesce(c->>'local_endereco', c->>'endereco'), 160),
              left(coalesce(c->>'local_bairro', c->>'bairro'), 80), left(coalesce(c->>'local_cidade', c->>'cidade'), 80), resp)
      returning id into l;
  end if;
  if dir and p_local is null then l := null; end if;
  if (select count(*) from perfis where empresa_id = e and papel = 'cliente' and ativo and local_id is not distinct from l) >= 3 then
    raise exception '%', case when l is null then 'A direção desta empresa já tem 3 acessos. Desative um antes de liberar outro.'
                              else 'Este local já tem 3 acessos. Desative um antes de liberar outro.' end;
  end if;
  update perfis set empresa_id = e, local_id = l, ativo = true where id = p;
end $$;

revoke all on function public.meu_local() from anon;
revoke all on function public.salvar_local(jsonb) from anon, public;
revoke all on function public.acessos_empresa() from anon, public;
revoke all on function public.link_autorizacao() from anon, public;
revoke all on function public.definir_modo(uuid, text) from anon, public;
revoke all on function public.ac_app_cliente(uuid) from anon, public;
revoke all on function public.aprovar(uuid, uuid, uuid, uuid) from anon, public;
grant execute on function public.salvar_local(jsonb), public.acessos_empresa(), public.link_autorizacao(),
  public.definir_modo(uuid, text), public.ac_app_cliente(uuid), public.aprovar(uuid, uuid, uuid, uuid) to authenticated;
grant execute on function public.ver_autorizacao(text), public.autorizar_empresa(text) to anon, authenticated;
