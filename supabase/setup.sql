-- =====================================================================
-- Casa dos Tecidos — configuração do Supabase
--
-- Como usar: Supabase → SQL Editor → New query → cole TODO este arquivo,
-- troque o e-mail na seção 3 e clique em "Run". Pode rodar de novo sem problema.
-- =====================================================================

-- 1. Tabela com o conteúdo do site (tecidos, configurações e inspirações)
create table if not exists public.site_content (
    key         text primary key check (key in ('fabrics', 'config', 'inspirations')),
    data        jsonb not null,
    updated_at  timestamptz not null default now()
);

-- 2. Lista de administradores (só esses e-mails podem alterar o site)
create table if not exists public.site_admins (
    email text primary key
);

-- 3. >>> TROQUE PELO E-MAIL DO LOJISTA (o mesmo do usuário criado em Authentication) <<<
insert into public.site_admins (email)
values ('troque-pelo-seu-email@exemplo.com')
on conflict (email) do nothing;

-- Função auxiliar: o usuário logado é administrador?
create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1 from public.site_admins
        where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    );
$$;

-- 4. Regras de segurança (Row Level Security)
alter table public.site_content enable row level security;
alter table public.site_admins  enable row level security;

drop policy if exists "Conteúdo é público para leitura" on public.site_content;
create policy "Conteúdo é público para leitura"
    on public.site_content for select
    using (true);

drop policy if exists "Somente admins inserem conteúdo" on public.site_content;
create policy "Somente admins inserem conteúdo"
    on public.site_content for insert
    to authenticated
    with check (public.is_site_admin());

drop policy if exists "Somente admins alteram conteúdo" on public.site_content;
create policy "Somente admins alteram conteúdo"
    on public.site_content for update
    to authenticated
    using (public.is_site_admin())
    with check (public.is_site_admin());

drop policy if exists "Somente admins apagam conteúdo" on public.site_content;
create policy "Somente admins apagam conteúdo"
    on public.site_content for delete
    to authenticated
    using (public.is_site_admin());

-- site_admins não tem nenhuma policy: ninguém lê nem altera essa lista pelo site
-- (só pelo painel do Supabase).

-- Permissões de acesso às tabelas (as regras acima continuam valendo por cima delas)
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;
revoke all on public.site_admins from anon, authenticated;
grant execute on function public.is_site_admin() to anon, authenticated;

-- 5. Armazenamento de imagens (fotos de tecidos, inspirações, banner, logo)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagens', 'imagens', true, 5242880, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do update
    set public = true,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

-- O bucket é público: as imagens abrem pelo link direto, sem precisar de regra de leitura
-- (e sem permitir que visitantes listem os arquivos).
drop policy if exists "Imagens são públicas" on storage.objects;

drop policy if exists "Somente admins enviam imagens" on storage.objects;
create policy "Somente admins enviam imagens"
    on storage.objects for insert
    to authenticated
    with check (bucket_id = 'imagens' and public.is_site_admin());

drop policy if exists "Somente admins alteram imagens" on storage.objects;
create policy "Somente admins alteram imagens"
    on storage.objects for update
    to authenticated
    using (bucket_id = 'imagens' and public.is_site_admin());

drop policy if exists "Somente admins apagam imagens" on storage.objects;
create policy "Somente admins apagam imagens"
    on storage.objects for delete
    to authenticated
    using (bucket_id = 'imagens' and public.is_site_admin());
