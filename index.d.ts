export interface Bond {
  maturity: string
  face: number
  price: number
  coupon: number
  frequency: 1 | 2
}
export interface Input { settlement: string; deadline: string; target: number; bonds: Bond[] }
export interface Rung extends Omit<Bond,'face'> {
  number: number; faceCents: number; costCents: number; paymentCents: number; couponsCents: number
}
export interface CashEvent {
  date: string; bonds: number[]; interestCents: number; principalCents: number
  cumulativeCents: number; byDeadline: boolean
}
export interface Plan {
  settlement: string; deadline: string; targetCents: number; rungs: Rung[]; rows: CashEvent[]
  paidCents: number; incomeCents: number; principalCents: number; cashCents: number
  differenceCents: number; totalCents: number; netCents: number
}
export function calculate(input: Input): Plan
export function toCsv(plan: Plan): string
export function scenarioChanges(current: Plan, pinned?: Plan): Array<{
  label: string; unit: string; before: number | null; value: number | null; change: number | null
}>
