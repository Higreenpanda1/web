import { coursePrices } from './course-prices.ts'
import { DIAL_COUNTRIES, dialCountry } from './dial-codes.ts'
import { whatsappNumber } from './phone.ts'

export const ACADEMY_SEATS = {
  imp: { ar: 'أستورد من الصين', en: 'I import from China' },
  exp: { ar: 'أصدّر من الصين', en: 'I export from China' },
  both: { ar: 'الاثنان', en: 'Both' },
} as const



export type AcademyJoin = {
  name: string
  whatsapp: string
  country: string
  nationality?: string
  activity: string
  plan: string
  amount: number
  prefix: string
  planLabel: string
  message: string
}

type Field = { get(name: string): unknown }

function text(data: Field, name: string): string {
  const value = data.get(name)
  return typeof value === 'string' ? value.trim() : ''
}

/** Legacy forms supplied only the phone number. */
export function countryOfNumber(e164: string, locale: 'ar' | 'en'): string | null {
  const digits = e164.replace(/^\+/, '')
  let best: (typeof DIAL_COUNTRIES)[number] | null = null
  for (const country of DIAL_COUNTRIES) {
    if (digits.startsWith(country.dial) && country.dial.length > (best?.dial.length ?? 0)) {
      best = country
    }
  }
  return best ? best[locale] : null
}

/** The enquiry for one join request, or null when the name or number is unusable. */
export function academyJoin(data: Field, locale: 'ar' | 'en' | 'zh', now = Date.now()): AcademyJoin | null {
  const name = text(data, 'n')
  const phoneCountry = dialCountry(text(data, 'pCode'))
  if (data.get('pCode') != null && !phoneCountry) return null
  const whatsapp = whatsappNumber(phoneCountry?.code, text(data, 'p'))
  if (phoneCountry && !whatsapp?.startsWith('+' + phoneCountry.dial)) return null
  if (name.length < 2 || name.length > 120 || !whatsapp) return null

  const residence = dialCountry(text(data, 'residence'))
  const nationality = dialCountry(text(data, 'nationality'))
  if (data.get('residence') != null && !residence) return null
  if (text(data, 'nationality') && !nationality) return null

  const seatKey = text(data, 's')
  const seat = seatKey === 'exp' || seatKey === 'both' ? ACADEMY_SEATS[seatKey] : ACADEMY_SEATS.imp
  const premium = text(data, 't') === 'premium'
  const prices = coursePrices(now)
  const amount = premium ? prices.premium : prices.master
  const label = amount.toLocaleString('en-US')
  const plan = {
    ar: `${premium ? 'بريميوم' : 'ماستر'} · ${label} يوان`,
    en: `${premium ? 'Premium' : 'Master'} · ${label} RMB`,
  }
  const planLabel = locale === 'zh' ? plan.en.replace('RMB', '元') : plan[locale]

  // Written in Arabic whichever page it came from: the team reads Arabic.
  const message = [
    'طلب انضمام لكورس «التجارة الدولية من الألف إلى الياء»',
    ...(nationality ? [`الجنسية: ${nationality.ar}`] : []),
    'الدفع: بانتظار التأكيد',
    `طبيعة النشاط: ${seat.ar}`,
    `الاشتراك: ${plan.ar}`,
    `من الصفحة: ${{ ar: 'العربية', en: 'الإنجليزية', zh: 'الصينية' }[locale]}`,
  ].join('\n')

  return {
    name,
    whatsapp,
    nationality: nationality?.ar,
    activity: seat.ar,
    plan: premium ? 'Premium' : 'Master',
    amount,
    prefix: `HGP-${residence?.code ?? 'XX'}-${premium ? 'P' : 'M'}`,
    planLabel,
    country: residence?.ar ?? countryOfNumber(whatsapp, 'ar') ?? 'غير معروف',
    message,
  }
}
