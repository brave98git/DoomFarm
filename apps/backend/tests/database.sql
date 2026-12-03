-- Run with psql -v ON_ERROR_STOP=1. All fixtures are rolled back.
begin;
do $$
declare farmer uuid:=gen_random_uuid(); owner_id uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); token uuid:=gen_random_uuid(); private_id uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(farmer),(owner_id);
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 perform public.df_profile('Test owner','Equipment owner',0,false,false);
 perform public.df_save(eid,'Equipment','{"name":"Test tractor","listed":true,"rate":800,"condition":"Good"}',0,token);
 perform public.df_save(eid,'Equipment','{"name":"Test tractor","listed":true,"rate":800,"condition":"Good"}',0,token);
 perform public.df_save(private_id,'Farmers','{"name":"Private farmer"}',0,gen_random_uuid());
 perform set_config('request.jwt.claim.sub',farmer::text,true);
 perform public.df_profile('Test farmer','Farmer',0,false,false);
 perform public.df_save(bid,'Bookings',jsonb_build_object('equipment',eid,'units',2,'start',current_date,'end',current_date,'status','Active','paid',1600),0,gen_random_uuid());
 if not exists(select 1 from public.df_records where id=bid and payload->>'status'='Requested' and payload->>'total'='1600' and payload->>'paid'='0') then raise exception 'Booking terms failed';end if;
 execute 'set local role authenticated';
 if exists(select from public.df_records where id=private_id) then raise exception 'Private record leaked';end if;
 if exists(select from public.df_records where id=eid) or not exists(select from public.df_listings() where id=eid) then raise exception 'Listing privacy failed';end if;
 begin perform public.df_save(eid,'Equipment','{"name":"Changed"}',1,gen_random_uuid());raise exception using errcode='ZX001',message='Unauthorized equipment write allowed';exception when sqlstate 'P0001' then null;end;
 begin perform public.df_save(gen_random_uuid(),'Government schemes','{"name":"Unverified"}',0,gen_random_uuid());raise exception using errcode='ZX001',message='Unauthorized scheme write allowed';exception when sqlstate 'P0001' then null;end;
 execute 'reset role';
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 perform public.df_save(bid,'Bookings',(select payload||'{"status":"Approved"}'::jsonb from public.df_records where id=bid),1,gen_random_uuid());
 begin perform public.df_save(gen_random_uuid(),'Bookings',jsonb_build_object('equipment',eid,'units',1,'start',current_date,'end',current_date,'status','Active'),0,gen_random_uuid());raise exception using errcode='ZX001',message='Overlap accepted';exception when sqlstate 'P0001' then null;end;
end $$;
rollback;

