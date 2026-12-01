-- ZarinMah Production RPC and notification functions.
-- PREPARED ONLY. Requires additive schema + RLS/storage migrations first.
-- All callable SECURITY DEFINER functions have explicit authentication/role checks,
-- a pinned search_path with pg_temp last, and narrowly scoped EXECUTE grants.
begin;

create or replace function public.create_purchase_request_notifications()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  seller_id uuid;
  listing_label text;
  rejection_message text;
begin
  select l.owner_user_id,
         coalesce(nullif(l.title, ''), nullif(l.product_type, ''), 'آگهی')
    into seller_id, listing_label
    from public.listings l
   where l.id = new.listing_id;

  if tg_op = 'INSERT' then
    if seller_id is not null then
      insert into public.user_notifications
        (recipient_user_id,event_key,notification_type,title,message,request_id)
      values
        (seller_id,'purchase-request:new:' || new.id::text,
         'purchase_request_new','درخواست خرید جدید',
         'برای آگهی «' || listing_label || '» درخواست خرید ثبت شده است.',new.id)
      on conflict (event_key) do nothing;
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if new.status='approved' and new.buyer_user_id is not null then
      insert into public.user_notifications
        (recipient_user_id,event_key,notification_type,title,message,request_id)
      values
        (new.buyer_user_id,'purchase-request:approved:' || new.id::text,
         'purchase_request_approved','درخواست خرید تأیید شد',
         'فروشنده درخواست شما برای آگهی «' || listing_label || '» را تأیید کرده است. مهلت پرداخت در پنل شما نمایش داده می‌شود.',new.id)
      on conflict (event_key) do nothing;
    elsif new.status='rejected' and new.buyer_user_id is not null then
      rejection_message := 'فروشنده درخواست شما برای آگهی «' || listing_label || '» را نپذیرفته است.';
      if nullif(trim(new.rejection_reason_label),'') is not null then
        rejection_message := rejection_message || ' علت: ' || trim(new.rejection_reason_label) || '.';
      end if;
      if nullif(trim(new.rejection_reason_text),'') is not null then
        rejection_message := rejection_message || ' توضیح فروشنده: ' || trim(new.rejection_reason_text);
      end if;
      insert into public.user_notifications
        (recipient_user_id,event_key,notification_type,title,message,request_id)
      values
        (new.buyer_user_id,'purchase-request:rejected:' || new.id::text,
         'purchase_request_rejected','درخواست خرید رد شد',rejection_message,new.id)
      on conflict (event_key) do nothing;
    elsif new.status='expired' and new.buyer_user_id is not null then
      insert into public.user_notifications
        (recipient_user_id,event_key,notification_type,title,message,request_id)
      values
        (new.buyer_user_id,'purchase-request:expired:' || new.id::text,
         'purchase_request_expired','مهلت پرداخت به پایان رسید',
         'مهلت پرداخت درخواست آگهی «' || listing_label || '» به پایان رسیده است.',new.id)
      on conflict (event_key) do nothing;
    elsif new.status='paid' then
      if new.buyer_user_id is not null then
        insert into public.user_notifications
          (recipient_user_id,event_key,notification_type,title,message,request_id)
        values
          (new.buyer_user_id,'purchase-request:paid:buyer:' || new.id::text,
           'purchase_payment_paid','پرداخت با موفقیت تأیید شد',
           'پرداخت درخواست آگهی «' || listing_label || '» تأیید شده است.',new.id)
        on conflict (event_key) do nothing;
      end if;
      if seller_id is not null then
        insert into public.user_notifications
          (recipient_user_id,event_key,notification_type,title,message,request_id)
        values
          (seller_id,'purchase-request:paid:seller:' || new.id::text,
           'purchase_payment_paid','پرداخت خریدار تأیید شد',
           'پرداخت دسترسی به اطلاعات تماس برای آگهی «' || listing_label || '» تأیید شده است.',new.id)
        on conflict (event_key) do nothing;
      end if;
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists purchase_request_notifications_after_insert on public.purchase_requests;
create trigger purchase_request_notifications_after_insert
  after insert on public.purchase_requests
  for each row execute function public.create_purchase_request_notifications();
