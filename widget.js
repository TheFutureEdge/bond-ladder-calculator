import { calculate, toCsv } from './index.js'

const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
const money = cents => usd.format(cents / 100)
const metric = (name,value) => '<div><dt>' + name + '</dt><dd>' + value + '</dd></div>'
function field(name, label, value, step = '0.01', suffix = '') {
  const kind = step === 'date' ? 'type="date"' : 'type="number" inputmode="decimal" min="0" step="' + step + '"'
  return '<label>' + label + '<input ' + kind + ' name="' + name + '" aria-label="' + label + suffix +
    '" autocomplete="off" required value="' + value + '"></label>'
}

const sampleBonds = [
  { face:4000, price:99.5, coupon:4, frequency:2, maturity:'2027-06-30' },
  { face:4000, price:101, coupon:5, frequency:2, maturity:'2027-12-31' },
  { face:4000, price:98.5, coupon:3, frequency:2, maturity:'2028-06-30' }
]
const examples = [
  ['Three bonds',{settlement:'2027-01-01',deadline:'2027-12-31',target:9000,bonds:sampleBonds}],
  ['Earlier bill',{settlement:'2027-01-01',deadline:'2027-12-30',target:9000,bonds:sampleBonds}],
  ['Zero coupon',{settlement:'2027-01-01',deadline:'2028-06-30',target:5000,bonds:[
    {face:2500,price:95,coupon:0,frequency:1,maturity:'2027-10-15'},
    {face:4000,price:90,coupon:0,frequency:1,maturity:'2028-04-15'}]}],
]
function rung(r,n) {
  const label = ' for bond ' + n
  return '<fieldset data-bond><legend>Bond ' + n + '</legend><div class="wealth-pair">' +
    field('face'+n,'Face value ($)',r.face,'0.01',label) + field('price'+n,'Cost per $100',r.price,'0.001',label) +
    field('coupon'+n,'Coupon (%)',r.coupon,'0.001',label) + '<label>Paid<select name="frequency' + n +
    '" aria-label="Payments' + label + '"><option value="2">Twice a year</option><option value="1"' +
    (r.frequency === 1 ? ' selected' : '') + '>Once a year</option></select></label></div>' +
    field('maturity'+n,'Maturity',r.maturity,'date',label) + '</fieldset>'
}
function controls(d) {
  return field('settlement','Settlement date',d.settlement,'date') + field('deadline','Cash needed by',d.deadline,'date') +
    field('target','Cash target ($)',d.target) +
    '<p>Use the annual coupon and the full cost per $100 of face value, including accrued interest and fees.</p>' +
    '<div class="bond-rungs">' + d.bonds.map((r,i) => rung(r,i+1)).join('') + '</div>' +
    '<div class="wealth-actions"><button type="button" data-add>Add bond</button><button type="button" data-remove>Remove last</button></div>'
}
const summary = p => money(p.cashCents) + ' by ' + p.deadline
function schedule(p) {
  const delta = p.differenceCents
  const narrative = delta === 0 ? 'The scheduled cash exactly meets your target.' :
    money(Math.abs(delta)) + (delta < 0 ? ' short of your target.' : ' above your target.')
  const progress = p.rows.filter(r => r.byDeadline).length
  const next = p.rows[progress]
  const scale = Math.max(p.cashCents,p.targetCents,1)
  const bar = v => (100 * v / scale).toFixed(5) + '%'
  return '<div class="wealth-lead"><h3>Cash by ' + p.deadline + '</h3><strong>' + money(p.cashCents) +
    '</strong><p>' + narrative + '</p><dl>' + metric('All-in cost',money(p.paidCents)) +
    metric('Interest by date',money(p.incomeCents)) + metric('Face value back',money(p.principalCents)) + '</dl></div>' +
    '<div class="wealth-chart"><h3>What covers your ' + money(p.targetCents) + ' target?</h3>' +
    '<div class="bond-track" aria-hidden="true"><i style="width:' + bar(p.principalCents) + '"></i><i style="width:' +
    bar(p.incomeCents) + '"></i><b style="left:' + bar(p.targetCents) + '"></b></div>' +
    '<div class="wealth-legend"><span>Principal</span><span>Interest</span><span>Target</span></div><p>' +
    (next ? 'The next payment after your deadline is ' + money(next.interestCents + next.principalCents) + ' on ' + next.date + '.' :
    'All bonds mature by your deadline.') + '</p></div>' +
    '<div class="wealth-scroll" role="region" tabindex="0" aria-label="Scheduled payments"><table><caption>Payment calendar</caption>' +
    '<thead><tr><th scope="col">Date</th><th scope="col">Bonds</th><th scope="col">Interest</th><th scope="col">Principal</th><th scope="col">Cash so far</th></tr></thead><tbody>' +
    p.rows.map(r => '<tr><th scope="row">' + r.date + (r.byDeadline ? '' : '<small>After deadline</small>') +
      '</th><td>' + r.bonds.join(', ') + '</td><td>' + money(r.interestCents) + '</td><td>' + money(r.principalCents) +
      '</td><td>' + money(r.cumulativeCents) + '</td></tr>').join('') +
    '</tbody></table></div><div class="wealth-chart"><h3>Through the last maturity</h3><p>Payments total <b>' +
    money(p.totalCents) + '</b>. After subtracting the initial cost, the difference is <b>' + money(p.netCents) +
    '</b> before taxes. Cash is held without reinvestment.</p></div>'
}

