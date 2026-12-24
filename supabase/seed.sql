-- Catálogo fictício. Nenhum nome corresponde a um profissional real.
insert into public.professionals (name, category, rating, reviews_count, region, price_from_cents, bio)
values
  ('Carlos Andrade',          'electrical', 4.9, 132, 'Zona Sul',   12000, 'Eletricista predial há 15 anos'),
  ('Fernanda Rocha',          'electrical', 4.7,  58, 'Centro',     10000, 'Quadros de distribuição e iluminação de áreas comuns'),
  ('Eletro Vila Nova',        'electrical', 4.4,  21, 'Zona Norte',  9000, 'Atendimento no mesmo dia para emergências'),
  ('Marta Lima',              'plumbing',   4.7,  88, 'Centro',     10000, 'Vazamentos, caixas d''água e bombas'),
  ('Hidro Mendes',            'plumbing',   4.6,  73, 'Zona Leste', 11000, 'Recalque, barrilete e desentupimento'),
  ('João Batista Hidráulica', 'plumbing',   4.2,  19, 'Zona Sul',    8500, 'Pequenos reparos e troca de registros'),
  ('Serralheria Pinheiro',    'gates',      4.8,  64, 'Zona Oeste', 18000, 'Motores de portão e serralheria em geral'),
  ('Portões Ágil',            'gates',      4.5,  40, 'Centro',     15000, 'Manutenção preventiva de portões automáticos'),
  ('Rafael Souza Serralheiro','gates',      4.1,  12, 'Zona Norte', 13000, 'Grades, trincos e soldas'),
  ('Pinturas Horizonte',      'painting',   4.8,  95, 'Zona Sul',   25000, 'Fachadas e áreas comuns'),
  ('Ana Paula Reformas',      'painting',   4.6,  37, 'Zona Leste', 20000, 'Pintura, massa corrida e pequenos reparos de alvenaria'),
  ('Construtora Duarte',      'painting',   4.3,  28, 'Centro',     30000, 'Reparos estruturais e impermeabilização'),
  ('Limpeza Brilho',          'cleaning',   4.9, 150, 'Zona Oeste',  9000, 'Limpeza pós-obra e de garagens'),
  ('Equipe Casa Limpa',       'cleaning',   4.5,  66, 'Centro',      7000, 'Limpeza periódica de áreas comuns'),
  ('Mariana Alves',           'cleaning',   4.4,  31, 'Zona Norte',  6500, 'Limpeza de caixa d''água e reservatórios');
