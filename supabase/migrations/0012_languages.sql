-- Languages someone is comfortable dating in ('en', 'de'). Null = not answered yet.
alter table public.profiles add column if not exists languages text[];
