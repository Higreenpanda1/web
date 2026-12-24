import { randomBytes } from 'node:crypto'

import { headers } from 'next/headers'

import { academyJoin } from '@/lib/academy-join'
import { sendApplicationNotification } from '@/lib/email'
import { checkFormGuard } from '@/lib/form-guard'
import { getPayloadClient } from '@/lib/payload'
import { consume, networkPrefix } from '@/lib/rate-limit'


export const dynamic = 'force-dynamic'

const RATE_LIMIT = 5
const RATE_WINDOW_MS = 10 * 60 * 1000

type Result = { ok: true; reference: string; plan?: string } | { ok: false; error: 'invalid' | 'retry' }

function reply(result: Result, status = 200) {
  return Response.json(result, { status, headers: { 'Cache-Control': 'no-store' } })
}

function reference(): string {
  const now = new Date()
  const stamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}`
  return `HGP-${stamp}-${randomBytes(3).toString('hex').toUpperCase()}`
}

export async function POST(request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const submittedAt = Date.now()
  const { locale: raw } = await params
  // The Chinese page is the Arabic route with ?lang=zh, as on /offices.
  const locale =
    raw === 'en' || raw === 'zh'
      ? raw
      : new URL(request.url).searchParams.get('lang') === 'zh'
        ? 'zh'
        : 'ar'
  const headerList = await headers()

  let data: FormData
  try {
    data = await request.formData()
  } catch {
    return reply({ ok: false, error: 'retry' }, 400)
  }

  const guard = checkFormGuard('academy', data)
  // A bot is told it worked and nothing is stored.
  if (guard.drop) return reply({ ok: true, reference: reference() })
  if (guard.errorKey) return reply({ ok: false, error: 'retry' })

  const prefix = networkPrefix(headerList.get('x-real-ip') ?? headerList.get('x-forwarded-for'))
  if (!consume(`enquiry:${prefix}`, RATE_LIMIT, RATE_WINDOW_MS).allowed) {
    return reply({ ok: false, error: 'retry' }, 429)
  }

  const join = academyJoin(data, locale, submittedAt)
  if (!join) return reply({ ok: false, error: 'invalid' })

  try {
    const payload = await getPayloadClient()
    const result = await payload.db.pool.query(
      "SELECT nextval('public.academy_booking_number') AS number",
    )
    const ref = `${join.prefix}-${String(result.rows[0].number).padStart(4, '0')}`
    await payload.create({
      collection: 'course-orders',
      data: {
        reference: ref,
        name: join.name,
        whatsapp: join.whatsapp,
        country: join.country,
        nationality: join.nationality,
        activity: join.activity,
        plan: join.plan,
        amount: join.amount,
        paid: false,
        activated: false,
      },
    })
    await sendApplicationNotification({
      reference: ref,
      typeLabel: 'كورس التجارة الدولية',
      name: join.name,
      whatsapp: join.whatsapp,
      country: join.country,
      email: null,
      serviceTitle: null,
      headline: join.planLabel,
      locale,
      sourcePath: new URL(request.url).pathname,
      rows: [{ label: 'تفاصيل الحجز', value: join.message }],
    }).catch(() => console.error('[academy] notification failed', ref))
    return reply({ ok: true, reference: ref, plan: join.planLabel })
  } catch (error) {
    console.error('[academy] could not store join request', error)
    return reply({ ok: false, error: 'retry' }, 500)
  }
}
