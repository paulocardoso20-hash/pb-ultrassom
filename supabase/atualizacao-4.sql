-- =========================================================
-- P&B Ultrassom — Atualização 4: fotos e vídeos do defeito
-- O cliente anexa no pedido de visita; só a equipe vê, pelo painel.
-- Rodar uma vez no SQL Editor do Supabase. Pode rodar de novo sem problema.
-- =========================================================

-- 1) Lista de arquivos em cada pedido
alter table public.agendamentos add column if not exists anexos text[] not null default '{}';
alter table public.agendamentos drop constraint if exists agendamentos_anexos_check;
alter table public.agendamentos add constraint agendamentos_anexos_check check (
  cardinality(anexos) <= 5
  and array_to_string(anexos, ',', '?') ~ '^([0-9a-f-]{36}\.[a-z0-9]{3,4}(,|$))*$'
);
-- o site informa o id do pedido para montar o link do painel na mensagem do WhatsApp
grant insert (id, anexos) on public.agendamentos to anon, authenticated;
grant update (anexos) on public.agendamentos to authenticated;

-- 2) Área privada dos arquivos (25 MB cada, só foto e vídeo)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chamados', 'chamados', false, 26214400,
        array['image/jpeg','image/png','image/webp','image/heic','image/heif',
              'video/mp4','video/quicktime','video/webm','video/3gpp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Freio contra abuso e contra estourar o plano grátis (1 GB no total):
-- no máximo 60 arquivos por hora e 700 MB guardados nesta área.
create or replace function public.pode_anexar() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where created_at > now() - interval '1 hour') < 60
     and coalesce(sum((metadata->>'size')::bigint), 0) < 734003200
  from storage.objects where bucket_id = 'chamados';
$$;
revoke all on function public.pode_anexar() from public;
grant execute on function public.pode_anexar() to anon, authenticated;

-- 3) Visitante só envia; equipe vê e apaga
drop policy if exists "chamados: enviar" on storage.objects;
create policy "chamados: enviar" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'chamados'
              and name ~ '^[0-9a-f-]{36}\.[a-z0-9]{3,4}$'
              and public.pode_anexar());
drop policy if exists "chamados: ver" on storage.objects;
create policy "chamados: ver" on storage.objects for select to authenticated
  using (bucket_id = 'chamados' and public.e_equipe());
drop policy if exists "chamados: apagar" on storage.objects;
create policy "chamados: apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'chamados' and public.e_equipe());

select 'ok' as resultado, (select count(*) from storage.buckets where id = 'chamados') as area_criada;
