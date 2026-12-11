-- ============================================================================
-- Esquema de Base de Datos en Supabase (100% Gratis)
-- Ejecuta este script en: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Sesiones activas del examen (PRIVADA: contiene la clave de respuestas).
--    Row Level Security (RLS) está activado SIN políticas públicas, por lo que
--    ningún estudiante ni la clave pública "anon" puede leer estas filas.
create table if not exists public.exam_sessions (
  token text primary key,
  sesion text not null,
  nombre text not null,
  apellido text not null,
  email text default '',
  paralelo text default '',
  questions_json jsonb not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used boolean not null default false
);

alter table public.exam_sessions enable row level security;

-- 2. Resultados finales calificados (Historial / Libro de notas del docente).
--    También protegido con RLS; solo el docente desde el Dashboard de Supabase
--    o la Edge Function (service_role) puede leer o escribir.
create table if not exists public.exam_results (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  sesion text not null,
  nombre text not null,
  apellido text not null,
  nombre_completo text not null,
  paralelo text default '',
  email_estudiante text default '',
  nota integer not null,
  correctas integer not null,
  total integer not null,
  estado text not null,
  tiempo_empleado text not null,
  cambios_pestana integer not null default 0,
  por_tiempo_agotado boolean not null default false,
  detalle_texto text not null,
  email_enviado boolean not null default false
);

alter table public.exam_results enable row level security;

-- Índices útiles para filtrar por fecha o estudiante desde el panel de Supabase
create index if not exists idx_exam_results_created_at on public.exam_results (created_at desc);
create index if not exists idx_exam_sessions_expires_at on public.exam_sessions (expires_at);
