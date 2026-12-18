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
--  - A cliente acompanha o pedido pela função consultar_pedido, informando o
--    código e os 4 últimos dígitos do telefone. Ela vê só a situação, os itens,
--    os valores e a mensagem da loja: nada de telefone completo ou endereço.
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

-- campos da confirmação pela loja (versão 2: acompanhamento pelo site)
alter table public.pedidos add column if not exists confirmado_em    timestamptz;
alter table public.pedidos add column if not exists valor_confirmado numeric(10,2) check (valor_confirmado >= 0);
alter table public.pedidos add column if not exists msg_cliente      text check (char_length(msg_cliente) <= 500);

-- pagamento (versão 3): PIX pelo site ou pagar na loja/entrega
alter table public.pedidos add column if not exists pagamento       text not null default 'na_loja'
                                                                    check (pagamento in ('pix_site','na_loja'));
alter table public.pedidos add column if not exists forma_pagamento text check (forma_pagamento in ('dinheiro','pix','debito','credito'));
alter table public.pedidos add column if not exists troco_para      numeric(10,2) check (troco_para >= 0 and troco_para < 100000);
alter table public.pedidos add column if not exists pago_em         timestamptz;

-- PIX pelo Mercado Pago (versão 4): cobrança com prazo de 5 minutos, confirmada automaticamente
alter table public.pedidos add column if not exists mp_pagamento_id text;
alter table public.pedidos add column if not exists pix_copia_cola  text;
alter table public.pedidos add column if not exists pix_qr_base64   text;
alter table public.pedidos add column if not exists pix_expira_em   timestamptz;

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
    v_pag     text := coalesce(nullif(p->>'pagamento', ''), 'na_loja');
    v_forma   text := nullif(p->>'forma', '');
    v_troco   numeric;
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

    if v_pag not in ('pix_site','na_loja') then
        raise exception 'Forma de pagamento inválida.' using errcode = 'P0001';
    end if;
    if v_pag = 'pix_site' then
        v_forma := 'pix';
    elsif v_forma is not null and v_forma not in ('dinheiro','pix','debito','credito') then
        raise exception 'Forma de pagamento inválida.' using errcode = 'P0001';
    end if;
    if v_forma = 'dinheiro' and v_pag = 'na_loja' then
        v_troco := nullif(p->>'troco', '')::numeric;
        if v_troco is not null and (v_troco < 0 or v_troco >= 100000) then v_troco := null; end if;
    end if;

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
                                itens, subtotal, desconto, frete, total, pagamento, forma_pagamento, troco_para,
                                pix_expira_em)
    values (v_codigo, v_nome, v_tel, v_entrega,
            left(nullif(btrim(p->>'endereco'), ''), 300),
            left(nullif(btrim(p->>'cidade'), ''), 120),
            left(nullif(btrim(p->>'observacao'), ''), 500),
            v_itens,
            greatest(0, least(999999, coalesce((p->>'subtotal')::numeric, 0))),
            greatest(0, least(999999, coalesce((p->>'desconto')::numeric, 0))),
            greatest(0, least(999999, coalesce((p->>'frete')::numeric, 0))),
            greatest(0, least(999999, coalesce((p->>'total')::numeric, 0))),
            v_pag, v_forma, v_troco,
            case when v_pag = 'pix_site' then now() + interval '5 minutes' end);
    return v_codigo;
end $$;

revoke all on function public.criar_pedido(jsonb) from public;
grant execute on function public.criar_pedido(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Função que a cliente usa para acompanhar o pedido no site
-- Precisa do código E dos 4 últimos dígitos do telefone; devolve só o necessário.
-- ---------------------------------------------------------------------
create or replace function public.consultar_pedido(p_codigo text, p_final_tel text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
    select jsonb_build_object(
        'codigo',           p.codigo,
        'status',           case when p.pagamento = 'pix_site' and p.pago_em is null and p.status in ('novo','recebido')
                                      and p.pix_expira_em < now() then 'cancelado' else p.status end,
        'expirado',         (p.pagamento = 'pix_site' and p.pago_em is null and p.pix_expira_em < now()),
        'entrega',          p.entrega,
        'cidade',           p.cidade,
        'primeiro_nome',    split_part(p.cliente_nome, ' ', 1),
        'criado_em',        p.criado_em,
        'atualizado_em',    p.atualizado_em,
        'confirmado_em',    p.confirmado_em,
        'itens',            (select coalesce(jsonb_agg(jsonb_build_object(
                                 'nome', i->>'nome', 'cor', i->>'cor', 'metros', i->'metros', 'kit', i->'kit', 'preco', i->'preco')), '[]'::jsonb)
                             from jsonb_array_elements(p.itens) i),
        'subtotal',         p.subtotal,
        'desconto',         p.desconto,
        'frete',            p.frete,
        'total',            p.total,
        'valor_confirmado', p.valor_confirmado,
        'msg_cliente',      p.msg_cliente,
        'pagamento',        p.pagamento,
        'forma_pagamento',  p.forma_pagamento,
        'troco_para',       p.troco_para,
        'pago_em',          p.pago_em,
        'pix_expira_em',    p.pix_expira_em,
        'pix_copia_cola',   case when p.pago_em is null and p.pix_expira_em > now() then p.pix_copia_cola end,
        'pix_qr_base64',    case when p.pago_em is null and p.pix_expira_em > now() then p.pix_qr_base64 end,
        'agora',            now()
    )
    from public.pedidos p
    where p.codigo = upper(btrim(coalesce(p_codigo, '')))
      and char_length(regexp_replace(coalesce(p_final_tel, ''), '\D', '', 'g')) = 4
      and right(p.cliente_telefone, 4) = regexp_replace(p_final_tel, '\D', '', 'g')
    limit 1;
$$;

revoke all on function public.consultar_pedido(text, text) from public;
grant execute on function public.consultar_pedido(text, text) to anon, authenticated;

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
grant update (status, venda_pdv, obs_loja, confirmado_em, valor_confirmado, msg_cliente, pago_em) on public.pedidos to authenticated;

-- ---------------------------------------------------------------------
-- PIX não pago em 5 minutos: o pedido é cancelado sozinho (a cada minuto).
-- Se o pagamento chegar depois (o Mercado Pago avisa), a função "pix" reabre o pedido.
-- ---------------------------------------------------------------------
create or replace function public.cancelar_pix_vencidos()
returns integer
language sql
security definer
set search_path = public
as $$
    with c as (
        update public.pedidos
           set status = 'cancelado',
               msg_cliente = coalesce(msg_cliente, 'O tempo para pagar o PIX acabou e o pedido foi cancelado. Se quiser, faça o pedido de novo.')
         where pagamento = 'pix_site' and pago_em is null
           and status in ('novo','recebido') and pix_expira_em < now() - interval '30 seconds'
        returning 1)
    select count(*)::int from c;
$$;
revoke all on function public.cancelar_pix_vencidos() from public, anon, authenticated;

do $$
begin
    create extension if not exists pg_cron;
    if exists (select 1 from cron.job where jobname = 'cancelar-pix-vencidos') then
        perform cron.unschedule('cancelar-pix-vencidos');
    end if;
    perform cron.schedule('cancelar-pix-vencidos', '* * * * *', 'select public.cancelar_pix_vencidos()');
exception when others then
    raise notice 'pg_cron indisponível (%): o cancelamento fica por conta do site e da função pix.', sqlerrm;
end $$;
