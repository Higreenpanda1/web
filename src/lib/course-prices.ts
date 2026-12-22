export const start = '2026-12-29T00:00:00+08:00'
export const end = '2027-02-02T00:00:00+08:00'

export function coursePrices(now = Date.now()) {
  const upcoming = now < Date.parse(start)
  const active = !upcoming && now < Date.parse(end)
  return { upcoming, active, master: active ? 699 : 1500, premium: active ? 1555 : 2900 }
}
