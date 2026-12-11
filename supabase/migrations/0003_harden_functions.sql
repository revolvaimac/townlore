alter function public.is_live(text, timestamptz) set search_path = public;
alter function public.touch_updated_at() set search_path = public;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
