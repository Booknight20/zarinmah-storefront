-- ZarinMah Production RLS, storage and trigger foundation.
-- PREPARED ONLY. Requires the additive schema migration first.
-- No data rows are copied, deleted, or overwritten by this migration.
begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.zarinmah_is_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
  select auth.uid() is not null
     and exists (
       select 1 from public.user_roles
       where user_id = auth.uid() and role = 'admin'
     );
$function$;
revoke all on function private.zarinmah_is_admin() from public, anon;
grant execute on function private.zarinmah_is_admin() to authenticated;

-- Profile access: self-service only for own row; global visibility/editing only for admin.
drop policy if exists "Users can create own profile" on public.profiles;
create policy "Users can create own profile" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "Admins can view all member profiles" on public.profiles;
create policy "Admins can view all member profiles" on public.profiles
  for select to authenticated using (private.zarinmah_is_admin());
drop policy if exists "Admins can update member profiles" on public.profiles;
create policy "Admins can update member profiles" on public.profiles
  for update to authenticated using (private.zarinmah_is_admin()) with check (private.zarinmah_is_admin());
grant insert, update on public.profiles to authenticated;

-- Role visibility and admin-only role management.
drop policy if exists "Admins can view all user roles" on public.user_roles;
create policy "Admins can view all user roles" on public.user_roles
  for select to authenticated using (private.zarinmah_is_admin());
drop policy if exists "Admins can insert user roles" on public.user_roles;
create policy "Admins can insert user roles" on public.user_roles
  for insert to authenticated with check (private.zarinmah_is_admin());
drop policy if exists "Admins can update user roles" on public.user_roles;
create policy "Admins can update user roles" on public.user_roles
  for update to authenticated using (private.zarinmah_is_admin()) with check (private.zarinmah_is_admin());
grant insert, update on public.user_roles to authenticated;

-- Listing and request visibility for owners and the two operational staff roles.
drop policy if exists "Account owners and listing managers can view listings" on public.listings;
create policy "Account owners and listing managers can view listings" on public.listings
  for select to authenticated using (
    owner_user_id = auth.uid()
    or exists (
      select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.role in ('admin','listing_manager')
    )
  );
drop policy if exists "Admins can update listing payment status" on public.listings;
create policy "Admins can update listing payment status" on public.listings
  for update to authenticated using (private.zarinmah_is_admin())
  with check (private.zarinmah_is_admin());

drop policy if exists "Account owners and managers can view purchase requests" on public.purchase_requests;
create policy "Account owners and managers can view purchase requests" on public.purchase_requests
  for select to authenticated using (
    buyer_user_id = auth.uid()
    or exists (
      select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.role in ('admin','listing_manager')
    )
  );

-- Admin-only audit access; the insert policy binds the actor to the current session.
drop policy if exists "Admins can read admin audit logs" on public.admin_audit_logs;
create policy "Admins can read admin audit logs" on public.admin_audit_logs
  for select to authenticated using (private.zarinmah_is_admin());
drop policy if exists "Admins can insert admin audit logs" on public.admin_audit_logs;
create policy "Admins can insert admin audit logs" on public.admin_audit_logs
  for insert to authenticated with check (
    actor_user_id = (select auth.uid()) and private.zarinmah_is_admin()
  );
grant select, insert on public.admin_audit_logs to authenticated;

-- Public visit collection is insert-only; analytics reads remain server-side.
drop policy if exists "Anonymous visitors can record site visits" on public.site_visit_events;
create policy "Anonymous visitors can record site visits" on public.site_visit_events
  for insert to anon with check (
    visitor_id is not null and session_id is not null and char_length(path) <= 200
  );
grant insert on public.site_visit_events to anon;

-- Payment orders and subscriptions: sellers can read only their own rows; admins review orders.
drop policy if exists "Users can read own seller payment orders" on public.seller_payment_orders;
create policy "Users can read own seller payment orders" on public.seller_payment_orders
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Admins can read all seller payment orders" on public.seller_payment_orders;
create policy "Admins can read all seller payment orders" on public.seller_payment_orders
  for select to authenticated using (private.zarinmah_is_admin());
drop policy if exists "Admins can update seller payment orders" on public.seller_payment_orders;
create policy "Admins can update seller payment orders" on public.seller_payment_orders
  for update to authenticated using (private.zarinmah_is_admin())
  with check (private.zarinmah_is_admin());
