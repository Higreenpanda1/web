import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'
export async function up({ db }: MigrateUpArgs) {
  await db.execute(sql`ALTER TABLE course_orders ADD COLUMN IF NOT EXISTS paid_amount numeric`)
}
export async function down({ db }: MigrateDownArgs) {
  await db.execute(sql`ALTER TABLE course_orders DROP COLUMN IF EXISTS paid_amount`)
}
