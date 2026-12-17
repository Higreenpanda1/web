import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs) {
  await db.execute(sql`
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
  `)
}

export async function down({ db }: MigrateDownArgs) {
  await db.execute(sql`
    DROP TABLE public.course_orders;
    DROP SEQUENCE public.academy_booking_number;
  `)
}