grant select, update on public.seller_payment_orders to authenticated;

drop policy if exists "Users can read own seller subscriptions" on public.seller_subscriptions;
create policy "Users can read own seller subscriptions" on public.seller_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Admins can read seller subscriptions" on public.seller_subscriptions;
create policy "Admins can read seller subscriptions" on public.seller_subscriptions
  for select to authenticated using (private.zarinmah_is_admin());
grant select on public.seller_subscriptions to authenticated;

-- The current UI reads notifications with the user's JWT. Staging had no SELECT policy/grant,
-- so this intentionally fixes that defect without exposing other users' notifications.
drop policy if exists "Users can read own notifications" on public.user_notifications;
create policy "Users can read own notifications" on public.user_notifications
  for select to authenticated using (recipient_user_id = (select auth.uid()));
grant select on public.user_notifications to authenticated;

-- Site settings: only admins may manage; the two public setting groups are readable as needed.
drop policy if exists "Admins can manage site settings" on public.zarinmah_site_settings;
create policy "Admins can manage site settings" on public.zarinmah_site_settings
  for all to authenticated using (private.zarinmah_is_admin())
  with check (private.zarinmah_is_admin());
drop policy if exists "Authenticated users can read seller payment configuration" on public.zarinmah_site_settings;
create policy "Authenticated users can read seller payment configuration" on public.zarinmah_site_settings
  for select to authenticated using (setting_key in ('seller_payment_config','seller_tariff_config'));
drop policy if exists "Public can read homepage slogan settings" on public.zarinmah_site_settings;
create policy "Public can read homepage slogan settings" on public.zarinmah_site_settings
  for select to anon, authenticated using (setting_key = 'homepage_slogans');
grant select on public.zarinmah_site_settings to anon, authenticated;
grant insert, update, delete on public.zarinmah_site_settings to authenticated;

-- Create only the missing private payment-receipts bucket; do not modify existing buckets.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-receipts','payment-receipts',false,1536000,
  array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

-- Storage policies are scoped by bucket and authenticated owner.
drop policy if exists "Members can upload own listing photos" on storage.objects;
create policy "Members can upload own listing photos" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'listing-images' and owner_id = (select auth.uid())::text
  );
drop policy if exists "Members can upload own listing invoices" on storage.objects;
create policy "Members can upload own listing invoices" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'listing-invoices' and owner_id = (select auth.uid())::text
  );
drop policy if exists "Members can delete own failed listing uploads" on storage.objects;
create policy "Members can delete own failed listing uploads" on storage.objects
  for delete to authenticated using (
    bucket_id in ('listing-images','listing-invoices')
    and owner_id = (select auth.uid())::text
  );
drop policy if exists "Admins can manage listing image objects" on storage.objects;
create policy "Admins can manage listing image objects" on storage.objects
  for all to authenticated using (bucket_id='listing-images' and private.zarinmah_is_admin())
  with check (bucket_id='listing-images' and private.zarinmah_is_admin());
drop policy if exists "Admins can manage private invoice objects" on storage.objects;
create policy "Admins can manage private invoice objects" on storage.objects
  for all to authenticated using (bucket_id='listing-invoices' and private.zarinmah_is_admin())
  with check (bucket_id='listing-invoices' and private.zarinmah_is_admin());

drop policy if exists "Members can upload own payment receipts" on storage.objects;
create policy "Members can upload own payment receipts" on storage.objects
  for insert to authenticated with check (
    bucket_id='payment-receipts' and owner_id=(select auth.uid())::text
  );
drop policy if exists "Members can delete own payment receipts" on storage.objects;
create policy "Members can delete own payment receipts" on storage.objects
  for delete to authenticated using (
    bucket_id='payment-receipts' and owner_id=(select auth.uid())::text
  );
drop policy if exists "Admins can manage payment receipts" on storage.objects;
create policy "Admins can manage payment receipts" on storage.objects
  for all to authenticated using (bucket_id='payment-receipts' and private.zarinmah_is_admin())
  with check (bucket_id='payment-receipts' and private.zarinmah_is_admin());
drop policy if exists "Admins can read payment receipts" on storage.objects;
create policy "Admins can read payment receipts" on storage.objects
  for select to authenticated using (bucket_id='payment-receipts' and private.zarinmah_is_admin());

commit;
