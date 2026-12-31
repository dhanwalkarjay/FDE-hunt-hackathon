create extension if not exists vector;

create table kb_chunks (
  id bigint generated always as identity primary key,
  content text not null,
  embedding vector(768) not null
);

create table messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null,
  role text not null,
  content text not null,
  created_at timestamptz default now()
);

create table token_usage (
  id bigint generated always as identity primary key,
  conversation_id uuid not null,
  stage text not null,
  input_tokens int not null,
  output_tokens int not null,
  cost_usd numeric not null,
  created_at timestamptz default now()
);

-- Only the backend (service role key) can read or write
alter table kb_chunks enable row level security;
alter table messages enable row level security;
alter table token_usage enable row level security;

create function match_chunks(query_embedding vector(768), match_count int default 4)
returns table (content text, similarity float)
language sql stable as $$
  select content, 1 - (embedding <=> query_embedding) as similarity
  from kb_chunks
  order by embedding <=> query_embedding
  limit match_count;
$$;

-- Feedback, sentiment and per-reply token columns
alter table messages
  add column question_type text,
  add column feedback text,
  add column sentiment text,
  add column sentiment_source text,
  add column tokens_in int,
  add column tokens_out int,
  add column cost_usd numeric;

alter table messages add column stages jsonb;
