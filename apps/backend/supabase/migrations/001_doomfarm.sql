begin;
create table public.df_profiles(
 id uuid primary key references auth.users on delete cascade,
 name text not null default '', role text not null default 'Farmer' check(role in ('Farmer','Equipment owner','Rental operator','Administrator')),
 language int not null default 0 check(language between 0 and 2),sms boolean not null default false,whatsapp boolean not null default false
);
create table public.df_records(
 id uuid primary key, kind text not null check(kind in ('Farmers','Farm & crops','Equipment','Bookings','Transactions','Government schemes','Applications','Notifications')),
 owner_id uuid references auth.users on delete cascade, payload jsonb not null,version integer not null default 1,updated_at timestamptz not null default now()
);
create index df_owner_kind on public.df_records(owner_id,kind);
create index df_equipment_bookings on public.df_records((payload->>'equipment')) where kind='Bookings';
create table public.df_audit(id bigint generated always as identity primary key, actor uuid, record_id uuid,kind text,action text,created_at timestamptz default now());
create table public.df_operations(id uuid primary key, actor uuid not null);
alter table public.df_profiles enable row level security;
alter table public.df_records enable row level security;
alter table public.df_operations enable row level security;
alter table public.df_audit enable row level security;
create function public.df_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.df_profiles where id=auth.uid() and role='Administrator') $$;
create function public.df_owns_equipment(e text) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.df_records where id::text=e and kind='Equipment' and owner_id=auth.uid()) $$;
create policy df_profile_read on public.df_profiles for select to authenticated using(id=auth.uid() or public.df_admin());
create policy df_read on public.df_records for select to authenticated using(owner_id=auth.uid() or public.df_admin() or kind='Government schemes' or (kind='Notifications' and owner_id is null) or (kind='Equipment' and payload->>'listed'='true') or (kind='Bookings' and public.df_owns_equipment(payload->>'equipment')));
create policy df_audit_read on public.df_audit for select to authenticated using(actor=auth.uid() or public.df_admin());
revoke all on public.df_profiles,public.df_records,public.df_operations,public.df_audit from anon,authenticated;
grant select on public.df_profiles,public.df_records,public.df_audit to authenticated;
create function public.df_profile(p_name text,p_role text,p_language integer,p_sms boolean,p_whatsapp boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or length(trim(p_name))=0 or p_role not in ('Farmer','Equipment owner','Rental operator') then raise exception 'Invalid profile';end if;
 insert into public.df_profiles(id,name,role,language,sms,whatsapp) values(auth.uid(),trim(p_name),p_role,p_language,p_sms,p_whatsapp)
 on conflict(id) do update set name=excluded.name,language=excluded.language,sms=excluded.sms,whatsapp=excluded.whatsapp;
end $$;
create function public.df_save(p_id uuid,p_kind text,p_data jsonb,p_version int,p_operation uuid) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); old public.df_records; eq public.df_records; r text; manager boolean; rate numeric; val numeric; f text; parent_id uuid;
begin
 if u is null then raise exception 'Authentication required';end if;
 insert into public.df_operations values(p_operation,u) on conflict do nothing;
 if not found then if exists(select 1 from public.df_operations where id=p_operation and actor=u) then return; end if;raise exception 'Invalid operation';end if;
 select role into strict r from public.df_profiles where id=u;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 select * into old from public.df_records where id=p_id for update;
 if coalesce(old.version,0)<>p_version then raise exception 'Record changed on another device. Refresh before saving.';end if;
 if old.id is not null and old.kind<>p_kind then raise exception 'Record type cannot change';end if;
 p_data:=p_data-'_owner'-'_version'-'id';
 if p_kind='Government schemes' and (r<>'Administrator' or coalesce(p_data->>'source','') !~ '^https://([a-zA-Z0-9-]+[.])+(gov[.]in|nic[.]in)/' or nullif(p_data->>'verified','')::date is null or (p_data->>'verified')::date>current_date or (coalesce(p_data->>'link','')<>'' and p_data->>'link' !~ '^https://([a-zA-Z0-9-]+[.])+(gov[.]in|nic[.]in)/')) then raise exception 'An administrator must verify the official source'; end if;
 if p_kind='Equipment' and r='Farmer' then raise exception 'Equipment owner access required';end if;
 if p_kind='Notifications' then
 if old.owner_id is distinct from u or old.id is null then raise exception 'Cannot edit this notification';end if;
 p_data:=jsonb_set(old.payload,'{read}',to_jsonb(true));
 end if;
 if old.id is not null and old.owner_id is distinct from u and r<>'Administrator' and not(p_kind='Bookings' and public.df_owns_equipment(old.payload->>'equipment')) then raise exception 'Access denied';end if;
 if p_kind in ('Farm & crops','Transactions') and nullif(p_data->>'farmer','') is not null and not exists(select 1 from public.df_records where id=(p_data->>'farmer')::uuid and kind='Farmers' and (owner_id=u or r='Administrator')) then raise exception 'Invalid farmer';end if;
 if p_kind='Applications' and not exists(select 1 from public.df_records where id=(p_data->>'scheme')::uuid and kind='Government schemes') then raise exception 'Invalid scheme';end if;
 if p_kind='Bookings' then
 if old.id is not null and old.payload->>'equipment' is distinct from p_data->>'equipment' then raise exception 'Equipment cannot be reassigned';end if;
 select * into strict eq from public.df_records where id=(p_data->>'equipment')::uuid and kind='Equipment' for update;
 manager:=eq.owner_id=u or r='Administrator';
 if old.id is null and (eq.payload->>'listed' is distinct from 'true' or eq.payload->>'condition'='Under repair') then raise exception 'Equipment unavailable';end if;
 if not manager then
 if old.id is null then p_data:=p_data||'{"status":"Requested","paid":0,"deposit":0,"delivery":0}'::jsonb;
 elsif old.payload->>'status' in ('Requested','Approved') and p_data->>'status'='Cancelled' then p_data:=old.payload||'{"status":"Cancelled"}'::jsonb;
 else raise exception 'Only the equipment manager may update this booking';end if;
 end if;
 if coalesce(p_data->>'status','') not in ('Requested','Approved','Active','Completed','Cancelled','Overdue') or nullif(p_data->>'start','')::date is null or nullif(p_data->>'end','')::date is null or (p_data->>'end')::date<(p_data->>'start')::date or coalesce((p_data->>'units')::numeric,0)<=0 then raise exception 'Invalid booking dates or quantity';end if;
 if p_data->>'status' in ('Active','Approved','Overdue') and exists(select 1 from public.df_records b where b.kind='Bookings' and b.id<>p_id and b.payload->>'equipment'=eq.id::text and b.payload->>'status' in ('Active','Approved','Overdue') and (b.payload->>'start')::date<=(p_data->>'end')::date and (b.payload->>'end')::date>=(p_data->>'start')::date) then raise exception 'Equipment already booked for these dates';end if;
 rate:=coalesce((old.payload->>'rate')::numeric,(eq.payload->>'rate')::numeric,0);
 val:=rate*(p_data->>'units')::numeric+coalesce((p_data->>'delivery')::numeric,0);
 if coalesce((p_data->>'paid')::numeric,0)>val then raise exception 'Payment exceeds rental total';end if;
 p_data:=p_data||jsonb_build_object('name',eq.payload->>'name','rate',rate,'total',val);
 end if;
 foreach f in array array['paid','deposit','delivery','rate','amount','units','area','maintenance','fuel','quantity'] loop
 if coalesce(nullif(p_data->>f,'')::numeric,0)<0 then raise exception 'Amounts must be positive';end if;end loop;
 insert into public.df_records(id,kind,owner_id,payload) values(p_id,p_kind,u,p_data) on conflict(id) do update set payload=excluded.payload,version=public.df_records.version+1,updated_at=now();
 insert into public.df_audit(actor,record_id,kind,action) values(u,p_id,p_kind,case when old.id is null then 'Created' else 'Updated' end);
 if p_kind='Government schemes' or p_kind='Applications' or p_kind='Bookings' then
 parent_id:=case when p_kind='Government schemes' then null when p_kind='Bookings' and eq.owner_id<>u then eq.owner_id else coalesce(old.owner_id,u) end;
 insert into public.df_records(id,kind,owner_id,payload) values(gen_random_uuid(),'Notifications',parent_id,jsonb_build_object('name',p_kind||' update','details',coalesce(p_data->>'name','')||' '||coalesce(p_data->>'status',''),'date',current_date,'read',false));
 end if;
