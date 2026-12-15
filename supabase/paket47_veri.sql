-- ============================================================================
-- PAKET 47 — veri eki (14 Aralık 2026)
-- Kerem: "kenan yıldız bayern münih altyapısı olduğu için bayern sayılsın."
-- Uygulamadaki veri (lib/players.json) scripts/altyapi_ekle.py ile güncellendi;
-- online Ortak Kulüp (Düello) cevapları sunucudaki player_clubs tablosuna
-- baktığı için aynı bağ burada da eklenir. Tekrar çalıştırmak zararsız.
-- Supabase → SQL Editor'da bir kez çalıştır.
-- ============================================================================
insert into public.player_clubs (player_id, club_id)
select p.id, c.id
from public.players p
join public.clubs c on c.name in ('Bayern Munich', 'FC Bayern München', 'Bayern München')
where p.name = 'Kenan Yıldız'
on conflict do nothing;

-- Kontrol: Kenan'ın sunucudaki kulüpleri (Bayern Munich görünmeli)
select c.name
from public.player_clubs pc
join public.players p on p.id = pc.player_id
join public.clubs c on c.id = pc.club_id
where p.name = 'Kenan Yıldız';

-- ============================================================================
-- PAKET 47 — BOT MAÇLARI İÇİN KÜÇÜK PUAN DEĞİŞİMİ
-- Kerem: "online modda rakip yokken cpu ile eşleşsin ... elo'yu çok etkilemesin."
-- Rastgele aramada rakip çıkmazsa uygulama bir bot rakiple maç başlatır (ağsız).
-- Maç sonunda istemci derece_bot_bildir'i çağırır:
--   • değişim normal Elo'nun dörtte biri, en çok ±5;
--   • bot puanı oyuncunun puanının ±100'üne kırpılır (şişirme yok);
--   • aynı maç (anahtar) bir kez sayılır; 24 saatte en çok 15 bot maçı sayılır;
--   • maç/galibiyet sayıları ve haftalık liderlik (derece_mac) DEĞİŞMEZ.
-- Tekrar çalıştırmak zararsız.
-- ============================================================================
create table if not exists public.derece_bot (
  id bigint generated always as identity primary key,
  oyuncu uuid not null references auth.users(id) on delete cascade,
  anahtar text not null,
  degisim int not null default 0,
  olusturuldu timestamptz not null default now(),
  unique (oyuncu, anahtar)
);
create index if not exists derece_bot_oyuncu_idx on public.derece_bot (oyuncu, olusturuldu);
alter table public.derece_bot enable row level security;
-- Doğrudan okuma/yazma yok; yalnız aşağıdaki fonksiyon (security definer).

