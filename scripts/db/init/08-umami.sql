-- Umami analytics (https://umami.is) keeps its data in this Postgres server,
-- in its own database "umami" owned by its own role "umami". This file only
-- creates that role and database. Umami creates and upgrades its own tables.
--
-- The role's password comes from UMAMI_DB_PASSWORD in .env. When it is not
-- set (local development, which does not run Umami) this file does nothing.
-- The password is applied once, when the role is first created. To rotate it:
--   ALTER ROLE umami PASSWORD '...';  and update .env to match.

\getenv umami_password UMAMI_DB_PASSWORD
\if :{?umami_password}
  SELECT format('CREATE ROLE umami LOGIN PASSWORD %L', :'umami_password')
  WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'umami') \gexec

  SELECT 'CREATE DATABASE umami OWNER umami'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'umami') \gexec
\else
  \echo 'UMAMI_DB_PASSWORD is not set: skipping the Umami role and database'
\endif
