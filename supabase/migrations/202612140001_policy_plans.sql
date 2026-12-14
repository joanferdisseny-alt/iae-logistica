begin;

-- Account, role and site are stable for a statement. Only cache calls without row arguments.
-- ALTER POLICY preserves command, role grants and policy mode.
alter policy "Users can read their own profile" on public.profiles
  using (id = (select auth.uid()) or (select public.user_role()) = 'admin');
alter policy "Users can read their own notification preferences" on public.notification_preferences
  using (profile_id = (select auth.uid()) or (select public.user_role()) = 'admin');
alter policy "Users can read their own notification events" on public.notification_events
  using (profile_id = (select auth.uid()) or (select public.user_role()) = 'admin');

alter policy "Inventory readable by authenticated users" on public.inventory_items
  using ((select public.user_role()) = 'admin' or
    ((select public.user_role()) is not null and headquarters_id = (select public.user_headquarters_id())));
alter policy "Admins manage inventory" on public.inventory_items
  using ((select public.user_role()) = 'admin') with check ((select public.user_role()) = 'admin');
alter policy "Editors create inventory" on public.inventory_items
  with check ((select public.user_role()) in ('editor', 'operator')
    and headquarters_id = (select public.user_headquarters_id()) and created_by = (select auth.uid()));

alter policy logistics_requests_read on public.logistics_requests
  using (public.can_manage_logistics_requests(headquarters_id)
    or (created_by = (select auth.uid()) and headquarters_id = (select public.portal_headquarters_id())));
alter policy logistics_requests_create on public.logistics_requests
  with check (created_by = (select auth.uid()) and status = 'pending'
    and ((select public.user_role()) = 'admin' or headquarters_id = (select public.portal_headquarters_id()))
    and exists (select 1 from public.headquarters h where h.id = logistics_requests.headquarters_id and h.is_active));
alter policy logistics_requests_cancel_own on public.logistics_requests
  using (created_by = (select auth.uid()) and headquarters_id = (select public.portal_headquarters_id()) and status = 'pending')
  with check (created_by = (select auth.uid()) and headquarters_id = (select public.portal_headquarters_id()) and status = 'cancelled');

alter policy volunteers_read on public.volunteers
  using ((select public.user_role()) = 'admin'
    or (profile_id = (select auth.uid()) and (select public.portal_headquarters_id()) is not null));
alter policy uniformity_drafts_create on public.uniformity_import_drafts
  with check ((select public.user_role()) = 'admin' and created_by = (select auth.uid()));
alter policy inventory_import_drafts_read on public.inventory_import_drafts
  using ((select public.user_role()) = 'admin' and created_by = (select auth.uid()));
alter policy member_imports_read on public.member_imports
  using ((select public.user_role()) = 'admin' and created_by = (select auth.uid()));
alter policy member_requests_read on public.member_provision_requests
  using ((select public.user_role()) = 'admin' and exists (
    select 1 from public.member_imports b where b.id = member_provision_requests.batch_id and b.created_by = (select auth.uid())
  ));

commit;
