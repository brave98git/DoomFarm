begin;
create table public.df_deliveries(
 id bigint generated always as identity primary key, notification_id uuid not null references public.df_records(id) on delete cascade,
 recipient uuid not null references auth.users(id) on delete cascade, channel text not null check(channel in ('sms','whatsapp')),
 attempts int not null default 0, retry_at timestamptz default now(), sent_at timestamptz, provider_id text,
 unique(notification_id,recipient,channel)
);
alter table public.df_deliveries enable row level security;
revoke all on public.df_deliveries from anon, authenticated;
create function public.df_enqueue_alert() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.df_deliveries(notification_id,recipient,channel)
 select new.id,p.id,c.kind from public.df_profiles p cross join (values('sms'),('whatsapp')) c(kind)
 where (new.owner_id is null or new.owner_id=p.id) and ((c.kind='sms' and p.sms) or (c.kind='whatsapp' and p.whatsapp));
 return new;
end $$;
create trigger df_alert_insert after insert on public.df_records for each row when(new.kind='Notifications') execute function public.df_enqueue_alert();
create unique index df_deadline_once on public.df_records(owner_id,(payload->>'deadline_key')) where kind='Notifications' and payload ? 'deadline_key';
create function public.df_deadlines() returns void language sql security definer set search_path='' as $$
 insert into public.df_records(id,kind,owner_id,payload)
 select gen_random_uuid(),'Notifications',a.owner_id,jsonb_build_object('name',s.payload->>'name','details','Application deadline: '||(s.payload->>'deadline'),'read',false,'date',current_date,'deadline_key',s.id::text||'/'||(s.payload->>'deadline'))
 from public.df_records a join public.df_records s on s.id::text=a.payload->>'scheme' and s.kind='Government schemes'
 where a.kind='Applications' and a.payload->>'bookmark'='true' and nullif(s.payload->>'deadline','')::date between current_date and current_date+7 on conflict do nothing
$$;
create function public.df_claim_alerts() returns table(job_id bigint,phone text,channel text,title text,body text) language sql security definer set search_path='' as $$
 with ready as (select d.id from public.df_deliveries d join public.df_profiles p on p.id=d.recipient where d.sent_at is null and d.attempts<6 and d.retry_at<=now() and ((d.channel='sms' and p.sms) or (d.channel='whatsapp' and p.whatsapp)) order by d.id limit 20 for update of d skip locked),
 claimed as(update public.df_deliveries d set attempts=attempts+1,retry_at=now()+interval '10 minutes' from ready where d.id=ready.id returning d.*)
 select c.id,u.phone::text,c.channel,n.payload->>'name',n.payload->>'details' from claimed c join auth.users u on u.id=c.recipient join public.df_records n on n.id=c.notification_id
$$;
create function public.df_mark_sent(p_id bigint,p_sid text) returns void language sql security definer set search_path='' as $$
 update public.df_deliveries set sent_at=now(),provider_id=p_sid where id=p_id and sent_at is null
$$;
revoke execute on function public.df_enqueue_alert(),public.df_deadlines(),public.df_claim_alerts(),public.df_mark_sent(bigint,text) from public,anon,authenticated;
grant execute on function public.df_deadlines(),public.df_claim_alerts(),public.df_mark_sent(bigint,text) to service_role;
create function public.df_reserved() returns table(equipment text,start_date date,end_date date,status text) language sql stable security definer set search_path='' as $$
 select b.payload->>'equipment',(b.payload->>'start')::date,(b.payload->>'end')::date,b.payload->>'status' from public.df_records b join public.df_records e on e.id::text=b.payload->>'equipment' and e.kind='Equipment' and e.payload->>'listed'='true' where b.kind='Bookings' and b.payload->>'status' in ('Approved','Active','Overdue')
$$;
revoke execute on function public.df_reserved() from public,anon;
grant execute on function public.df_reserved() to authenticated;
commit;

