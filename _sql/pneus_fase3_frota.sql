-- Fase 3 · Frota e movimentos (app /pneus) — NÃO aplicado até o ok do Denilson
-- Tabelas novas: veiculos, movimentos. Pneus ganham veiculo_id e posicao (onde está montado agora).
-- Empresas ganham id_veiculo ('placa' ou 'carro'): como a empresa identifica os veículos.

alter table empresas add column if not exists id_veiculo text default 'placa' check (id_veiculo in ('placa','carro'));

create table if not exists veiculos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  local_id uuid references locais(id) on delete set null,
  tipo text not null check (tipo in ('urbano','rodoviario','micro','toco','truck','bitruck','cavalo','carreta')),
  numero text, placa text, modelo text,
  km integer check (km is null or km between 0 and 9999999),
  ativo boolean not null default true,
  criado_por uuid default auth.uid(), criado_em timestamptz not null default now()
);
create index if not exists veiculos_emp on veiculos(empresa_id);

alter table pneus add column if not exists veiculo_id uuid references veiculos(id) on delete set null;
alter table pneus add column if not exists posicao text;
create unique index if not exists pneus_posicao_uk on pneus(veiculo_id, posicao) where veiculo_id is not null;

create table if not exists movimentos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  local_id uuid references locais(id) on delete set null,
  veiculo_id uuid not null references veiculos(id) on delete cascade,
  tipo text not null check (tipo in ('instalacao','troca','rodizio','retirada')),
  posicao text not null, posicao_destino text,
  pneu_sai uuid references pneus(id) on delete set null,
  pneu_entra uuid references pneus(id) on delete set null,
  motivo text, destino text, sulco_sai numeric(4,1),
  km integer, libras integer check (libras is null or libras between 30 and 200),
  alinhamento boolean, balanceamento boolean, obs text,
  data date not null default (now() at time zone 'America/Sao_Paulo')::date,
  criado_por uuid default auth.uid(), criado_em timestamptz not null default now()
);
create index if not exists movimentos_veic on movimentos(veiculo_id, criado_em desc);

alter table veiculos enable row level security;
alter table movimentos enable row level security;

-- quem pode ver: equipe interna, cliente da empresa (direção vê tudo; local vê o seu) e vendedor da carteira
create or replace function pode_ver_frota(emp uuid, loc uuid) returns boolean language sql stable security definer set search_path = public as $$
  select papel() in ('logistica','gestor','recebimento','supervisor')
      or (papel() = 'cliente' and emp = minha_empresa() and (meu_local() is null or loc = meu_local()))
      or eh_minha_carteira(emp) $$;

drop policy if exists veiculos_ver on veiculos;
create policy veiculos_ver on veiculos for select using (pode_ver_frota(empresa_id, local_id));
drop policy if exists movimentos_ver on movimentos;
create policy movimentos_ver on movimentos for select using (pode_ver_frota(empresa_id, local_id));

-- pneu montado num veículo do local passa a ser visto pelo local (além dos pneus dos pedidos do local)
drop policy if exists pneus_ver on pneus;
create policy pneus_ver on pneus for select using (
  papel() in ('logistica','gestor','recebimento','supervisor','motorista')
  or (papel() = 'cliente' and empresa_id = minha_empresa() and (meu_local() is null
      or exists (select 1 from pedido_pneus x join pedidos p on p.id = x.pedido_id where x.pneu_id = pneus.id and p.local_id = meu_local())
      or exists (select 1 from veiculos v where v.id = pneus.veiculo_id and v.local_id = meu_local())
      or exists (select 1 from movimentos m where m.pneu_sai = pneus.id and m.local_id = meu_local())))
  or eh_minha_carteira(empresa_id));

-- direção define se identifica por placa ou nº do carro
create or replace function definir_id_veiculo(p_tipo text) returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(papel(),'') <> 'cliente' or minha_empresa() is null or meu_local() is not null then raise exception 'Só a direção da empresa muda isso.'; end if;
  if p_tipo not in ('placa','carro') then raise exception 'Opção inválida'; end if;
  update empresas set id_veiculo = p_tipo where id = minha_empresa();
end $$;

