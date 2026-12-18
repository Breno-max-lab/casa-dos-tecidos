-- Casa dos Tecidos — catálogo padrão 2026/2027 (o mesmo do PDF e do PDV)
-- Rode inteiro no Supabase: SQL Editor › New query › colar › Run.
-- Pode rodar mais de uma vez.
--
-- 1. Guarda uma cópia do catálogo atual na tabela "site_content_backup" (só na primeira vez).
-- 2. Troca o catálogo do site pelos 12 tecidos do catálogo, com 4 cores cada.
--    Se um tecido já tinha foto no site com o mesmo nome, a foto é mantida.
-- 3. Ajusta as inspirações que apontavam para tecidos que saíram.

create table if not exists public.site_content_backup (
  key      text primary key,
  data     jsonb not null,
  saved_at timestamptz not null default now()
);
alter table public.site_content_backup enable row level security;  -- sem políticas: ninguém de fora lê
revoke all on public.site_content_backup from anon, authenticated;

insert into public.site_content_backup (key, data)
select 'fabrics_antes_do_catalogo', data from public.site_content where key = 'fabrics'
on conflict (key) do nothing;

with novo as (
  select $cat$[
  {
    "id": "crepe-amanda",
    "name": "Crepe Amanda",
    "category": "Festa & Elegância",
    "price": 34.9,
    "composition": "100% poliéster",
    "width": "1,50 m",
    "gsm": "",
    "drape": "Leveza, caimento e elegância",
    "uses": "Vestidos e macacões; blusas e camisas; alfaiataria e moda festa.",
    "care": "",
    "swatchClass": "swatch-crepe",
    "featured": true,
    "imageUrl": "",
    "colors": [
      {
        "name": "Preto",
        "hex": "#2A2A2C"
      },
      {
        "name": "Azul Royal",
        "hex": "#2545A6"
      },
      {
        "name": "Rosa Bebê",
        "hex": "#ECB4C2"
      },
      {
        "name": "Vinho",
        "hex": "#701C35"
      }
    ]
  },
  {
    "id": "malha-piquet",
    "name": "Malha Piquet",
    "category": "Malhas & Uniformes",
    "price": 32.9,
    "composition": "50% algodão · 50% poliéster",
    "width": "1,80 m",
    "gsm": "",
    "drape": "Conforto e versatilidade",
    "uses": "Camisas polo; uniformes e camisetas; vestidos casuais.",
    "care": "",
    "swatchClass": "swatch-knit",
    "featured": true,
    "imageUrl": "",
    "colors": [
      {
        "name": "Azul Royal",
        "hex": "#294CB0"
      },
      {
        "name": "Vermelho",
        "hex": "#C82533"
      },
      {
        "name": "Preto",
        "hex": "#232324"
      },
      {
        "name": "Branco",
        "hex": "#EFEFEE"
      }
    ]
  },
  {
    "id": "tule-bordado-3d",
    "name": "Tule Bordado 3D",
    "category": "Festa & Elegância",
    "price": 59.9,
    "composition": "100% poliéster",
    "width": "1,30 m",
    "gsm": "",
    "drape": "Flores em relevo que encantam",
    "uses": "Vestidos de festa; debutantes e noivas; moda infantil.",
    "care": "",
    "swatchClass": "swatch-tulle",
    "featured": true,
    "imageUrl": "",
    "colors": [
      {
        "name": "Off White",
        "hex": "#EEE9E1"
      },
      {
        "name": "Azul Serenity",
        "hex": "#A9BFDD"
      },
      {
        "name": "Rosa",
        "hex": "#E8A4B4"
      },
      {
        "name": "Amarelo",
        "hex": "#EDD175"
      }
    ]
  },
  {
    "id": "flanela-infantil",
    "name": "Flanela Infantil",
    "category": "Algodão",
    "price": 22.9,
    "composition": "100% algodão",
    "width": "0,80 m",
    "gsm": "",
    "drape": "Maciez que abraça",
    "uses": "Roupinhas de bebê; cueiros e mantas; pijamas e fraldas.",
    "care": "",
    "swatchClass": "swatch-cotton",
    "featured": false,
    "imageUrl": "",
    "colors": [
      {
        "name": "Rosa Bebê",
        "hex": "#EFC5D0"
      },
      {
        "name": "Azul Bebê",
        "hex": "#BBD5EA"
      },
      {
        "name": "Lilás",
        "hex": "#D3C2E6"
      },
      {
        "name": "Amarelo Bebê",
        "hex": "#F1E0A3"
      }
    ]
  },
  {
    "id": "chita",
    "name": "Chita",
    "category": "Algodão",
    "price": 19.9,
    "composition": "100% algodão",
    "width": "1,40 m",
    "gsm": "",
    "drape": "Cor e alegria para suas ideias",
    "uses": "Decoração de festas; festas juninas; almofadas e cortinas.",
    "care": "",
    "swatchClass": "swatch-cotton",
    "featured": false,
    "imageUrl": "",
    "colors": [
      {
        "name": "Fundo Azul",
        "hex": "#346FB8"
      },
      {
        "name": "Fundo Amarelo",
        "hex": "#ECBE3B"
      },
      {
        "name": "Fundo Vermelho",
        "hex": "#C9343A"
      },
      {
        "name": "Fundo Verde",
        "hex": "#3A8957"
      }
    ]
  },
  {
    "id": "viscolinho",
    "name": "Viscolinho",
    "category": "Linho & Viscose",
    "price": 21.9,
    "composition": "98% viscose · 2% linho",
    "width": "1,45 m",
    "gsm": "",
    "drape": "Leveza que encanta",
    "uses": "Vestidos e saias; calças e conjuntos leves; peças do dia a dia.",
    "care": "",
    "swatchClass": "swatch-linen",
    "featured": true,
    "imageUrl": "",
    "colors": [
      {
        "name": "Off White",
        "hex": "#EEE9DF"
      },
      {
        "name": "Rosa Chiclete",
        "hex": "#E0598B"
      },
      {
        "name": "Vermelho",
        "hex": "#C22D3A"
      },
      {
        "name": "Azul Marinho",
        "hex": "#222C4C"
      }
    ]
  },
  {
    "id": "musseline",
    "name": "Musseline",
    "category": "Festa & Elegância",
    "price": 29.9,
    "composition": "100% poliéster",
    "width": "1,50 m",
    "gsm": "",
    "drape": "Leveza que inspira",
    "uses": "Vestidos e saídas de praia; lenços e echarpes; decoração delicada.",
    "care": "",
    "swatchClass": "swatch-silk",
    "featured": false,
    "imageUrl": "",
    "colors": [
      {
        "name": "Azul Marinho",
        "hex": "#2A3755"
      },
      {
        "name": "Caramelo",
        "hex": "#B1743D"
      },
      {
        "name": "Verde Esmeralda",
        "hex": "#2B7A5E"
      },
      {
        "name": "Preto",
        "hex": "#2A2A2C"
      }
    ]
  },
  {
    "id": "linho-misto",
    "name": "Linho Misto",
    "category": "Linho & Viscose",
    "price": 39.9,
    "composition": "55% linho · 43% viscose · 2% elastano",
    "width": "1,40 m",
    "gsm": "",
    "drape": "Naturalidade e elegância",
    "uses": "Roupas leves e elegantes; toalhas e jogos americanos; almofadas e cortinas.",
    "care": "",
    "swatchClass": "swatch-linen",
    "featured": true,
    "imageUrl": "",
    "colors": [
      {
        "name": "Cru",
        "hex": "#E1D6BF"
      },
      {
        "name": "Verde Musgo",
        "hex": "#5C6B3C"
      },
      {
        "name": "Terracota",
        "hex": "#B4593A"
      },
      {
        "name": "Cinza",
        "hex": "#8B8B89"
      }
    ]
  },
  {
    "id": "linho-rustico",
    "name": "Linho Rústico",
    "category": "Linho & Viscose",
    "price": 27.9,
    "composition": "Linho misto",
    "width": "1,40 m",
    "gsm": "",
    "drape": "Toque rústico e sofisticado",
    "uses": "Decoração e cortinas; artesanato; peças de moda.",
    "care": "",
    "swatchClass": "swatch-linen",
    "featured": false,
    "imageUrl": "",
    "colors": [
      {
        "name": "Cru",
        "hex": "#D9CDB7"
      },
      {
        "name": "Rosa Antigo",
        "hex": "#CB9790"
      },
      {
        "name": "Prata",
        "hex": "#B4B4B1"
      },
      {
        "name": "Azul Petróleo",
        "hex": "#315763"
      }
    ]
  },
  {
    "id": "tricoline-liso",
    "name": "Tricoline Liso",
    "category": "Algodão",
    "price": 29.9,
    "composition": "100% algodão",
    "width": "1,50 m",
    "gsm": "",
    "drape": "O clássico 100% algodão",
    "uses": "Camisas e vestidos; patchwork e artesanato; roupas infantis.",
    "care": "",
    "swatchClass": "swatch-cotton",
    "featured": true,
    "imageUrl": "",
    "colors": [
      {
        "name": "Branco",
        "hex": "#F3F3F1"
      },
      {
        "name": "Vermelho",
        "hex": "#C82533"
      },
      {
        "name": "Verde Bandeira",
        "hex": "#1F884C"
      },
      {
        "name": "Azul Marinho",
        "hex": "#232D4D"
      }
    ]
  },
  {
    "id": "oxford-liso",
    "name": "Oxford Liso",
    "category": "Malhas & Uniformes",
    "price": 13.9,
    "composition": "100% poliéster",
    "width": "1,50 m",
    "gsm": "",
    "drape": "Resistente e econômico",
    "uses": "Uniformes; toalhas de mesa e decoração; sublimação.",
    "care": "",
    "swatchClass": "swatch-cotton",
    "featured": false,
    "imageUrl": "",
    "colors": [
      {
        "name": "Branco",
        "hex": "#EEEEEC"
      },
      {
        "name": "Preto",
        "hex": "#222223"
      },
      {
        "name": "Azul Royal",
        "hex": "#294CB0"
      },
      {
        "name": "Amarelo Ouro",
        "hex": "#E3AF2D"
      }
    ]
  },
  {
    "id": "viscose-estampada",
    "name": "Viscose Estampada",
    "category": "Linho & Viscose",
    "price": 24.9,
    "composition": "100% viscose",
    "width": "1,45 m",
    "gsm": "",
    "drape": "Fluidez e frescor",
    "uses": "Vestidos e saias; blusas e kimonos; calças pantalona.",
    "care": "",
    "swatchClass": "swatch-silk",
    "featured": false,
    "imageUrl": "",
    "colors": [
      {
        "name": "Fundo Preto",
        "hex": "#2A2A2C"
      },
      {
        "name": "Fundo Off White",
        "hex": "#E8E2D8"
      },
      {
        "name": "Fundo Verde Oliva",
        "hex": "#6B7045"
      },
      {
        "name": "Fundo Azul",
        "hex": "#39619E"
      }
    ]
  }
]$cat$::jsonb as lista
),
fotos as (
  select lower(trim(f->>'name')) as nome, f->>'imageUrl' as foto
  from public.site_content_backup sc, jsonb_array_elements(sc.data) f
  where sc.key = 'fabrics_antes_do_catalogo' and jsonb_typeof(sc.data) = 'array' and coalesce(f->>'imageUrl','') <> ''
),
final as (
  select jsonb_agg(
           case when fo.foto is not null then n.f || jsonb_build_object('imageUrl', fo.foto) else n.f end
           order by n.ord) as lista
  from novo, jsonb_array_elements(novo.lista) with ordinality as n(f, ord)
  left join lateral (select foto from fotos where fotos.nome = lower(n.f->>'name') limit 1) fo on true
)
insert into public.site_content (key, data)
select 'fabrics', lista from final
on conflict (key) do update set data = excluded.data, updated_at = now();

-- inspirações: tecidos que não existem mais passam a apontar para um tecido do catálogo
update public.site_content sc
set data = (
  select coalesce(jsonb_agg(
    case when (i->>'fabricId') in ('crepe-amanda', 'malha-piquet', 'tule-bordado-3d', 'flanela-infantil', 'chita', 'viscolinho', 'musseline', 'linho-misto', 'linho-rustico', 'tricoline-liso', 'oxford-liso', 'viscose-estampada') then i
         else i || jsonb_build_object('fabricId',
           case i->>'fabricId'
             when 'zibeline-seda' then 'crepe-amanda'
             when 'crepe-patou' then 'crepe-amanda'
             when 'tule-frances' then 'tule-bordado-3d'
             when 'linho-puro' then 'linho-misto'
             when 'tricoline-egipcio' then 'tricoline-liso'
             else 'linho-rustico' end)
    end order by ord), '[]'::jsonb)
  from jsonb_array_elements(sc.data) with ordinality as x(i, ord)
), updated_at = now()
where sc.key = 'inspirations' and jsonb_typeof(sc.data) = 'array';

select jsonb_array_length(data) as tecidos_no_site from public.site_content where key = 'fabrics';
