-- =========================================================
-- P&B Ultrassom — Atualização 3: agendamentos salvos no banco
-- Cada pedido de visita técnica feito no site fica guardado aqui
-- (além de abrir o WhatsApp), para consultar e exportar depois.
-- Rodar uma vez no SQL Editor do Supabase.
-- =========================================================

create table if not exists public.agendamentos (
  id             uuid primary key default gen_random_uuid(),
  criado_em      timestamptz not null default now(),
  nome           text not null check (char_length(nome) between 2 and 120),
  local          text check (char_length(local) <= 160),
  telefone       text not null check (telefone ~ '^\(\d{2}\) \d{4,5}-\d{4}$'),
  cep            text check (cep ~ '^\d{5}-\d{3}$'),
  rua            text not null check (char_length(rua) <= 200),
  numero         text not null check (char_length(numero) <= 20),
  complemento    text check (char_length(complemento) <= 120),
  bairro         text check (char_length(bairro) <= 120),
  cidade         text not null check (char_length(cidade) <= 120),
  uf             text not null check (uf ~ '^[A-Z]{2}$'),
  marca          text not null check (char_length(marca) <= 60),
  modelo         text check (char_length(modelo) <= 120),
  servico        text not null check (char_length(servico) <= 80),
  descricao      text check (char_length(descricao) <= 2000),
  data_preferida date not null,
  periodo        text not null check (periodo in ('Manhã', 'Tarde')),
  urgente        boolean not null default false,
  origem         text check (char_length(origem) <= 100),   -- ex.: instagram, google (?origem= no link)
  situacao       text not null default 'novo'
                 check (situacao in ('novo', 'confirmado', 'atendido', 'cancelado')),
  observacao     text check (char_length(observacao) <= 2000) -- anotação interna da equipe
);

create index if not exists agendamentos_criado_em on public.agendamentos (criado_em desc);

alter table public.agendamentos enable row level security;

-- Visitante (sem login) só consegue INSERIR, e só nas colunas do formulário.
-- Não consegue ler, alterar nem apagar nada.
revoke all on public.agendamentos from anon, authenticated;
grant insert (nome, local, telefone, cep, rua, numero, complemento, bairro, cidade, uf,
              marca, modelo, servico, descricao, data_preferida, periodo, urgente, origem)
  on public.agendamentos to anon, authenticated;
-- Equipe (admin e técnicos) lê e atualiza a situação; só o admin apaga.
grant select, update (situacao, observacao), delete on public.agendamentos to authenticated;

drop policy if exists "site cria agendamento" on public.agendamentos;
create policy "site cria agendamento" on public.agendamentos
  for insert to anon, authenticated
  with check (situacao = 'novo' and data_preferida > current_date - 1);

drop policy if exists "equipe le agendamentos" on public.agendamentos;
create policy "equipe le agendamentos" on public.agendamentos
  for select to authenticated using (public.e_equipe());

drop policy if exists "equipe atualiza agendamentos" on public.agendamentos;
create policy "equipe atualiza agendamentos" on public.agendamentos
  for update to authenticated using (public.e_equipe()) with check (public.e_equipe());

drop policy if exists "admin apaga agendamentos" on public.agendamentos;
create policy "admin apaga agendamentos" on public.agendamentos
  for delete to authenticated using (public.e_admin());

select 'ok' as resultado, count(*) as agendamentos from public.agendamentos;