create or replace function salvar_veiculo(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare emp uuid := minha_empresa(); ml uuid := meu_local(); vid uuid := nullif(p->>'id','')::uuid; loc uuid := nullif(p->>'local_id','')::uuid;
  nu text := upper(left(btrim(coalesce(p->>'numero','')),20)); pl text := upper(regexp_replace(coalesce(p->>'placa',''),'[^A-Za-z0-9]','','g'));
  vkm integer := nullif(regexp_replace(coalesce(p->>'km',''),'\D','','g'),'')::integer;
begin
  if coalesce(papel(),'') <> 'cliente' or emp is null then raise exception 'Sem permissão'; end if;
  if ml is not null then loc := ml; end if;
  if loc is null or not exists (select 1 from locais where id = loc and empresa_id = emp) then raise exception 'Escolha o local do veículo.'; end if;
  if nu = '' and pl = '' then raise exception 'Informe a placa ou o número do carro.'; end if;
  if pl <> '' and pl !~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$' then raise exception 'Placa inválida: %', pl; end if;
  if exists (select 1 from veiculos where empresa_id = emp and ativo and id is distinct from vid and ((pl <> '' and placa = pl) or (nu <> '' and numero = nu))) then
    raise exception 'Já existe um veículo com essa placa ou número.'; end if;
  if vid is null then
    insert into veiculos (empresa_id, local_id, tipo, numero, placa, modelo, km)
      values (emp, loc, p->>'tipo', nullif(nu,''), nullif(pl,''), left(nullif(btrim(p->>'modelo'),''),60), vkm) returning id into vid;
  else
    if not exists (select 1 from veiculos where id = vid and empresa_id = emp and (ml is null or local_id = ml)) then raise exception 'Veículo não encontrado'; end if;
    if exists (select 1 from pneus where veiculo_id = vid) and (select tipo from veiculos where id = vid) <> p->>'tipo' then
      raise exception 'Para mudar o tipo, retire antes os pneus do veículo.'; end if;
    update veiculos set local_id = loc, tipo = p->>'tipo', numero = nullif(nu,''), placa = nullif(pl,''), modelo = left(nullif(btrim(p->>'modelo'),''),60),
      km = nullif(greatest(coalesce(vkm, 0), coalesce(veiculos.km, 0)), 0) where id = vid;
  end if;
  return vid;
end $$;

-- um movimento: instalação, troca, rodízio ou retirada
create or replace function registrar_movimento(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare emp uuid := minha_empresa(); ml uuid := meu_local(); v veiculos; tp text := p->>'tipo'; pos text := p->>'posicao'; dest text := nullif(p->>'posicao_destino','');
  sai uuid; entra uuid; outro uuid; fg text := regexp_replace(coalesce(p->>'fogo',''),'\D','','g'); dt text := nullif(p->>'dot','');
  vkm integer := nullif(regexp_replace(coalesce(p->>'km',''),'\D','','g'),'')::integer; mid uuid;
begin
  if coalesce(papel(),'') <> 'cliente' or emp is null then raise exception 'Sem permissão'; end if;
  select * into v from veiculos where id = (p->>'veiculo_id')::uuid and empresa_id = emp and ativo;
  if v.id is null or (ml is not null and v.local_id is distinct from ml) then raise exception 'Veículo não encontrado'; end if;
  if tp not in ('instalacao','troca','rodizio','retirada') then raise exception 'Movimento inválido'; end if;
  if coalesce(pos,'') = '' then raise exception 'Escolha a posição.'; end if;
  if vkm is not null and v.km is not null and vkm < v.km then raise exception 'O km informado (%) é menor que o último registrado (%).', vkm, v.km; end if;
  select id into sai from pneus where veiculo_id = v.id and posicao = pos;

  if tp in ('troca','retirada','rodizio') and sai is null then raise exception 'Não há pneu nessa posição.'; end if;
  if tp = 'instalacao' and sai is not null then raise exception 'Essa posição já tem pneu. Use Troca.'; end if;

  if tp in ('instalacao','troca') then
    if fg !~ '^[0-9]{5,9}$' then raise exception 'Número de fogo tem de ter de 5 a 9 dígitos.'; end if;
    if dt is not null and not dot_ok(dt) then raise exception 'DOT inválido: %', dt; end if;
    select id into entra from pneus where empresa_id = emp and fogo = fg;
    if entra is null then
      insert into pneus (empresa_id, fogo, marca, modelo, medida, dot, criado_por)
        values (emp, fg, nullif(p->>'marca',''), nullif(p->>'modelo',''), nullif(p->>'medida',''), dt, auth.uid()) returning id into entra;
    else
      if exists (select 1 from pneus where id = entra and veiculo_id is not null) then
        raise exception 'O pneu % já está montado em outro lugar. Retire antes ou use Rodízio.', fg; end if;
      update pneus set marca = coalesce(nullif(p->>'marca',''), marca), modelo = coalesce(nullif(p->>'modelo',''), modelo),
        medida = coalesce(nullif(p->>'medida',''), medida), dot = coalesce(dt, dot) where id = entra;
    end if;
  end if;

  if tp = 'rodizio' then
    if coalesce(dest,'') = '' or dest = pos then raise exception 'Escolha a posição de destino.'; end if;
    select id into outro from pneus where veiculo_id = v.id and posicao = dest;
    update pneus set posicao = null where id in (sai, outro);
    update pneus set posicao = dest where id = sai;
    if outro is not null then update pneus set posicao = pos where id = outro; end if;
    entra := outro;
  else
    if sai is not null then update pneus set veiculo_id = null, posicao = null where id = sai; end if;
    if entra is not null then update pneus set veiculo_id = v.id, posicao = pos where id = entra; end if;
  end if;

  insert into movimentos (empresa_id, local_id, veiculo_id, tipo, posicao, posicao_destino, pneu_sai, pneu_entra, motivo, destino, sulco_sai, km, libras,
                          alinhamento, balanceamento, obs, data)
  values (emp, v.local_id, v.id, tp, pos, dest, sai, entra, left(nullif(p->>'motivo',''),80), left(nullif(p->>'destino',''),40),
          nullif(p->>'sulco','')::numeric, vkm, nullif(p->>'libras','')::integer, (p->>'alinhamento')::boolean, (p->>'balanceamento')::boolean,
          left(nullif(p->>'obs',''),300), coalesce(nullif(p->>'data','')::date, (now() at time zone 'America/Sao_Paulo')::date))
  returning id into mid;
  if vkm is not null then update veiculos set km = vkm where id = v.id; end if;
  return mid;
end $$;

revoke all on function definir_id_veiculo(text), salvar_veiculo(jsonb), registrar_movimento(jsonb) from anon;
grant execute on function definir_id_veiculo(text), salvar_veiculo(jsonb), registrar_movimento(jsonb), pode_ver_frota(uuid, uuid) to authenticated;
