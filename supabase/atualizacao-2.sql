-- =====================================================================
-- P&B Ultrassom — atualização 2 (rodar UMA vez, depois do banco.sql)
-- Perfis ADM / Técnico / Clínica, cadastro da clínica (CPF/CNPJ, endereço,
-- e-mails, telefones), pedido de laudo com PDF, preço só interno.
-- =====================================================================

-- ---------- 1) Papéis: cliente → clinica ----------
alter table public.perfis drop constraint if exists perfis_papel_check;
update public.perfis set papel = 'clinica' where papel = 'cliente';
alter table public.perfis alter column papel set default 'clinica';
alter table public.perfis add constraint perfis_papel_check check (papel in ('admin','tecnico','clinica'));
alter table public.perfis add column if not exists quer_ser_tecnico boolean not null default false;

-- ---------- 2) CPF / CNPJ válido (dígitos verificadores) ----------
create or replace function public.documento_valido(doc text) returns boolean
language plpgsql immutable as $$
declare
  d text := regexp_replace(coalesce(doc, ''), '\D', '', 'g');
  s int; r int; i int; p int[];
begin
  if length(d) = 11 then
    if d ~ '^(\d)\1{10}$' then return false; end if;
    s := 0; for i in 1..9 loop s := s + substr(d, i, 1)::int * (11 - i); end loop;
    r := (s * 10) % 11; if r = 10 then r := 0; end if;
    if r <> substr(d, 10, 1)::int then return false; end if;
    s := 0; for i in 1..10 loop s := s + substr(d, i, 1)::int * (12 - i); end loop;
    r := (s * 10) % 11; if r = 10 then r := 0; end if;
    return r = substr(d, 11, 1)::int;
  elsif length(d) = 14 then
    if d ~ '^(\d)\1{13}$' then return false; end if;
    p := array[5,4,3,2,9,8,7,6,5,4,3,2];
    s := 0; for i in 1..12 loop s := s + substr(d, i, 1)::int * p[i]; end loop;
    r := s % 11; r := case when r < 2 then 0 else 11 - r end;
    if r <> substr(d, 13, 1)::int then return false; end if;
    p := array[6,5,4,3,2,9,8,7,6,5,4,3,2];
    s := 0; for i in 1..13 loop s := s + substr(d, i, 1)::int * p[i]; end loop;
    r := s % 11; r := case when r < 2 then 0 else 11 - r end;
    return r = substr(d, 14, 1)::int;
  end if;
  return false;
end $$;

-- ---------- 3) Cadastro da clínica (dados sigilosos: só a própria clínica e o ADM) ----------
create table if not exists public.clinicas (
  id                  uuid primary key references public.perfis(id) on delete cascade,
  nome_clinica        text not null default '',
  documento           text not null default '',   -- só dígitos: CPF (11) ou CNPJ (14)
  email_clinica       text not null default '',
  celular             text not null default '',   -- WhatsApp
  tel_comercial       text not null default '',
  cep                 text not null default '',
  rua                 text not null default '',
  numero              text not null default '',
  complemento         text not null default '',
  bairro              text not null default '',
  cidade              text not null default '',
  uf                  text not null default '',
  whatsapp_verificado boolean not null default false,
  codigo_whatsapp     text not null default upper(substr(md5(random()::text), 1, 6)),
  atualizado_em       timestamptz not null default now()
);

create or replace function public.proteger_clinica() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.atualizado_em := now();
  new.documento := regexp_replace(coalesce(new.documento, ''), '\D', '', 'g');
  new.uf := upper(coalesce(new.uf, ''));
  if new.documento <> '' and not public.documento_valido(new.documento) then
    raise exception 'CPF ou CNPJ inválido';
  end if;
  if auth.uid() is not null and not public.e_admin() then
    if tg_op = 'INSERT' then
      new.id := auth.uid();
      new.whatsapp_verificado := false;
    else
      new.id := old.id;
      new.codigo_whatsapp := old.codigo_whatsapp;
      -- trocou o celular? precisa verificar de novo
      new.whatsapp_verificado := old.whatsapp_verificado
        and regexp_replace(new.celular, '\D', '', 'g') = regexp_replace(old.celular, '\D', '', 'g');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists proteger_clinica on public.clinicas;
create trigger proteger_clinica before insert or update on public.clinicas
  for each row execute function public.proteger_clinica();

alter table public.clinicas enable row level security;
drop policy if exists "clinicas: ver" on public.clinicas;
create policy "clinicas: ver" on public.clinicas for select to authenticated
  using (id = auth.uid() or public.e_admin());
drop policy if exists "clinicas: criar" on public.clinicas;
create policy "clinicas: criar" on public.clinicas for insert to authenticated
  with check (id = auth.uid() or public.e_admin());
drop policy if exists "clinicas: editar" on public.clinicas;
create policy "clinicas: editar" on public.clinicas for update to authenticated
  using (id = auth.uid() or public.e_admin()) with check (id = auth.uid() or public.e_admin());
grant select, insert, update on public.clinicas to authenticated;

