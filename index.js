// Monetary results are integer cents. Each coupon is rounded separately.
function units(value, decimals, limit, label, positive = false) {
  if (!Number.isFinite(value) || value < 0 || value > limit || (positive && value === 0) ||
      !/^\d+(?:\.\d+)?$/.test(String(value)) || (String(value).split('.')[1] || '').length > decimals)
    throw new RangeError(label + (positive ? ' must be positive' : ' must be zero or more') +
      ', up to ' + limit + ' with at most ' + decimals + ' decimal places.')
  return Math.round(value * 10 ** decimals)
}

const lastDay = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate()
function validDate(value, label) {
  if (typeof value !== 'string' || !/^(19|20|21)\d\d-\d\d-\d\d$/.test(value))
    throw new RangeError(label + ' must be a date from 1900 to 2199.')
  const [y, m, d] = value.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1 || d > lastDay(y, m)) throw new RangeError('Check ' + label + '.')
  return value
}

// Derive each date from the original maturity so February cannot shift later dates.
function priorDate(maturity, months) {
  const [year, month, day] = maturity.split('-').map(Number)
  const first = new Date(Date.UTC(year, month - 1 - months, 1))
  const last = lastDay(first.getUTCFullYear(), first.getUTCMonth() + 1)
  const next = day === lastDay(year, month) ? last : Math.min(day, last)
  return first.toISOString().slice(0, 8) + String(next).padStart(2, '0')
}

const rounded = (numerator, divisor) => Math.floor((numerator + divisor / 2) / divisor)

export function calculate({ settlement, deadline, target, bonds } = {}) {
  validDate(settlement, 'Settlement')
  validDate(deadline, 'Deadline')
  if (deadline < settlement) throw new RangeError('Choose a deadline on or after settlement.')
  const targetCents = units(target, 2, 1000000000, 'Cash target')
  if (!Array.isArray(bonds) || bonds.length < 1 || bonds.length > 10)
    throw new RangeError('Enter one to ten bonds.')
  const calendar = new Map()
  const rungs = Array.from(bonds, (bond, i) => {
    const label = 'Bond ' + (i + 1) + ' '
    const maturity = validDate(bond?.maturity, label + 'maturity')
    if (maturity <= settlement || priorDate(maturity, 600) > settlement)
      throw new RangeError(label + 'must mature after settlement and within 50 years.')
    const faceCents = units(bond.face, 2, 10000000, label + 'face value', true)
    const rate = units(bond.coupon, 3, 30, label + 'annual coupon')
    const price = units(bond.price, 3, 300, label + 'all-in price', true)
    const frequency = bond.frequency
    if (frequency !== 1 && frequency !== 2) throw new RangeError(label + 'pays once or twice a year. Choose a frequency.')
    const costCents = rounded(faceCents * price, 100000)
    if (!costCents) throw new RangeError(label + 'purchase cost must be at least a cent.')
    const paymentCents = rounded(faceCents * rate, frequency * 100000)
    let couponsCents = 0
    for (let step = 0; ; step += 12 / frequency) {
      const date = priorDate(maturity, step)
      if (date <= settlement || (step && !paymentCents)) break
      const event = calendar.get(date) || { date, interestCents: 0, principalCents: 0, bonds: [] }
      event.bonds.push(i + 1)
      event.interestCents += paymentCents
      if (!step) event.principalCents += faceCents
      couponsCents += paymentCents
      calendar.set(date, event)
    }
    return { number: i + 1, maturity, faceCents, coupon: bond.coupon, price: bond.price,
      frequency, costCents, paymentCents, couponsCents }
  })
  let totalCents = 0, incomeCents = 0, principalCents = 0
  const rows = Array.from(calendar.keys()).sort().map(date => {
    const item = calendar.get(date)
    totalCents += item.interestCents + item.principalCents
    if (date <= deadline) {
      incomeCents += item.interestCents
      principalCents += item.principalCents
    }
    return { ...item, cumulativeCents: totalCents, byDeadline: date <= deadline }
  })
  const paidCents = rungs.reduce((sum, r) => sum + r.costCents, 0)
  const cashCents = incomeCents + principalCents
  return { settlement, deadline, targetCents, rungs, rows, paidCents, incomeCents, principalCents,
    cashCents, differenceCents: cashCents - targetCents, totalCents, netCents: totalCents - paidCents }
}

export function toCsv(plan) {
  const dollars = n => (n / 100).toFixed(2)
  return [
    ['Settlement','Deadline','Target USD','Cost USD','Cash by deadline USD','Surplus or shortfall USD','Lifetime cash USD','Cash less cost USD'],
    [plan.settlement, plan.deadline, ...[plan.targetCents, plan.paidCents, plan.cashCents, plan.differenceCents, plan.totalCents, plan.netCents].map(dollars)],
    [], ['Bond','Maturity','Face USD','Coupon percent','Payments per year','All-in per 100','Cost USD','Coupon payment USD','All interest USD'],
    ...plan.rungs.map(r => [r.number, r.maturity, dollars(r.faceCents), r.coupon, r.frequency, r.price, dollars(r.costCents), dollars(r.paymentCents), dollars(r.couponsCents)]),
    [], ['Date','Bonds','Interest USD','Principal USD','Cumulative cash USD','By deadline'],
    ...plan.rows.map(r => [r.date, r.bonds.join(' + '), dollars(r.interestCents), dollars(r.principalCents), dollars(r.cumulativeCents), r.byDeadline ? 'Yes' : 'No'])
  ].map(row => row.join(',')).join('\r\n') + '\r\n'
}
// Turn the exact model output into comparable metrics without parsing display text.
export function scenarioChanges(current, pinned) {
  function values(r) {
    return [
      ['Purchase cost', r.paidCents / 100, '$'],
      ['Cash by deadline', r.cashCents / 100, '$'],
      ['Surplus or gap', r.differenceCents / 100, '$']
    ]
  }
  const saved = pinned ? values(pinned) : []
  return values(current).map(([label, value, unit], i) => {
    const before = saved[i]?.[1] ?? null
    const change = before === null || value === null ? null : value - before
    return { label, unit, before, value, change }
  })
}
