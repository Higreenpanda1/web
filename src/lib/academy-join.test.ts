import assert from 'node:assert/strict'
import { test } from 'node:test'

import { academyJoin as book, countryOfNumber } from './academy-join.ts'

const academyJoin = (data: Parameters<typeof book>[0], locale: Parameters<typeof book>[1]) =>
  book(data, locale, Date.parse('2027-01-01T00:00:00Z'))

const form = (fields: Record<string, string>) => ({ get: (name: string) => fields[name] ?? null })

test('a join request becomes one enquiry with the seat and plan in its message', () => {
  const join = academyJoin(
    form({ n: ' Ali ', p: '+966 50 123 4567', s: 'exp', t: 'premium' }),
    'en',
  )
  assert.deepEqual(join && { name: join.name, whatsapp: join.whatsapp, country: join.country }, {
    name: 'Ali',
    whatsapp: '+966501234567',
    country: 'السعودية',
  })
  assert.match(join!.message, /أصدّر من الصين/)
  assert.match(join!.message, /بريميوم · 1,555 يوان/)
  assert.match(join!.message, /الإنجليزية/)
})

test('unknown seat or plan values fall back to the defaults the form starts on', () => {
  const join = academyJoin(form({ n: 'Ali', p: '+971501234567', s: 'x', t: 'y' }), 'ar')
  assert.match(join!.message, /أستورد من الصين/)
  assert.match(join!.message, /ماستر · 699 يوان/)
})

test('a request from the Chinese page says so', () => {
  const join = academyJoin(form({ n: '王伟', p: '+8613800138000' }), 'zh')
  assert.equal(join!.country, 'الصين')
  assert.match(join!.message, /الصينية/)
})

test('a missing name or a number without its country code is refused', () => {
  assert.equal(academyJoin(form({ n: '', p: '+966501234567' }), 'ar'), null)
  assert.equal(academyJoin(form({ n: 'Ali', p: '0501234567' }), 'ar'), null)
  assert.equal(academyJoin(form({ n: 'Ali', p: '' }), 'ar'), null)
})

test('the country is read from the longest matching calling code', () => {
  assert.equal(countryOfNumber('+967771234567', 'en'), 'Yemen')
  assert.equal(countryOfNumber('+18765551234', 'en'), 'Jamaica')
  assert.equal(countryOfNumber('+8613800138000', 'ar'), 'الصين')
})

test('residence determines the prefix independently of citizenship and WhatsApp', () => {
  const fields = { n: 'Ali', p: '+8613800138000', residence: 'SA', nationality: 'YE' }
  const premium = academyJoin(form({ ...fields, t: 'premium' }), 'ar')
  assert.equal(premium?.prefix, 'HGP-SA-P')
  assert.equal(premium?.nationality, 'اليمن')
  assert.equal(premium?.amount, 1555)
  const master = academyJoin(form({ ...fields, nationality: '', t: 'master' }), 'zh')
  assert.equal(master?.prefix, 'HGP-SA-M')
  assert.equal(master?.amount, 699)
  assert.equal(academyJoin(form({ ...fields, residence: 'bad' }), 'en'), null)
})

test('China-time launch boundaries apply to both booking amounts', () => {
  for (const [time, master, premium] of [
    ['2026-12-23T15:59:59Z', 1500, 2900],
    ['2026-12-23T16:00:00Z', 699, 1555],
    ['2027-01-23T15:59:59Z', 699, 1555],
    ['2027-01-23T16:00:00Z', 1500, 2900],
  ] as const) {
    for (const lang of ['ar', 'en', 'zh'] as const) for (const t of ['master', 'premium']) {
      const order = book(form({ n: 'Ali', p: '+966501234567', t }), lang, Date.parse(time))
      assert.equal(order?.amount, t === 'master' ? master : premium)
    }
  }
})
