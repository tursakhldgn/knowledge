-- Pomodoro'nun süre ve görünüm özelleştirmesi Destekçi paketine bağlı. Standart ayarlar herkese ücretsiz.
insert into public.plan_yetkileri (paket, ozellik)
select p, 'pomodoro_ozel' from unnest(array['destekci', 'standart', 'pro']) p
on conflict do nothing;
