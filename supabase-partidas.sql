-- Historial del truco. Se corre UNA vez en Supabase (SQL Editor) del mismo proyecto del Planificador.
-- Es una tabla aparte de "items" a propósito: el Planificador borra de "items" todo lo que no reconoce.
create table if not exists public.partidas (
  id        text primary key,                                   -- único por partida (evita duplicados)
  tipo      text not null check (tipo in ('online', 'anotador')),
  creado    timestamptz not null default now(),
  objetivo  int,                                                -- 15 o 30
  thiago    int not null default 0,                             -- puntos de Thiago
  valentina int not null default 0,                             -- puntos de Valentina
  ganador   text check (ganador in ('Thiago', 'Valentina')),    -- null = sin terminar
  oculto    boolean not null default false                      -- "quitada" del conteo, pero guardada
);

-- Series (partido, revancha, bueno)
alter table public.partidas add column if not exists serie text, add column if not exists juego int;

alter table public.partidas enable row level security;

create policy "partidas_leer"    on public.partidas for select using (true);
create policy "partidas_agregar" on public.partidas for insert with check (true);
create policy "partidas_editar"  on public.partidas for update using (true) with check (true);
-- Borrar: solo se pueden borrar de verdad las partidas que ya están "quitadas" (botón "Limpiar quitadas").
-- Las demás no se pueden borrar desde la web.
create policy "partidas_borrar_quitadas" on public.partidas for delete using (oculto = true);

-- Historial de manos del anotador de truco y historial/ranking de chinchón (ya aplicado en Supabase)
alter table public.partidas add column if not exists manos jsonb;
create table if not exists public.chinchon_partidas (
  id text primary key, creado timestamptz not null default now(),
  jugadores jsonb not null, puntos jsonb, ganador text, manos jsonb, oculto boolean not null default false
);
alter table public.chinchon_partidas enable row level security;
create policy "chinchon_leer" on public.chinchon_partidas for select using (true);
create policy "chinchon_agregar" on public.chinchon_partidas for insert with check (true);
create policy "chinchon_editar" on public.chinchon_partidas for update using (true) with check (true);
create policy "chinchon_borrar_quitadas" on public.chinchon_partidas for delete using (oculto = true);
