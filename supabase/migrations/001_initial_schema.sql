-- Learn Vocab By Explain AI — Initial PostgreSQL / Supabase Schema
-- Multi-tenant ready with Row-Level Security (RLS) on all user tables.

create extension if not exists pgcrypto;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text default '',
  plan_tier text not null default 'free' check (plan_tier in ('free', 'pro')),
  streak_days int not null default 0,
  last_studied_date date,
  ai_credits_used_today int not null default 0,
  ai_credits_reset_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. User Settings (Learning preferences, AI Adapter BYOK, Notifications)
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_word_count int not null default 5 check (daily_word_count between 1 and 20),
  notify_time text not null default '20:00',
  timezone text not null default 'Asia/Ho_Chi_Minh',
  notify_channel text not null default 'telegram' check (notify_channel in ('telegram', 'webhook', 'zalo', 'none')),
  telegram_chat_id text default '',
  zalo_uid text default '',
  webhook_url text default '',
  target_level text not null default 'B1' check (target_level in ('A2', 'B1', 'B2', 'C1')),
  explain_language text not null default 'both' check (explain_language in ('vi', 'en', 'both')),
  ai_provider text not null default 'gemini' check (ai_provider in ('gemini', 'deepseek', 'openai', 'custom')),
  ai_model text not null default 'gemini-2.5-flash',
  ai_base_url text default '',
  encrypted_api_key text default '',
  updated_at timestamptz not null default now()
);

-- 3. Personal API Tokens (for iOS Shortcut & Browser Extension Auto_Vocab_Study4)
create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  token_prefix text not null,
  token_hash text not null unique,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_api_tokens_user_id on public.api_tokens(user_id);

-- 4. Vocab Lists / Decks (Compatible with Auto_Vocab_Study4 term lists)
create table if not exists public.vocab_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  color text not null default '#059669',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists idx_vocab_lists_user_name on public.vocab_lists(user_id, lower(name));

-- 5. Vocab Words (Rich metadata + FSRS scheduling state)
create table if not exists public.vocab_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  list_id uuid references public.vocab_lists(id) on delete set null,
  term text not null,
  normalized_term text not null,
  ipa text not null default '',
  pos text[] not null default '{}',
  meaning_vi text not null default '',
  meaning_en text not null default '',
  nuance text not null default '',
  collocations jsonb not null default '[]'::jsonb,
  examples jsonb not null default '[]'::jsonb,
  confusable_words jsonb not null default '[]'::jsonb,
  context_sentence text not null default '',
  source_url text not null default '',
  note text not null default '',
  tags text[] not null default '{}',
  source text not null default 'manual' check (source in ('manual', 'extension', 'ios_shortcut', 'starter_pack')),
  encounter_count int not null default 1,
  mastery_level int not null default 1 check (mastery_level between 1 and 5),
  fsrs_state int not null default 0,
  fsrs_stability double precision not null default 0,
  fsrs_difficulty double precision not null default 0,
  fsrs_elapsed_days int not null default 0,
  fsrs_scheduled_days int not null default 0,
  fsrs_reps int not null default 0,
  fsrs_lapses int not null default 0,
  last_review_at timestamptz,
  next_review_at timestamptz not null default now(),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, normalized_term)
);
create index if not exists idx_vocab_words_due on public.vocab_words(user_id, archived, next_review_at);
create index if not exists idx_vocab_words_list on public.vocab_words(user_id, list_id);

-- 6. Review Logs
create table if not exists public.review_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  word_id uuid not null references public.vocab_words(id) on delete cascade,
  stage text not null check (stage in ('flashcard_recall', 'explain_ai', 'sentence', 'daily_challenge')),
  user_response text not null default '',
  ai_feedback jsonb,
  rating int not null check (rating between 1 and 4),
  reviewed_at timestamptz not null default now()
);
create index if not exists idx_review_logs_word on public.review_logs(word_id, reviewed_at desc);

-- 7. Daily 5-Word Challenges
create table if not exists public.daily_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_date date not null,
  word_ids uuid[] not null default '{}',
  suggested_prompts jsonb not null default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'completed')),
  submission_mode text check (submission_mode in ('writing', 'speaking')),
  submission_text text,
  ai_evaluation jsonb,
  score int,
  notified_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, challenge_date)
);
create index if not exists idx_daily_challenges_user_date on public.daily_challenges(user_id, challenge_date desc);

-- 8. Shared Dictionary Cache (reduces AI token costs across users in SaaS mode)
create table if not exists public.global_dictionary_cache (
  normalized_term text primary key,
  term text not null,
  ipa text not null default '',
  pos text[] not null default '{}',
  meaning_vi text not null default '',
  meaning_en text not null default '',
  nuance text not null default '',
  collocations jsonb not null default '[]'::jsonb,
  examples jsonb not null default '[]'::jsonb,
  confusable_words jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Enable Row-Level Security on all user tables
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.api_tokens enable row level security;
alter table public.vocab_lists enable row level security;
alter table public.vocab_words enable row level security;
alter table public.review_logs enable row level security;
alter table public.daily_challenges enable row level security;
alter table public.global_dictionary_cache enable row level security;

-- RLS Policies
create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users manage own settings" on public.user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own api_tokens" on public.api_tokens
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own vocab_lists" on public.vocab_lists
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own vocab_words" on public.vocab_words
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own review_logs" on public.review_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own daily_challenges" on public.daily_challenges
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Authenticated users read shared dictionary cache" on public.global_dictionary_cache
  for select using (auth.role() = 'authenticated');

-- Trigger: auto-bootstrap profile, settings, and default "Inbox" list on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.vocab_lists (user_id, name, description, color, is_default)
  values (new.id, 'Inbox', 'Từ vựng lưu nhanh từ iOS Shortcut & Extension', '#059669', true)
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