create or replace function public.cadastro_completo(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select c.nome_clinica <> '' and public.documento_valido(c.documento) and c.email_clinica like '%_@_%'
       and length(regexp_replace(c.celular, '\D', '', 'g')) between 10 and 11
       and length(regexp_replace(c.tel_comercial, '\D', '', 'g')) between 10 and 11
       and length(regexp_replace(c.cep, '\D', '', 'g')) = 8
       and c.rua <> '' and c.numero <> '' and c.cidade <> '' and length(c.uf) = 2
    from public.clinicas c where c.id = uid), false)
$$;
grant execute on function public.cadastro_completo(uuid) to authenticated;

-- lista de clínicas para o técnico/ADM escolher ao abrir uma OS
create or replace function public.lista_clinicas()
returns table (id uuid, nome text, cidade text, celular text)
language sql stable security definer set search_path = public as $$
  select c.id, coalesce(nullif(c.nome_clinica, ''), p.nome), c.cidade, c.celular
  from public.clinicas c join public.perfis p on p.id = c.id
  where public.e_equipe() and p.papel = 'clinica'
  order by 2
$$;
revoke all on function public.lista_clinicas() from public;
grant execute on function public.lista_clinicas() to authenticated;

-- novo login → cria o perfil e, se for clínica, o cadastro da clínica
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.perfis (id, nome, telefone, email, quer_ser_tecnico)
  values (new.id, coalesce(m->>'nome', ''), coalesce(m->>'celular', m->>'telefone', ''), new.email,
          coalesce((m->>'quer_ser_tecnico')::boolean, false))
  on conflict (id) do nothing;
  if not coalesce((m->>'quer_ser_tecnico')::boolean, false) then
    begin
      insert into public.clinicas (id, nome_clinica, documento, email_clinica, celular, tel_comercial,
                                   cep, rua, numero, complemento, bairro, cidade, uf)
      values (new.id, coalesce(m->>'nome_clinica', ''), coalesce(m->>'documento', ''), coalesce(m->>'email_clinica', ''),
              coalesce(m->>'celular', ''), coalesce(m->>'tel_comercial', ''), coalesce(m->>'cep', ''),
              coalesce(m->>'rua', ''), coalesce(m->>'numero', ''), coalesce(m->>'complemento', ''),
              coalesce(m->>'bairro', ''), coalesce(m->>'cidade', ''), coalesce(m->>'uf', ''))
      on conflict (id) do nothing;
    exception when others then
      -- dado inválido não impede a conta: o painel pede para completar o cadastro
      insert into public.clinicas (id) values (new.id) on conflict (id) do nothing;
    end;
  end if;
  return new;
end $$;

-- contas que já existiam como cliente ganham um cadastro em branco
insert into public.clinicas (id)
select id from public.perfis where papel = 'clinica' on conflict (id) do nothing;

-- ---------- 4) Ordens de serviço ligadas à clínica + laudos ----------
alter table public.ordens add column if not exists clinica_id uuid references public.perfis(id) on delete set null;
alter table public.ordens add column if not exists tipo_laudo text;
alter table public.ordens add column if not exists data_desejada date;
alter table public.ordens add column if not exists laudo_pdf text;
alter table public.ordens add column if not exists solicitado_pela_clinica boolean not null default false;
create index if not exists ordens_clinica on public.ordens (clinica_id);

drop policy if exists "ordens: clinica ve as suas" on public.ordens;
create policy "ordens: clinica ve as suas" on public.ordens for select to authenticated
  using (clinica_id = auth.uid());
drop policy if exists "historico: clinica ve" on public.os_historico;
create policy "historico: clinica ve" on public.os_historico for select to authenticated
  using (exists (select 1 from public.ordens o where o.numero = os_historico.numero and o.clinica_id = auth.uid()));

-- a clínica pede um laudo → vira uma OS "Calibração e laudo"
create or replace function public.solicitar_laudo(p_marca text, p_modelo text, p_serie text,
                                                  p_tipo text, p_data date, p_obs text)
returns bigint language plpgsql security definer set search_path = public as $$
declare c public.clinicas; n bigint;
begin
  if not exists (select 1 from public.perfis where id = auth.uid() and papel = 'clinica') then
    raise exception 'Só clínicas podem pedir laudo por aqui';
  end if;
  if not public.cadastro_completo() then
    raise exception 'Complete o cadastro da clínica antes de pedir um laudo';
  end if;
  if coalesce(trim(p_marca), '') = '' or coalesce(trim(p_tipo), '') = '' then
    raise exception 'Informe a marca do aparelho e o tipo de laudo';
  end if;
  select * into c from public.clinicas where id = auth.uid();
  insert into public.ordens (cliente_nome, cliente_telefone, clinica, marca, modelo, numero_serie, servico,
                             defeito, tipo_laudo, data_desejada, clinica_id, solicitado_pela_clinica, observacao)
  values (c.nome_clinica, c.celular, c.nome_clinica, trim(p_marca), nullif(trim(p_modelo), ''), nullif(trim(p_serie), ''),
          'Calibração e laudo', nullif(trim(p_obs), ''), p_tipo, p_data, auth.uid(), true,
          'Pedido de laudo recebido. Em breve entraremos em contato para agendar.')
  returning numero into n;
  return n;