end $$;
revoke execute on function public.df_profile(text,text,int,boolean,boolean),public.df_save(uuid,text,jsonb,int,uuid),public.df_admin(),public.df_owns_equipment(text) from public,anon;
grant execute on function public.df_profile(text,text,int,boolean,boolean),public.df_save(uuid,text,jsonb,int,uuid),public.df_admin(),public.df_owns_equipment(text) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('doomfarm-files','doomfarm-files',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf']);
create policy df_file_write on storage.objects for insert to authenticated with check(bucket_id='doomfarm-files' and (storage.foldername(name))[1]=auth.uid()::text);
create policy df_file_read on storage.objects for select to authenticated using(bucket_id='doomfarm-files' and ((storage.foldername(name))[1]=auth.uid()::text or public.df_admin()));
insert into public.df_records(id,kind,payload) values
(gen_random_uuid(),'Government schemes','{"name":"PM-KISAN","department":"Ministry of Agriculture and Farmers Welfare","state":"All states","benefit":"Income support","details":"Eligible landholding farmer families receive ₹6,000 per year in three instalments.","eligibility":"Eligibility is subject to PM-KISAN exclusion criteria.","documents":"Check the official registration portal.","category":"Landholders","crop":"All crops","source":"https://agriculture.wb.gov.in/pm-krishak-samman-nidhi-pm-kisan-","link":"https://pmkisan.gov.in/","verified":"2026-12-03"}'),
(gen_random_uuid(),'Government schemes','{"name":"Namo Shetkari Mahasanman Nidhi","department":"Agriculture Department, Maharashtra","state":"Maharashtra","benefit":"Income support","details":"State income support supplements PM-KISAN for eligible Maharashtra beneficiaries.","eligibility":"Linked to PM-KISAN registration and eligibility under the state resolution.","category":"Landholders","crop":"All crops","source":"https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202306151745513101.pdf","verified":"2026-12-03"}');
commit;

