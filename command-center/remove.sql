-- Takes the command center out of a database again. Product data is not touched.
drop function if exists public.command_center_load(text), public.command_center_save_source(text, text, jsonb),
  public.command_center_save_readings(text, jsonb), public.command_center_set_done(text, text, boolean),
  public.command_center_add_note(text, text, text, text, date), public.command_center_remove_note(text, text),
  public.command_center_totals(text);
drop schema if exists command_center cascade;
