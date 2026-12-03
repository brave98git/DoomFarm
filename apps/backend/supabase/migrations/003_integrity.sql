begin;
-- Expose only rental-facing details for equipment outside the operator's portfolio.
alter policy df_read on public.df_records using(owner_id=auth.uid() or public.df_admin() or kind='Government schemes' or (kind='Notifications' and owner_id is null) or (kind='Bookings' and public.df_owns_equipment(payload->>'equipment')));
create function public.df_listings() returns table(id uuid,owner_id uuid,payload jsonb) language sql stable security definer set search_path='' as $$
 select e.id,e.owner_id,
 (select jsonb_object_agg(k,v) from jsonb_each(e.payload) j(k,v) where k in ('name','model','category','location','owner','condition','listed','rate','unit','lat','lng')) ||
 jsonb_build_object('files',coalesce((select jsonb_agg(f) from jsonb_array_elements(coalesce(e.payload->'files','[]')) f where f->>'mime' like 'image/%'),'[]'))
 from public.df_records e where e.kind='Equipment' and e.payload->>'listed'='true' and e.owner_id<>auth.uid()
$$;
revoke execute on function public.df_listings() from public,anon;
grant execute on function public.df_listings() to authenticated;
create function public.df_listing_photo(p_path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.df_records e cross join lateral jsonb_array_elements(coalesce(e.payload->'files','[]')) f where e.kind='Equipment' and e.payload->>'listed'='true' and (storage.foldername(p_path))[1]=e.owner_id::text and f->>'path'=p_path and f->>'mime' like 'image/%')
$$;
revoke execute on function public.df_listing_photo(text) from public,anon;
grant execute on function public.df_listing_photo(text) to authenticated;
create policy df_rental_photos on storage.objects for select to authenticated using(bucket_id='doomfarm-files' and public.df_listing_photo(name));
create function public.df_record_checks() returns trigger language plpgsql set search_path='' as $$
declare before_paid numeric:=0; after_paid numeric; history jsonb:='[]'; f jsonb;
begin
 if new.kind in ('Farmers','Equipment','Transactions','Farm & crops','Government schemes') and nullif(trim(new.payload->>'name'),'') is null then raise exception 'A record name is required';end if;
 if new.kind='Equipment' and new.payload->>'listed'='true' and coalesce((new.payload->>'rate')::numeric,0)<=0 then raise exception 'Listed equipment requires a positive rate';end if;
 if new.kind='Transactions' and (coalesce((new.payload->>'amount')::numeric,0)<=0 or coalesce(new.payload->>'type','') not in ('Income','Expense') or nullif(new.payload->>'date','')::date is null) then raise exception 'Invalid transaction';end if;
 if new.kind='Bookings' then
 if tg_op='UPDATE' then
 before_paid:=coalesce((old.payload->>'paid')::numeric,0);
 history:=coalesce(old.payload->'payments','[]');
 if history='[]'::jsonb and before_paid>0 then history:=jsonb_build_array(jsonb_build_object('amount',before_paid,'date',coalesce(old.payload->>'paymentDate',old.payload->>'start'),'method',old.payload->>'method'));end if;
 end if;
 after_paid:=coalesce((new.payload->>'paid')::numeric,0);
 if after_paid<>before_paid then history:=history||jsonb_build_array(jsonb_build_object('date',current_date,'amount',after_paid-before_paid,'method',coalesce(new.payload->>'method','Cash')));end if;
 new.payload:=new.payload||jsonb_build_object('payments',history);
 end if;
 if new.kind='Government schemes' then perform nullif(new.payload->>'deadline','')::date;end if;
 for f in select * from jsonb_array_elements(coalesce(new.payload->'files','[]')) loop
 if f ? 'uri' or f ? 'pending' or split_part(coalesce(f->>'path',''), '/',1)<>new.owner_id::text then raise exception 'Invalid attachment owner or pending upload';end if;
 end loop;
 return new;
end $$;
create trigger df_check_record before insert or update on public.df_records for each row execute function public.df_record_checks();
update public.df_records set payload=jsonb_set(payload,'{documents}','"The department lists an Aadhaar-linked mobile number, an NPCI-valid bank account and completed biometric e-KYC."') where kind='Government schemes' and payload->>'name'='PM-KISAN' and version=1;
commit;

