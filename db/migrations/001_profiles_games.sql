-- M3b: accounts and saved games.
-- Users themselves live in neon_auth."user" (managed by Neon Auth);
-- our tables only point at them.

create table profiles (
  user_id    uuid primary key references neon_auth."user" (id) on delete cascade,
  -- "coach" is not used yet; it is here so the data model is ready for it.
  role       text not null default 'player' check (role in ('player', 'coach')),
  created_at timestamptz not null default now()
);

create table games (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references neon_auth."user" (id) on delete cascade,
  -- The app's own id for the game, e.g. "lichess-AbCd1234" or "pgn-1x2y3z".
  game_key     text not null,
  source       text not null check (source in ('pgn', 'chesscom', 'lichess')),
  external_id  text not null,
  url          text,
  white_name   text not null,
  white_rating integer,
  black_name   text not null,
  black_rating integer,
  result       text not null check (result in ('1-0', '0-1', '1/2-1/2', '*')),
  played_at    timestamptz,
  time_control text,
  speed        text,
  user_color   text check (user_color in ('white', 'black')),
  pgn          text not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- One user cannot save the same game twice.
  unique (user_id, game_key)
);

-- "My most recent games" is the query we run most.
create index games_user_recent on games (user_id, updated_at desc);