export function renderCalculator() {
  const plan = calculate(examples[0][1])
  return '<div class="bond-tool"><div class="wealth-controls"><h3>Build a bond ladder</h3>' +
    '<p>Use US dollars and regular fixed coupons. Examples replace your inputs.</p>' +
    '<div class="wealth-scenarios">' + examples.map(([title],i) => '<button type="button" data-scenario="' + i + '">' + title + '</button>').join('') +
    '</div><button class="quick" type="button" data-jump>' + summary(plan) + ' ↓</button>' +
    '<div class="wealth-fields">' + controls(examples[0][1]) + '</div>' +
    '<div class="wealth-actions"><button type="button" data-export>Download CSV</button><button type="button" data-reset>Reset</button></div>' +
    '<p>Private to this tab. Keep downloaded files safe.</p></div>' +
    '<div class="wealth-output" tabindex="-1" role="region" aria-label="Build a bond ladder results">' +
    '<div class="wealth-status" role="status" aria-atomic="true"></div>' +
    '<div data-results>' + schedule(plan) + '</div></div></div>'
}

export function mountCalculator(root) {
  const find = selector => root.querySelector(selector)
  const result = find('[data-results]')
  const status = find('[role=status]')
  const download = find('[data-export]')
  const quick = find('[data-jump]')
  const input = name => find('[name="' + name + '"]')
  const number = name => input(name).valueAsNumber
  const count = () => root.querySelectorAll('[data-bond]').length
  function update() {
    let plan
    try {
      find('[data-add]').disabled = count() >= 10
      find('[data-remove]').disabled = count() <= 1
      const bonds = Array.from({length:count()},(_,i) => {
        const n = i+1
        return {face:number('face'+n),coupon:number('coupon'+n),price:number('price'+n),
          frequency:Number(input('frequency'+n).value),maturity:input('maturity'+n).value}
      })
      plan = calculate({settlement:input('settlement').value, deadline:input('deadline').value,
        target:number('target'), bonds})
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      download.disabled = true
      quick.textContent = 'Review inputs ↓'
      const message = document.createElement('p')
      message.className = 'wealth-error'
      message.textContent = status.textContent = error.message
      result.replaceChildren(message)
      return
    }
    download.disabled = false
    // Only numbers and validated ISO dates are rendered here.
    result.innerHTML = schedule(plan)
    status.textContent = summary(plan)
    quick.textContent = summary(plan) + ' ↓'
    return plan
  }
  function click(event) {
    const b = event.target.closest('button')
    if (!b || !root.contains(b) || b.disabled) return
    if (b === quick) {
      const output = find('.wealth-output')
      output.focus({ preventScroll: true })
      output.scrollIntoView({block:'start'})
      return
    }
    if (b === download) {
      const plan = update()
      if (!plan) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([toCsv(plan)], {type:'text/csv;charset=utf-8'}))
      link.download = 'bond-ladder-calculator.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      return
    }
    if (b.hasAttribute('data-add')) {
      find('.bond-rungs').insertAdjacentHTML('beforeend',rung({face:'',price:100,coupon:'',frequency:2,maturity:''},count()+1))
      input('face'+count()).focus()
      update()
      return
    }
    if (b.hasAttribute('data-remove')) {
      find('.bond-rungs').lastElementChild.remove()
      if (count() === 1) find('[data-add]').focus()
      update()
      return
    }
    if (b.hasAttribute('data-reset') || b.hasAttribute('data-scenario')) {
      find('.wealth-fields').innerHTML = controls(examples[Number(b.dataset.scenario ?? 0)][1])
      update()
    }
  }
  root.addEventListener('input', update)
  root.addEventListener('click', click)
  update()
  return () => {
    root.removeEventListener('input', update)
    root.removeEventListener('click', click)
  }
}
