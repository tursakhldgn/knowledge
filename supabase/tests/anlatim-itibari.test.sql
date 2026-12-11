begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(19);

select is(public.wilson_alt_sinir(0, 5), 0::numeric, 'tamamen olumsuz örneklem sıfır güven sınırı verir');
select ok(public.wilson_alt_sinir(1, 4) > .50 and public.wilson_alt_sinir(1, 4) < .52,
  'dört olumlu oy en düşük rozet için gereken güven sınırını geçer');
select is(public.anlatim_rozet_seviyesi(1, 3, public.wilson_alt_sinir(1, 3)), 0,
  'üç oy küçük örneklemde rozet kazandırmaz');
select is(public.anlatim_rozet_seviyesi(1, 4, public.wilson_alt_sinir(1, 4)), 1,
  'örneklem ve güven eşiği birlikte sağlanınca ilk rozet kazanılır');
select is(public.anlatim_rozet_seviyesi(1, 4, public.wilson_alt_sinir(.25, 4)), 0,
  'yetersiz oylar faydalı oyla aynı güven puanını üretmez');
select is(public.anlatim_rozet_seviyesi(1, 4, public.wilson_alt_sinir(0, 4)), 0,
  'yanlış bilgisi oyları rozet eşiğini yükseltmez');
select is(public.anlatim_rozet_seviyesi(0, 1500, .99), 0,
  'oy çok olsa da hiç anlatımı olmayan kullanıcı rozet alamaz');
select is(public.anlatim_rozet_seviyesi(149, 1500, .99), 9,
  'Bilge için 150 anlatım eşiği aranır');
select is(public.anlatim_rozet_seviyesi(150, 1499, .99), 9,
  'Bilge için 1500 oy eşiği aranır');
select is(public.anlatim_rozet_seviyesi(150, 1500, .899), 9,
  'Bilge için yüzde 90 güven eşiği aranır');
select is(public.anlatim_rozet_seviyesi(150, 1500, .90), 10,
  'üç Bilge eşiği birlikte sağlandığında en üst rozet kazanılır');
select is(public.anlatim_olumsuz_rozeti(0, 0), null::text,
  'oy yokken olumsuz rozet gösterilmez');
select is(public.anlatim_olumsuz_rozeti(4, 0), null::text,
  'beşten az oy olumsuz rozet için yeterli değildir');
select is(public.anlatim_olumsuz_rozeti(5, .34), 'Dikkat'::text,
  'çok düşük güven Dikkat rozetini verir');
select is(public.anlatim_olumsuz_rozeti(5, .35), 'Gelişiyor'::text,
  'orta altı güven Gelişiyor rozetini verir');
select is(public.anlatim_olumsuz_rozeti(5, .50), 'Temkinli'::text,
  'temkin eşiğinin altında Temkinli rozeti verilir');
select is(public.anlatim_olumsuz_rozeti(5, .60), null::text,
  'yeterli güvene ulaşınca olumsuz rozet kalkar');
select is(public.anlatim_olumsuz_rozeti(100, .90, 15, .39), 'Dikkat'::text,
  'son dönemde yeterli sayıda düşük oy Dikkat uyarısı üretir');
select is(public.anlatim_olumsuz_rozeti(100, .90, 14, .10), null::text,
  'son dönemde 15 oy eşiği dolmadan dönemsel uyarı üretilmez');

select * from finish();
rollback;
