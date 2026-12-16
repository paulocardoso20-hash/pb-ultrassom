-- =========================================================
-- P&B Ultrassom — Atualização 5: aparelhos reais na vitrine
-- Tira os 5 aparelhos de EXEMPLO e coloca os 4 da loja.
-- Os anúncios de clientes (como o GE 41586) não são mexidos.
-- Rodar uma vez no SQL Editor do Supabase. Pode rodar de novo sem duplicar.
-- Ano e cidade ficam em branco e o preço fica 0 (o site sempre mostra "Sob consulta");
-- dá para preencher depois no painel.
-- =========================================================

delete from public.anuncios where exemplo;

insert into public.anuncios (dono_id, origem, marca, modelo, tipo, condicao, preco, especialidades,
                             transdutores, descricao, fotos, status, exemplo)
select (select id from public.perfis where papel = 'admin' order by criado_em limit 1),
       'loja', v.marca, v.modelo, 'fixo', 'usado', 0, v.esp, v.trans, v.descr, array[v.foto], 'aprovado', false
from (values
  ('Toshiba', 'Aplio MX', 'Geral, Abdômen, Ginecologia/Obstetrícia, Vascular',
   'Linear, Convexo, Endocavitário',
   'Acompanha 3 transdutores: linear, convexo e endocavitário.', 'img/toshiba-aplio-mx.webp'),
  ('Toshiba', 'Xario', 'Geral, Abdômen, Ginecologia/Obstetrícia, Vascular',
   'Linear, Convexo, Endocavitário',
   'Acompanha 3 transdutores: linear, convexo e endocavitário.', 'img/toshiba-xario.webp'),
  ('Philips', 'Affiniti 70', 'Geral, Abdômen, Cardiologia, Vascular',
   'Linear, Convexo, Setorial adulto (cardio)',
   'Acompanha 3 transdutores: linear, convexo e setorial adulto para cardiologia.', 'img/philips-affiniti-70.webp'),
  ('Canon', 'Aplio a', 'Geral, Abdômen, Ginecologia/Obstetrícia, Vascular',
   'Linear, Convexo, Endocavitário',
   'Acompanha 3 transdutores: linear, convexo e endocavitário.', 'img/canon-aplio-a.webp')
) as v(marca, modelo, esp, trans, descr, foto)
where exists (select 1 from public.perfis where papel = 'admin')
  and not exists (select 1 from public.anuncios a
                  where a.origem = 'loja' and a.marca = v.marca and a.modelo = v.modelo);

select marca || ' ' || modelo as aparelho, status from public.anuncios order by id;