end $$;
revoke all on function public.solicitar_laudo(text, text, text, text, date, text) from public;
grant execute on function public.solicitar_laudo(text, text, text, text, date, text) to authenticated;

-- PDFs dos laudos (privados): equipe envia; a clínica baixa os da pasta dela
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('laudos', 'laudos', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;
drop policy if exists "laudos: ver" on storage.objects;
create policy "laudos: ver" on storage.objects for select to authenticated
  using (bucket_id = 'laudos' and (public.e_equipe() or (storage.foldername(name))[1] = auth.uid()::text));
drop policy if exists "laudos: enviar" on storage.objects;
create policy "laudos: enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'laudos' and public.e_equipe());
drop policy if exists "laudos: apagar" on storage.objects;
create policy "laudos: apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'laudos' and public.e_equipe());

-- ---------- 5) Anúncios: preço só interno, ADM e técnicos também anunciam ----------
alter table public.anuncios add column if not exists exemplo boolean not null default false;
update public.anuncios set preco = 0 where preco is null;
alter table public.anuncios alter column preco set not null;

create or replace function public.proteger_anuncio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.atualizado_em := now();
  if auth.uid() is not null and not public.e_admin() then
    new.origem := case when public.e_equipe() then 'loja' else 'cliente' end;
    new.exemplo := false;
    if tg_op = 'INSERT' then
      if not public.e_equipe() and not public.cadastro_completo() then
        raise exception 'Complete o cadastro da clínica antes de anunciar';
      end if;
      new.dono_id := auth.uid();
      new.status := 'pendente';
      new.motivo_recusa := null;
    else
      new.dono_id := old.dono_id;
      if not (new.status = 'vendido' and old.status in ('aprovado','vendido')) then
        new.status := 'pendente';
        new.motivo_recusa := null;
      end if;
    end if;
  end if;
  return new;
end $$;

-- cada um só vê o PREÇO dos próprios anúncios (ADM vê todos)
drop policy if exists "anuncios: ver" on public.anuncios;
create policy "anuncios: ver" on public.anuncios for select to authenticated
  using (dono_id = auth.uid() or public.e_admin());
revoke select on public.anuncios from anon;

-- vitrine pública: só aprovados e SEM preço
create or replace view public.vitrine as
  select id, origem, marca, modelo, tipo, condicao, ano, especialidades, transdutores,
         descricao, cidade, quer_vistoria, fotos, exemplo, criado_em
  from public.anuncios where status = 'aprovado';
grant select on public.vitrine to anon, authenticated;

-- ---------- 6) Aparelhos de EXEMPLO na vitrine ----------
-- Para tirar todos depois:  delete from public.anuncios where exemplo;
insert into public.anuncios (dono_id, origem, marca, modelo, tipo, condicao, ano, preco, especialidades,
                             transdutores, descricao, cidade, fotos, status, exemplo)
select (select id from public.perfis where papel = 'admin' order by criado_em limit 1),
       'loja', v.marca, v.modelo, v.tipo, v.condicao, v.ano, v.preco, v.esp, v.trans, v.descr,
       'Porto Alegre', array[v.foto], 'aprovado', true
from (values
  ('GE', 'Logiq F8', 'fixo', 'usado', 2020, 98000, 'Geral, Abdômen, Vascular', 'Convexo C1-5, Linear 11L, Endocavitário IC5-9',
   'Importado e revisado em nossa bancada. Monitor de 21" e tela touch. Laudo técnico incluso.', 'img/logiq-f8.webp'),
  ('GE', 'Logiq E9', 'fixo', 'usado', 2016, 135000, 'Geral, Radiologia, Elastografia', 'Convexo C1-6, Linear ML6-15, Matricial',
   'Importado, equipamento premium para radiologia com fusão de imagens. Software atualizado.', 'img/logiq-e9.webp'),
  ('GE', 'Voluson 730 Expert', 'fixo', 'usado', 2012, 69000, 'Ginecologia/Obstetrícia, 3D/4D', 'Volumétrico RAB4-8L, Endocavitário RIC5-9H',
   'Clássico da obstetrícia com 4D. Importado, com revisão completa de fonte e placas.', 'img/voluson-730.webp'),
  ('SonoScape', 'S20 Pro', 'fixo', 'novo', 2026, 52000, 'Geral, Ginecologia/Obstetrícia', 'Convexo, Endocavitário, Linear',
   'Novo, importado, com instalação e treinamento da equipe inclusos.', 'img/sonoscape.webp'),
  ('Siemens', 'Acuson Sequoia C512', 'fixo', 'usado', 2008, 28000, 'Cardiologia, Vascular', 'Setorial 4V1c',
   'Importado, ideal para quem começa em ecocardiografia. Testado e com garantia.', 'img/acuson-sequoia.webp')
) as v(marca, modelo, tipo, condicao, ano, preco, esp, trans, descr, foto)
where exists (select 1 from public.perfis where papel = 'admin')
  and not exists (select 1 from public.anuncios a where a.exemplo);
