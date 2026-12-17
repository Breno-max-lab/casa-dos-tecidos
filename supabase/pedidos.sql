-- =====================================================================
-- Casa dos Tecidos — pedidos do site (para o PDV da loja)
--
-- Rode DEPOIS do setup.sql: Supabase → SQL Editor → New query → cole TODO
-- este arquivo → Run. Pode rodar de novo sem problema.
--
-- Como funciona:
--  - O visitante NÃO grava direto na tabela: ele chama a função criar_pedido,
--    que valida os dados, limita pedidos repetidos e devolve o código do pedido.
--  - Ninguém de fora consegue ler os pedidos (dados de clientes).
--  - Só o lojista (e-mail em site_admins) lê e altera, pelo PDV.
-- =====================================================================

create table if not exists public.pedidos (
    id                uuid primary key default gen_random_uuid(),
    codigo            text unique not null,
    criado_em         timestamptz not null default now(),
    atualizado_em     timestamptz not null default now(),
    status            text not null default 'novo'
                      check (status in ('novo','recebido','separando','pronto','saiu','entregue','cancelado')),
    cliente_nome      text not null check (char_length(cliente_nome) between 2 and 80),
    cliente_telefone  text not null check (cliente_telefone ~ '^[0-9]{10,13}$'),
    entrega           text not null check (entrega in ('retirada','entrega_local','envio_fluvial')),
    endereco          text check (char_length(endereco) <= 300),
    cidade            text check (char_length(cidade) <= 120),
    observacao        text check (char_length(observacao) <= 500),
    itens             jsonb not null check (jsonb_typeof(itens) = 'array'),
    subtotal          numeric(10,2) not null default 0,
    desconto          numeric(10,2) not null default 0,
    frete             numeric(10,2) not null default 0,
    total             numeric(10,2) not null default 0,
    venda_pdv         integer,
    obs_loja          text check (char_length(obs_loja) <= 500)
);

create index if not exists pedidos_criado_em_idx on public.pedidos (criado_em desc);
create index if not exists pedidos_telefone_idx  on public.pedidos (cliente_telefone, criado_em desc);

-- atualiza "atualizado_em" a cada alteração
create or replace function public.pedidos_touch()
returns trigger language plpgsql set search_path = public as $$
begin
    new.atualizado_em := now();
    return new;
end $$;

drop trigger if exists pedidos_touch on public.pedidos;
create trigger pedidos_touch before update on public.pedidos
    for each row execute function public.pedidos_touch();

-- ---------------------------------------------------------------------
-- Função que o site chama para registrar um pedido
-- ---------------------------------------------------------------------
create or replace function public.criar_pedido(p jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
    v_nome    text := btrim(coalesce(p->>'nome', ''));
    v_tel     text := regexp_replace(coalesce(p->>'telefone', ''), '\D', '', 'g');
    v_entrega text := coalesce(p->>'entrega', 'retirada');
    v_itens   jsonb := p->'itens';
    v_item    jsonb;
    v_codigo  text;
    v_num     numeric;
begin
    if char_length(v_nome) < 2 or char_length(v_nome) > 80 then
        raise exception 'Informe seu nome.' using errcode = 'P0001';
    end if;
    if char_length(v_tel) < 10 or char_length(v_tel) > 13 then
        raise exception 'Informe um WhatsApp com DDD.' using errcode = 'P0001';
    end if;
    if v_entrega not in ('retirada','entrega_local','envio_fluvial') then
        raise exception 'Forma de entrega inválida.' using errcode = 'P0001';
    end if;
    if v_itens is null or jsonb_typeof(v_itens) <> 'array'
       or jsonb_array_length(v_itens) < 1 or jsonb_array_length(v_itens) > 40
       or octet_length(v_itens::text) > 20000 then
        raise exception 'Lista de itens inválida.' using errcode = 'P0001';
    end if;
    for v_item in select * from jsonb_array_elements(v_itens) loop
        if jsonb_typeof(v_item) <> 'object' or char_length(coalesce(v_item->>'nome','')) < 1 then
            raise exception 'Item inválido na lista.' using errcode = 'P0001';
        end if;
        v_num := (v_item->>'metros')::numeric;
        if v_num is null or v_num <= 0 or v_num > 500 then
            raise exception 'Metragem inválida.' using errcode = 'P0001';
        end if;
    end loop;

    -- contra abuso: no máximo 3 pedidos por telefone em 10 minutos e 60 por hora no total
    if (select count(*) from public.pedidos
        where cliente_telefone = v_tel and criado_em > now() - interval '10 minutes') >= 3 then
        raise exception 'Você já enviou pedidos agora há pouco. Aguarde alguns minutos ou fale pelo WhatsApp.' using errcode = 'P0001';
    end if;
    if (select count(*) from public.pedidos where criado_em > now() - interval '1 hour') >= 60 then
        raise exception 'Muitos pedidos neste momento. Envie pelo WhatsApp.' using errcode = 'P0001';
    end if;

    loop
        v_codigo := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
        exit when not exists (select 1 from public.pedidos where codigo = v_codigo);
    end loop;

    insert into public.pedidos (codigo, cliente_nome, cliente_telefone, entrega, endereco, cidade, observacao,
                                itens, subtotal, desconto, frete, total)
    values (v_codigo, v_nome, v_tel, v_entrega,
            left(nullif(btrim(p->>'endereco'), ''), 300),
            left(nullif(btrim(p->>'cidade'), ''), 120),
            left(nullif(btrim(p->>'observacao'), ''), 500),
            v_itens,
            greatest(0, least(999999, coalesce((p->>'subtotal')::numeric, 0))),
            greatest(0, least(999999, coalesce((p->>'desconto')::numeric, 0))),
            greatest(0, least(999999, coalesce((p->>'frete')::numeric, 0))),
            greatest(0, least(999999, coalesce((p->>'total')::numeric, 0))));
    return v_codigo;
end $$;

revoke all on function public.criar_pedido(jsonb) from public;
grant execute on function public.criar_pedido(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Regras de segurança: só o lojista lê e altera; ninguém apaga pelo site
-- ---------------------------------------------------------------------
alter table public.pedidos enable row level security;

drop policy if exists "Lojista lê pedidos" on public.pedidos;
create policy "Lojista lê pedidos"
    on public.pedidos for select
    to authenticated
    using (public.is_site_admin());

drop policy if exists "Lojista altera pedidos" on public.pedidos;
create policy "Lojista altera pedidos"
    on public.pedidos for update
    to authenticated
    using (public.is_site_admin())
    with check (public.is_site_admin());

revoke all on public.pedidos from anon, authenticated;
grant select on public.pedidos to authenticated;
grant update (status, venda_pdv, obs_loja) on public.pedidos to authenticated;
