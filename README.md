# Bond ladder calculator

[Use the calculator on iPulse AI](https://ipulseai.com/tools/bond-ladder-calculator)

Check whether scheduled coupons and principal cover a bill by a specific date. Compare the cash received with the cost of buying one to ten fixed-rate bonds.

[Download the offline calculator](https://github.com/TheFutureEdge/bond-ladder-calculator/releases/download/v1.1.0/demo.html) or open `demo.html` locally. The examples work without a server, an account or a network connection. The CSV includes your inputs and results. Treat it as private.

## Compare two scenarios

Select **Pin these results** and edit your assumptions. Move the deadline across a coupon or maturity to see how much cash arrives in time.
The comparison stays in memory until you clear it or leave the calculator.
The download still describes the current plan. The module also exports
`scenarioChanges(current, pinned)` for comparing two calculation results.
It returns the value, the previous figure and the signed change. A missing
checkpoint has no numeric change. Dollar amounts use dollars even when
the underlying model represents a value in cents.

## Install and use

```sh
npm install https://github.com/TheFutureEdge/bond-ladder-calculator/releases/download/v1.1.0/thefutureedge-bond-ladder-calculator-1.1.0.tgz
```

```js
import { calculate, toCsv } from '@thefutureedge/bond-ladder-calculator'

const plan = calculate({
  settlement: '2027-01-01', deadline: '2027-12-31', target: 9000,
  bonds: [
    { face: 4000, price: 99.5, coupon: 4, frequency: 2, maturity: '2027-06-30' },
    { face: 4000, price: 101, coupon: 5, frequency: 2, maturity: '2027-12-31' },
    { face: 4000, price: 98.5, coupon: 3, frequency: 2, maturity: '2028-06-30' }
  ]
})
console.log(plan.cashCents, plan.differenceCents) // 840000, -60000
const csv = toCsv(plan)
```

## How the numbers work

Enter dollar amounts with at most two decimals. Price is the full cost per $100 of face value including accrued interest and fees. Enter the annual coupon in percent. Price and coupon allow three decimals. Face value must be positive and at most $10 million per bond, price above zero through 300, coupon 0 through 30, and the cash target 0 through $1 billion. Invalid inputs raise RangeError.

The example costs $11,960 upfront. By the deadline two bonds repay $8,000 and interest totals $400. The final payment of $4,060 comes too late for the bill. Cash received includes the return of principal. The net difference of $500 across the full schedule is a dollar amount, not an annualized yield.

Each coupon equals face value times the annual coupon rate divided by the annual frequency (1 or 2). Round each coupon and each purchase cost half up to one cent. Cash flows are sorted and aggregated by day. Maturity dates must be after settlement and within 50 years. Use YYYY-MM-DD between 1900 and 2199. Count back in UTC from maturity, keeping month ends and clamping other days in short months. Payments on settlement are excluded. The deadline includes payments on that date.

Assume regular coupons, no initial stub period, full and timely repayment, and cash held without interest. No holidays, calls, defaults, reinvestment, taxes, inflation or early sales are modeled. Verify actual payment terms with the issuer. [FINRA explains accrued interest](https://accruedinterest.nga.finra.org/).

## Embed the widget

Import `renderCalculator` and `mountCalculator` from `@thefutureedge/bond-ladder-calculator/widget` and load `@thefutureedge/bond-ladder-calculator/widget.css`. Put the fixed HTML returned by `renderCalculator()` in a dedicated element. Call `const dispose = mountCalculator(element)` once and call `dispose()` on removal. Avoid analytics, replay scripts and logging on pages handling personal values.

## Development

Use Node.js 24 and npm. No dependencies. Run `npm run build` to regenerate the self-contained demo, `npm test` to check the model and demo consistency, and `npm pack` to create the archive. TypeScript declarations are included. The engine and UI are separate. These examples are educational and use fictional numbers.

MIT. See [security and maintenance](SECURITY.md). Contributions should include a reproducible example, a regression test and any changes to assumptions or rounding.
