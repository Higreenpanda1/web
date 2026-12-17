#!/usr/bin/env bash
set -euo pipefail
cd /home/deploy/higreenpanda
compose=(docker compose -f docker-compose.prod.yml)
"${compose[@]}" build app
"${compose[@]}" exec -T db sh -c 'psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
BEGIN;

    CREATE SEQUENCE IF NOT EXISTS public.academy_booking_number START WITH 25;
    CREATE TABLE IF NOT EXISTS public.course_orders (
      id serial PRIMARY KEY,
      reference varchar NOT NULL UNIQUE,
      name varchar NOT NULL,
      whatsapp varchar NOT NULL,
      country varchar NOT NULL,
      nationality varchar,
      activity varchar NOT NULL,
      plan varchar NOT NULL,
      amount numeric NOT NULL,
      paid boolean DEFAULT false,
      activated boolean DEFAULT false,
      deal_id varchar,
      sync_status varchar DEFAULT 'بانتظار الدفع',
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    );
  
COMMIT;
SQL
"${compose[@]}" up -d --no-deps --wait app
"${compose[@]}" exec -T app node -e '
fetch("http://127.0.0.1:3000/academy").then(async response => {
  const html = await response.text()
  if (!response.ok || !html.includes("name=\"residence\"") || !html.includes("order-plan")) process.exit(1)
  console.log("Course form verified")
})'