drop trigger if exists purchase_request_notifications_after_update on public.purchase_requests;
create trigger purchase_request_notifications_after_update
  after update of status on public.purchase_requests
  for each row execute function public.create_purchase_request_notifications();
revoke all on function public.create_purchase_request_notifications() from public, anon, authenticated;

create or replace function public.zarinmah_admin_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
begin
  if auth.uid() is null or not private.zarinmah_is_admin() then
    raise exception 'Admin access required' using errcode='42501';
  end if;
  return (
    with daily as (
      select (created_at at time zone 'Asia/Tehran')::date as day,
             count(*)::bigint as visits,
             count(distinct visitor_id)::bigint as unique_visitors
      from public.site_visit_events
      where created_at >= (((now() at time zone 'Asia/Tehran')::date - 29)::timestamp at time zone 'Asia/Tehran')
      group by 1
    ),
    days as (
      select generate_series(
        (now() at time zone 'Asia/Tehran')::date - 29,
        (now() at time zone 'Asia/Tehran')::date,
        interval '1 day'
      )::date as day
    )
    select jsonb_build_object(
      'members_total',(select count(*) from public.profiles),
      'members_active',(select count(*) from public.profiles where is_active is true),
      'members_inactive',(select count(*) from public.profiles where is_active is not true),
      'members_with_listings',(select count(distinct owner_user_id) from public.listings where owner_user_id is not null and deleted_at is null),
      'listings_total',(select count(*) from public.listings where deleted_at is null),
      'listings_pending',(select count(*) from public.listings where deleted_at is null and status='pending'),
      'listings_published',(select count(*) from public.listings where deleted_at is null and status='published'),
      'listings_sold',(select count(*) from public.listings where deleted_at is null and status='sold'),
      'visits_today',(select count(*) from public.site_visit_events where created_at >= ((now() at time zone 'Asia/Tehran')::date::timestamp at time zone 'Asia/Tehran')),
      'visits_7d',(select count(*) from public.site_visit_events where created_at >= now()-interval '7 days'),
      'visits_30d',(select count(*) from public.site_visit_events where created_at >= now()-interval '30 days'),
      'visits_total',(select count(*) from public.site_visit_events),
      'visitors_30d',(select count(distinct visitor_id) from public.site_visit_events where created_at >= now()-interval '30 days'),
      'visitors_total',(select count(distinct visitor_id) from public.site_visit_events),
      'visits_daily',coalesce((
        select jsonb_agg(jsonb_build_object(
          'day',to_char(days.day,'YYYY-MM-DD'),
          'visits',coalesce(daily.visits,0),
          'unique_visitors',coalesce(daily.unique_visitors,0)
        ) order by days.day)
        from days left join daily using(day)
      ),'[]'::jsonb)
    )
  );
end;
$function$;

create or replace function public.zarinmah_admin_set_member_active(p_member_id uuid,p_is_active boolean)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private, pg_temp
as $function$
begin
  if auth.uid() is null or not private.zarinmah_is_admin() then
    raise exception 'فقط مدیر کل مجاز به تغییر وضعیت حساب اعضاست.' using errcode='42501';
  end if;
  if p_member_id=auth.uid() and p_is_active=false then
    raise exception 'برای جلوگیری از قفل‌شدن پنل، نمی‌توانید حساب خودتان را غیرفعال کنید.' using errcode='42501';
  end if;
  update public.profiles set is_active=p_is_active,updated_at=now() where id=p_member_id;
  if not found then raise exception 'عضو موردنظر پیدا نشد.'; end if;
  return true;
end;
$function$;