create or replace function public.derece_bot_bildir(p_anahtar text, p_sonuc numeric, p_bot_puan int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  ben uuid := auth.uid();
  v public.derece;
  gunluk int;
  bot int;
  d int;
begin
  if ben is null then return jsonb_build_object('durum', 'oturum_yok'); end if;
  if p_sonuc not in (0, 0.5, 1) or coalesce(length(p_anahtar), 0) = 0 then
    return jsonb_build_object('durum', 'gecersiz');
  end if;
  v := public._derece_satir(ben);
  select * into v from public.derece where oyuncu = ben for update;
  if exists (select 1 from public.derece_bot where oyuncu = ben and anahtar = p_anahtar) then
    return jsonb_build_object('durum', 'sayilmadi', 'sebep', 'tekrar');
  end if;
  select count(*) into gunluk from public.derece_bot where oyuncu = ben and olusturuldu > now() - interval '24 hours';
  if gunluk >= 15 then
    insert into public.derece_bot (oyuncu, anahtar, degisim) values (ben, p_anahtar, 0) on conflict do nothing;
    return jsonb_build_object('durum', 'sayilmadi', 'sebep', 'gunluk_bot_siniri');
  end if;
  bot := greatest(v.puan - 100, least(v.puan + 100, coalesce(p_bot_puan, v.puan)));
  d := round(public._elo_degisim(v.puan, bot, p_sonuc, v.mac, 30) / 4.0)::int;
  d := greatest(-5, least(5, d));
  insert into public.derece_bot (oyuncu, anahtar, degisim) values (ben, p_anahtar, d);
  update public.derece
    set puan = puan + d,
        en_yuksek = greatest(en_yuksek, puan + d),
        guncellendi = now()
    where oyuncu = ben;
  return jsonb_build_object('durum', 'islendi', 'once', v.puan, 'sonra', v.puan + d);
end;
$$;
revoke all on function public.derece_bot_bildir(text, numeric, int) from public, anon;
grant execute on function public.derece_bot_bildir(text, numeric, int) to authenticated;

-- ============================================================================
-- PAKET 49 — ODA KURALLARI (15 Aralık 2026)
-- Kerem: "online eşleştirmede tüm ayarlar ... yapılabilmeli" — dereceli için:
-- "tamamen rastgele modda da yine seçilebilsin ama çok az etki etsin."
-- Odayı kuran kurallarını odaya yazar (rooms.kurallar). Dereceli maçta kurallar
-- standart değilse (rooms.ozel_kural) puan değişimi dörde bölünür ve ±5 ile
-- sınırlanır (bot maçlarıyla aynı ölçü). Kurallar oda kurulduktan sonra
-- değiştirilemez. Tekrar çalıştırmak zararsız.
-- ============================================================================
alter table public.rooms add column if not exists kurallar jsonb;
alter table public.rooms add column if not exists ozel_kural boolean not null default false;

create or replace function public.rooms_koruma() returns trigger
language plpgsql as $$
begin
  if new.player1_id is distinct from old.player1_id
     or new.is_ranked is distinct from old.is_ranked
     or new.game_mode is distinct from old.game_mode
     or new.created_at is distinct from old.created_at
     or new.kurallar is distinct from old.kurallar
     or new.ozel_kural is distinct from old.ozel_kural
     or (old.player2_id is not null and new.player2_id is distinct from old.player2_id) then
    raise exception 'oda kimlik alanları değiştirilemez';
  end if;
  return new;
end;
$$;

-- Paket 23'teki _derece_uygula'nın aynısı + özel kural küçültmesi.
create or replace function public._derece_uygula(p_id bigint, p_kazanan int, p_sebep text)
returns void language plpgsql security definer set search_path = public as $$
declare
  m public.derece_mac;
  a public.derece;
  b public.derece;
  s1 numeric; s2 numeric;
  d1 int; d2 int;
  ikili int;
  ozel boolean;
begin
  select * into m from public.derece_mac where id = p_id for update;
  if m.id is null or m.durum <> 'bekliyor' then return; end if;

  -- Aynı ikili 24 saatte en fazla 3 dereceli maç (puan kasma freni).
  select count(*) into ikili from public.derece_mac
    where durum = 'islendi' and islendi > now() - interval '24 hours'
      and ((p1 = m.p1 and p2 = m.p2) or (p1 = m.p2 and p2 = m.p1));
  if ikili >= 3 then
    update public.derece_mac set durum = 'sayilmadi', sebep = 'gunluk_ikili_siniri', kazanan = p_kazanan, islendi = now()
      where id = p_id;
    return;
  end if;

  perform public._derece_satir(m.p1);
  perform public._derece_satir(m.p2);
  select * into a from public.derece where oyuncu = m.p1 for update;
  select * into b from public.derece where oyuncu = m.p2 for update;

  s1 := case p_kazanan when 1 then 1 when 2 then 0 else 0.5 end;
  s2 := 1 - s1;
  d1 := public._elo_degisim(a.puan, b.puan, s1, a.mac, b.mac);
  d2 := public._elo_degisim(b.puan, a.puan, s2, b.mac, a.mac);

  -- Paket 49: özel kurallı odada değişim küçük (en fazla ±5).
  select coalesce(r.ozel_kural, false) into ozel from public.rooms r where r.id = m.oda;
  if coalesce(ozel, false) then
    d1 := greatest(-5, least(5, round(d1 / 4.0)::int));
    d2 := greatest(-5, least(5, round(d2 / 4.0)::int));
  end if;

  update public.derece set
    puan = greatest(100, a.puan + d1),
    mac = mac + 1,
    galibiyet = galibiyet + (p_kazanan = 1)::int,
    maglubiyet = maglubiyet + (p_kazanan = 2)::int,
    beraberlik = beraberlik + (p_kazanan = 0)::int,
    en_yuksek = greatest(en_yuksek, a.puan + d1),
    seri = case p_kazanan when 1 then greatest(seri, 0) + 1 when 2 then least(seri, 0) - 1 else 0 end,
    guncellendi = now()
  where oyuncu = m.p1;
  update public.derece set
    puan = greatest(100, b.puan + d2),
    mac = mac + 1,
    galibiyet = galibiyet + (p_kazanan = 2)::int,
    maglubiyet = maglubiyet + (p_kazanan = 1)::int,
    beraberlik = beraberlik + (p_kazanan = 0)::int,
    en_yuksek = greatest(en_yuksek, b.puan + d2),
    seri = case p_kazanan when 2 then greatest(seri, 0) + 1 when 1 then least(seri, 0) - 1 else 0 end,
    guncellendi = now()
  where oyuncu = m.p2;

  update public.derece_mac set
    durum = 'islendi', sebep = p_sebep, kazanan = p_kazanan, islendi = now(),
    p1_once = a.puan, p1_sonra = greatest(100, a.puan + d1),
    p2_once = b.puan, p2_sonra = greatest(100, b.puan + d2)
  where id = p_id;
end;
$$;
revoke all on function public._derece_uygula(bigint, int, text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public._derece_uygula(bigint, int, text) from anon, authenticated';
  end if;
end $$;

-- Kontrol: iki yeni sütun görünmeli (kurallar, ozel_kural)
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'rooms' and column_name in ('kurallar', 'ozel_kural');
