import test from 'node:test'
import assert from 'node:assert/strict'
import { calculate, toCsv } from './index.js'
import { renderCalculator } from './widget.js'

const rung = { face:4000, coupon:4, price:99.5, frequency:2, maturity:'2027-06-30' }
const start = { settlement:'2027-01-01', deadline:'2027-12-31', target:9000, bonds:[
  rung, {...rung,coupon:5,price:101,maturity:'2027-12-31'}, {...rung,coupon:3,price:98.5,maturity:'2028-06-30'}
]}
const one = (bond, changes={}) => calculate({...start, ...changes, bonds:[{...rung,...bond}]})

test('cost is separate from redemption, coupon and deadline cash', () => {
  const p = calculate(start)
  assert.deepEqual([p.paidCents,p.principalCents,p.incomeCents,p.cashCents,p.differenceCents,p.netCents],
    [1196000,800000,40000,840000,-60000,50000])
  assert.deepEqual(p.rows.map(r=>r.cumulativeCents),[424000,840000,1246000])
  assert.equal(calculate({...start, deadline:'2027-12-30'}).cashCents,424000)
  assert.equal(calculate({...start, deadline:start.settlement}).cashCents,0)
  assert.match(renderCalculator(),/\$8,400\.00/)
  assert.ok(toCsv(p).includes('2027-12-31,2 + 3,160.00,4000.00,8400.00,Yes'))
})
test('coupon dates roll back from maturity, skipping settlement itself', () => {
  const p=one({maturity:'2028-08-31'}, {settlement:'2026-08-31'})
  assert.deepEqual(p.rows.map(r=>r.date),['2027-02-28','2027-08-31','2028-02-29','2028-08-31'])
  assert.deepEqual(one({maturity:'2028-08-30'}).rows.map(r=>r.date),['2027-02-28','2027-08-30','2028-02-29','2028-08-30'])
})
test('annual, fractional, zero and premium',()=>{
  assert.equal(one({frequency:1,coupon:3.125}).incomeCents,12500)
  assert.equal(one({face:1,coupon:1}).incomeCents,1)
  const p=one({maturity:'2030-01-01',coupon:0,price:104})
  assert.equal(p.rows.length,1)
  assert.equal(p.cashCents,0)
  assert.equal(p.netCents,-16000)
})
test('simultaneous maturities and order independence',()=>{
  const p=calculate({...start,bonds:[rung,rung]})
  assert.equal(p.rows.length,1)
  assert.equal(p.rows[0].principalCents,800000)
  assert.equal(calculate({...start,bonds:start.bonds.slice().reverse()}).cashCents,840000)
})
test('invalid inputs never produce a schedule',()=>{
  for(const bond of [{coupon:-1},{coupon:3.1234},{price:0},{face:Infinity},{price:'100'},{frequency:4},
    {face:0.01,price:0.1},{maturity:'2027-02-29'},{maturity:'2027-01-01'},{maturity:'2077-01-02'}])
    assert.throws(()=>one(bond),RangeError)
  for(const bad of [{target:NaN},{deadline:'2026-01-01'},{settlement:'01/01/2027'},{bonds:[]},{bonds:Array(11).fill(rung)}])
    assert.throws(()=>calculate({...start,...bad}),RangeError)
})
test('bounds remain safe and cent totals reconcile for 2,048 schedules',()=>{
  const huge=calculate({...start,bonds:Array(10).fill({...rung,face:10000000,price:300,coupon:30,maturity:'2077-01-01'})})
  assert.equal(huge.rows.length,100)
  assert.equal(huge.totalCents,160000000000)
  for(let i=1;i<=2048;i++){
    const p=one({face:i+0.75,coupon:(i%151)/10,maturity:(2027+i%25)+'-12-31',frequency:1+i%2})
    const r=p.rungs[0]
    assert.equal(p.totalCents,r.faceCents+r.paymentCents*(1+i%25)*r.frequency)
    assert.equal(p.totalCents,p.rows.at(-1).cumulativeCents)
    assert.equal(p.cashCents,p.rows.filter(x=>x.byDeadline).at(-1)?.cumulativeCents??0)
  }
})
import { scenarioChanges } from './index.js'
test('compare raw model results with a pinned scenario without changing either', () => {
  const current = calculate(start)
  const original = JSON.stringify(current)
  assert.equal(scenarioChanges(current).length, 3)
  for (const r of scenarioChanges(current)) {
    assert.equal(r.change, null)
    assert.ok(r.value === null || Number.isFinite(r.value))
  }
  for (const r of scenarioChanges(current, current)) assert.equal(r.change, r.value === null ? null : 0)
  assert.equal(JSON.stringify(current), original)
})