create or replace function public.zarinmah_admin_set_listing_status(p_listing_id bigint,p_action text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_user_id uuid:=auth.uid();
  v_listing public.listings%rowtype;
begin
  if v_user_id is null or not exists (
    select 1 from public.user_roles where user_id=v_user_id and role in ('admin','listing_manager')
  ) then raise exception 'دسترسی مدیریت آگهی برای این حساب مجاز نیست.' using errcode='42501'; end if;
  select * into v_listing from public.listings where id=p_listing_id for update;
  if not found then raise exception 'آگهی پیدا نشد.'; end if;
  if p_action='publish' then
    if v_listing.payment_status='awaiting_payment' then raise exception 'ابتدا باید پرداخت آگهی تأیید شود.'; end if;
    if v_listing.deleted_at is not null or v_listing.status<>'pending' then raise exception 'فقط آگهی در انتظار و حذف‌نشده قابل انتشار است.'; end if;
    update public.listings set status='published',published_at=now(),updated_at=now() where id=p_listing_id returning * into v_listing;
  elsif p_action='reject' then
    if v_listing.deleted_at is not null or v_listing.status<>'pending' then raise exception 'فقط آگهی در انتظار بررسی قابل رد است.'; end if;
    update public.listings set deleted_at=now(),updated_at=now() where id=p_listing_id returning * into v_listing;
  elsif p_action='sold' then
    if v_listing.deleted_at is not null or v_listing.status<>'published' then raise exception 'فقط آگهی منتشرشده را می‌توان فروش‌رفته کرد.'; end if;
    update public.listings set status='sold',sold_at=now(),updated_at=now() where id=p_listing_id returning * into v_listing;
  elsif p_action='delete' then
    if v_listing.deleted_at is not null then raise exception 'این آگهی قبلاً حذف شده است.'; end if;
    update public.listings set deleted_at=now(),updated_at=now() where id=p_listing_id returning * into v_listing;
  elsif p_action='restore' then
    if v_listing.deleted_at is null then raise exception 'این آگهی حذف نشده است.'; end if;
    update public.listings set deleted_at=null,status='pending',updated_at=now() where id=p_listing_id returning * into v_listing;
  else raise exception 'عملیات مدیریتی آگهی معتبر نیست.';
  end if;
  return to_jsonb(v_listing);
end;
$function$;

create or replace function public.zarinmah_owner_set_listing_status(p_listing_id bigint,p_action text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_user_id uuid:=auth.uid();
  v_listing public.listings%rowtype;
begin
  if v_user_id is null then raise exception 'برای ادامه وارد حساب کاربری شوید.' using errcode='42501'; end if;
  select * into v_listing from public.listings where id=p_listing_id and owner_user_id=v_user_id for update;
  if not found or v_listing.deleted_at is not null then raise exception 'آگهی پیدا نشد یا قابل تغییر نیست.'; end if;
  if p_action='sold' then
    if v_listing.status<>'published' then raise exception 'فقط آگهی منتشرشده را می‌توانید فروش‌رفته کنید.'; end if;
    update public.listings set status='sold',sold_at=now(),updated_at=now() where id=p_listing_id returning * into v_listing;
  elsif p_action='delete' then
    update public.listings set deleted_at=now(),updated_at=now() where id=p_listing_id returning * into v_listing;
  else raise exception 'عملیات آگهی معتبر نیست.';
  end if;
  return to_jsonb(v_listing);
end;
$function$;

create or replace function public.zarinmah_admin_manage_seller_subscription(
  p_subscription_id bigint,p_action text,p_days integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private, pg_temp
as $function$
declare v_uid uuid:=auth.uid(); v_sub public.seller_subscriptions%rowtype;
begin
  if v_uid is null or not private.zarinmah_is_admin() then raise exception 'فقط مدیرکل می‌تواند اشتراک فروشندگان را مدیریت کند.' using errcode='42501'; end if;
  if p_action not in ('extend','cancel') then raise exception 'عملیات اشتراک معتبر نیست.'; end if;
  select * into v_sub from public.seller_subscriptions where id=p_subscription_id for update;
  if not found then raise exception 'اشتراک پیدا نشد.'; end if;
  if p_action='cancel' then
    update public.seller_subscriptions set status='cancelled' where id=p_subscription_id returning * into v_sub;
  else
    if p_days is null or p_days<1 or p_days>365 then raise exception 'مدت تمدید باید بین ۱ تا ۳۶۵ روز باشد.'; end if;
    update public.seller_subscriptions set status='active',ends_at=greatest(ends_at,now())+make_interval(days=>p_days)
      where id=p_subscription_id returning * into v_sub;
  end if;
  return to_jsonb(v_sub);
end;
$function$;

create or replace function public.zarinmah_admin_review_seller_payment(
  p_order_id bigint,p_action text,p_rejection_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private, pg_temp
as $function$
declare
  v_user_id uuid:=auth.uid();
  v_order public.seller_payment_orders%rowtype;
  v_listing_id bigint;
  v_reason text:=trim(coalesce(p_rejection_reason,''));
  v_new_status text;
  v_meta jsonb;
  v_days integer;
begin
  if v_user_id is null or not private.zarinmah_is_admin() then raise exception 'فقط مدیرکل می‌تواند رسید پرداخت را بررسی کند.' using errcode='42501'; end if;
  if coalesce(p_action,'') not in ('approve','reject') then raise exception 'عملیات بررسی پرداخت معتبر نیست.'; end if;
  select * into v_order from public.seller_payment_orders where id=p_order_id for update;
  if not found then raise exception 'سفارش پرداخت پیدا نشد.'; end if;
  if v_order.status<>'under_review' or v_order.receipt_path is null then raise exception 'فقط رسیدهای ارسال‌شده و در انتظار بررسی قابل تصمیم‌گیری هستند.'; end if;
  if p_action='reject' and length(v_reason)<4 then raise exception 'برای رد رسید، دلیل کوتاهی وارد کنید.'; end if;
  v_new_status:=case when p_action='approve' then 'approved' else 'rejected' end;
  if p_action='approve' and v_order.purpose='listing_fee' and v_order.listing_id is not null then
    update public.listings set payment_status='paid',updated_at=now()
      where id=v_order.listing_id and owner_user_id=v_order.user_id and payment_status='awaiting_payment'
      returning id into v_listing_id;
    if v_listing_id is null then raise exception 'آگهی مرتبط پیدا نشد یا وضعیت پرداخت آن تغییر کرده است.'; end if;
  elsif p_action='approve' and v_order.purpose='package_purchase' then
    v_meta:=coalesce(v_order.metadata,'{}'::jsonb);
    v_days:=nullif(v_meta->>'package_duration_days','')::integer;
    if coalesce(v_days,0)<=0 or coalesce((v_meta->>'package_listing_limit')::integer,0)<=0 or length(coalesce(v_meta->>'package_code',''))=0 then
      raise exception 'اطلاعات طرح ذخیره‌شده در سفارش معتبر نیست.';
    end if;
    update public.seller_subscriptions set status='expired'
      where user_id=v_order.user_id and status='active' and ends_at<=now();
    insert into public.seller_subscriptions(user_id,payment_order_id,package_code,package_name,price_toman,listing_limit,starts_at,ends_at,status)
    values(v_order.user_id,v_order.id,v_meta->>'package_code',coalesce(v_meta->>'package_name',v_order.package_name),
      v_order.amount_toman,(v_meta->>'package_listing_limit')::integer,now(),now()+make_interval(days=>v_days),'active');
  end if;
  update public.seller_payment_orders
    set status=v_new_status,reviewed_by=v_user_id,reviewed_at=now(),updated_at=now(),
        rejection_reason=case when p_action='reject' then v_reason else null end
    where id=p_order_id returning * into v_order;
  return to_jsonb(v_order);
end;
$function$;

create or replace function public.zarinmah_create_seller_listing(p_listing jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, storage, pg_temp
as $function$
declare
  v_user_id uuid:=auth.uid();
  v_profile public.profiles%rowtype;
  v_tariff jsonb;
  v_payment jsonb;
  v_free_quota integer;
  v_fee bigint;
  v_duration integer;
  v_listing_count bigint;
  v_paid_required boolean;
  v_package_limit integer:=0;
  v_package_active_count bigint:=0;
  v_covered_by_package boolean:=false;
  v_listing public.listings%rowtype;
  v_order public.seller_payment_orders%rowtype;
  v_verified_phone text;
  v_image_path text;
  v_invoice_path text;
begin
  if v_user_id is null then raise exception 'برای ثبت آگهی ابتدا وارد حساب کاربری شوید.' using errcode='42501'; end if;
  if coalesce(p_listing->>'owner_user_id','')<>v_user_id::text then raise exception 'مالک آگهی با حساب واردشده مطابقت ندارد.'; end if;
  if coalesce(p_listing->>'status','pending')<>'pending' then raise exception 'وضعیت اولیه آگهی معتبر نیست.'; end if;

  select * into v_profile from public.profiles where id=v_user_id;
  if not found or v_profile.is_active is not true
     or length(trim(coalesce(v_profile.full_name,'')))<5
     or length(trim(coalesce(v_profile.username,'')))<3
     or length(trim(coalesce(v_profile.address,'')))<10
     or coalesce(v_profile.national_id,'') !~ '^[0-9]{10}$'
     or coalesce(v_profile.province,'')=''
     or coalesce(v_profile.city,'')='' then
    raise exception 'ابتدا پروفایل فعال و اطلاعات هویتی و نشانی خود را کامل کنید.' using errcode='42501';
  end if;

  select phone into v_verified_phone from auth.users where id=v_user_id;
  if coalesce(v_verified_phone,'')='' or regexp_replace(v_verified_phone,'[^0-9]','','g')<>regexp_replace(coalesce(p_listing->>'seller_mobile',''),'[^0-9]','','g') then
    raise exception 'شماره تماس آگهی باید با شماره تأییدشده حساب یکسان باشد.';
  end if;
  if trim(v_profile.full_name)<>trim(coalesce(p_listing->>'seller_name','')) then
    raise exception 'نام فروشنده باید از پروفایل تکمیل‌شده حساب دریافت شود.';
  end if;

  v_image_path:=regexp_replace(coalesce(p_listing->>'image_url',''),'^.*/storage/v1/object/public/listing-images/','');
  v_invoice_path:=coalesce(p_listing->>'invoice_path','');
  if v_image_path='' or not exists(select 1 from storage.objects where bucket_id='listing-images' and name=v_image_path and owner_id=v_user_id::text) then
    raise exception 'تصویر آگهی متعلق به این حساب نیست یا بارگذاری نشده است.';
  end if;
  if v_invoice_path='' or not exists(select 1 from storage.objects where bucket_id='listing-invoices' and name=v_invoice_path and owner_id=v_user_id::text) then
    raise exception 'فاکتور آگهی متعلق به این حساب نیست یا بارگذاری نشده است.';
  end if;

  select coalesce(setting_value,'{}'::jsonb) into v_tariff from public.zarinmah_site_settings where setting_key='seller_tariff_config';
  select coalesce(setting_value,'{}'::jsonb) into v_payment from public.zarinmah_site_settings where setting_key='seller_payment_config';
  v_free_quota:=greatest(0,least(100,coalesce(nullif(v_tariff->>'free_listing_quota','')::integer,3)));
  v_fee:=greatest(0,coalesce(nullif(v_tariff->>'listing_price_toman','')::bigint,25000));
  v_duration:=greatest(1,least(365,coalesce(nullif(v_tariff->>'listing_duration_days','')::integer,30)));

  select listing_limit into v_package_limit from public.seller_subscriptions
   where user_id=v_user_id and status='active' and starts_at<=now() and ends_at>now()
   order by ends_at desc limit 1;
  if coalesce(v_package_limit,0)>0 then
    select count(*) into v_package_active_count from public.listings
     where owner_user_id=v_user_id and deleted_at is null and status in ('pending','published');
    v_covered_by_package:=v_package_active_count<v_package_limit;
  end if;
  select count(*) into v_listing_count from public.listings
   where owner_user_id=v_user_id and deleted_at is null and status in ('pending','published','sold');
  v_paid_required:=not v_covered_by_package and v_listing_count>=v_free_quota and v_fee>0;

  if v_paid_required and (
    coalesce((v_payment->>'enabled')::boolean,false) is not true
    or length(regexp_replace(coalesce(v_payment->>'card_number',''),'[^0-9]','','g'))<>16
    or length(trim(coalesce(v_payment->>'card_owner','')))<3
  ) then raise exception 'سهمیه رایگان یا ظرفیت اشتراک شما پایان یافته و دریافت پرداخت فعلاً از طرف مدیر غیرفعال است.'; end if;

  insert into public.listings(
    owner_user_id,owner_telegram_id,title,product_type,weight,purity,pricing_method,price,pricing_value,
    description,image_url,status,created_at,updated_at,seller_name,seller_mobile,weight_unit,province,city,
    invoice_path,payment_status
  ) values (
    v_user_id,null,coalesce(nullif(p_listing->>'title',''),nullif(p_listing->>'product_type','')),
    p_listing->>'product_type',nullif(p_listing->>'weight','')::numeric,nullif(p_listing->>'purity',''),
    p_listing->>'pricing_method',nullif(p_listing->>'price','')::numeric,nullif(p_listing->>'pricing_value','')::numeric,
    p_listing->>'description',p_listing->>'image_url','pending',now(),now(),v_profile.full_name,v_verified_phone,
    p_listing->>'weight_unit',p_listing->>'province',p_listing->>'city',v_invoice_path,
    case when v_paid_required then 'awaiting_payment' when v_covered_by_package then 'package' else 'free' end
  ) returning * into v_listing;

  if v_paid_required then
    insert into public.seller_payment_orders(user_id,purpose,listing_id,amount_toman,payment_method,provider,status,metadata)
    values(v_user_id,'listing_fee',v_listing.id,v_fee,'manual_card_transfer','manual_card_transfer','awaiting_receipt',
      jsonb_build_object('listing_title',v_listing.title,'display_duration_days',v_duration))
    returning * into v_order;
    update public.listings set payment_order_id=v_order.id,updated_at=now() where id=v_listing.id returning * into v_listing;
  end if;
  return jsonb_build_object('listing',to_jsonb(v_listing),'payment_required',v_paid_required,
    'package_covered',v_covered_by_package,'listing_duration_days',v_duration,
    'payment_order',case when v_paid_required then jsonb_build_object('id',v_order.id,'amount_toman',v_order.amount_toman,'purpose',v_order.purpose,'status',v_order.status) else null end);
end;
$function$;

create or replace function public.zarinmah_create_seller_package_order(p_package_code text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private, pg_temp
as $function$
declare
  v_uid uuid:=auth.uid();
  v_profile public.profiles%rowtype;
  v_tariff jsonb;
  v_payment jsonb;
  v_package jsonb;
  v_order public.seller_payment_orders%rowtype;
  v_code text:=trim(coalesce(p_package_code,''));
  v_price bigint;
  v_limit integer;
  v_days integer;
begin
  if v_uid is null then raise exception 'برای خرید اشتراک ابتدا وارد حساب کاربری شوید.' using errcode='42501'; end if;
  select * into v_profile from public.profiles where id=v_uid;
  if not found or v_profile.is_active is not true or length(trim(coalesce(v_profile.full_name,'')))<5
     or length(trim(coalesce(v_profile.username,'')))<3 or length(trim(coalesce(v_profile.address,'')))<10 then
    raise exception 'ابتدا پروفایل فعال و کامل خود را تکمیل کنید.' using errcode='42501';
  end if;
  select setting_value into v_tariff from public.zarinmah_site_settings where setting_key='seller_tariff_config';
  select setting_value into v_payment from public.zarinmah_site_settings where setting_key='seller_payment_config';
  if coalesce((v_payment->>'enabled')::boolean,false) is not true
     or coalesce(v_payment->>'method','')<>'manual_card_transfer'
     or length(regexp_replace(coalesce(v_payment->>'card_number',''),'[^0-9]','','g'))<>16
     or length(trim(coalesce(v_payment->>'card_owner','')))<3 then
    raise exception 'پرداخت کارت‌به‌کارت اشتراک در حال حاضر فعال نیست.';
  end if;
  select p into v_package from jsonb_array_elements(coalesce(v_tariff->'packages','[]'::jsonb)) p
    where p->>'code'=v_code and coalesce((p->>'active')::boolean,false)=true limit 1;
  if v_package is null then raise exception 'این طرح در حال حاضر قابل خرید نیست.'; end if;
  v_price:=nullif(v_package->>'price_toman','')::bigint;
  v_limit:=nullif(v_package->>'listing_limit','')::integer;
  v_days:=nullif(v_package->>'duration_days','')::integer;
  if coalesce(v_price,0)<=0 or coalesce(v_limit,0)<=0 or coalesce(v_days,0)<=0 then raise exception 'اطلاعات طرح اشتراک معتبر نیست.'; end if;
  insert into public.seller_payment_orders(user_id,purpose,package_code,package_name,amount_toman,payment_method,provider,status,metadata)
  values(v_uid,'package_purchase',v_code,left(v_package->>'name',100),v_price,
    'manual_card_transfer','manual_card_transfer','awaiting_receipt',
    jsonb_build_object('package_code',v_code,'package_name',v_package->>'name',
      'package_price_toman',v_price,'package_listing_limit',v_limit,'package_duration_days',v_days,
      'payment_card_number',v_payment->>'card_number','payment_card_owner',v_payment->>'card_owner',
      'payment_instructions',v_payment->>'instructions'))
  returning * into v_order;
  return to_jsonb(v_order);
end;
$function$;

create or replace function public.zarinmah_submit_payment_receipt(
  p_order_id bigint,p_amount_toman bigint,p_payer_name text,p_tracking_code text,p_receipt_path text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, storage, pg_temp
as $function$
declare v_user_id uuid:=auth.uid(); v_order public.seller_payment_orders%rowtype;
begin
  if v_user_id is null then raise exception 'برای ارسال رسید ابتدا وارد حساب کاربری شوید.' using errcode='42501'; end if;
  if length(trim(coalesce(p_payer_name,'')))<3 or length(trim(coalesce(p_tracking_code,'')))<4 then
    raise exception 'نام پرداخت‌کننده و شماره پیگیری معتبر الزامی است.';
  end if;
  if p_receipt_path is null or p_receipt_path not like v_user_id::text || '/%' then raise exception 'مسیر فایل رسید معتبر نیست.'; end if;
  if not exists(select 1 from storage.objects where bucket_id='payment-receipts' and name=p_receipt_path and owner_id=v_user_id::text) then
    raise exception 'فایل رسید متعلق به این حساب نیست یا بارگذاری نشده است.';
  end if;
  select * into v_order from public.seller_payment_orders where id=p_order_id and user_id=v_user_id for update;
  if not found then raise exception 'سفارش پرداخت پیدا نشد یا متعلق به حساب شما نیست.'; end if;
  if v_order.status not in ('awaiting_receipt','rejected') then raise exception 'این سفارش در وضعیت دریافت رسید نیست.'; end if;
  if p_amount_toman<>v_order.amount_toman then raise exception 'مبلغ واریزی با مبلغ سفارش مطابقت ندارد.'; end if;
  update public.seller_payment_orders set payer_name=trim(p_payer_name),tracking_code=trim(p_tracking_code),
    receipt_path=p_receipt_path,status='under_review',rejection_reason=null,updated_at=now()
    where id=p_order_id returning * into v_order;
  return to_jsonb(v_order);
end;
$function$;

-- Explicit execute grants: authenticated only; never expose these RPCs to anon.
revoke all on function public.zarinmah_admin_dashboard_stats() from public, anon;
revoke all on function public.zarinmah_admin_set_member_active(uuid,boolean) from public, anon;
revoke all on function public.zarinmah_admin_set_listing_status(bigint,text) from public, anon;
revoke all on function public.zarinmah_owner_set_listing_status(bigint,text) from public, anon;
revoke all on function public.zarinmah_admin_manage_seller_subscription(bigint,text,integer) from public, anon;
revoke all on function public.zarinmah_admin_review_seller_payment(bigint,text,text) from public, anon;
revoke all on function public.zarinmah_create_seller_listing(jsonb) from public, anon;
revoke all on function public.zarinmah_create_seller_package_order(text) from public, anon;
revoke all on function public.zarinmah_submit_payment_receipt(bigint,bigint,text,text,text) from public, anon;
grant execute on function public.zarinmah_admin_dashboard_stats() to authenticated;
grant execute on function public.zarinmah_admin_set_member_active(uuid,boolean) to authenticated;
grant execute on function public.zarinmah_admin_set_listing_status(bigint,text) to authenticated;
grant execute on function public.zarinmah_owner_set_listing_status(bigint,text) to authenticated;
grant execute on function public.zarinmah_admin_manage_seller_subscription(bigint,text,integer) to authenticated;
grant execute on function public.zarinmah_admin_review_seller_payment(bigint,text,text) to authenticated;
grant execute on function public.zarinmah_create_seller_listing(jsonb) to authenticated;
grant execute on function public.zarinmah_create_seller_package_order(text) to authenticated;
grant execute on function public.zarinmah_submit_payment_receipt(bigint,bigint,text,text,text) to authenticated;

commit;
