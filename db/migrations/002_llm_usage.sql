-- M5e-1: how many times each user asked the language model, per day.
-- Every call costs money, so the server counts them and stops at a limit.

create table llm_usage (
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  day     date not null default current_date,
  calls   integer not null default 0,
  primary key (user_id, day)
);
