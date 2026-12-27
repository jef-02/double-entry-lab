# DoubleEntry Lab (v1.0)

An open-source, **bilingual (EN/FR)**, **mobile-first**, and **offline-first** double-entry accounting simulator built with pure HTML, CSS, and JavaScript. No backend, no ads, no paywall, and no account required.

## Live Demo
`https://jef-02.github.io/double-entry-lab/`

## Key Features
- **Dual Accounting Frameworks**: Switch seamlessly between **IFRS / Universal** categories and **Francophone Classes 1–7** (without hard-coding conflicting national sub-account numbers in v1.0).
- **3 Core Modules (Randomized Exercises)**:
  1. **Basic Operations & Periodic Inventory**: Normal transactions (`OP-1` to `OP-7`) kept strictly separate from period-end periodic inventory adjustments (`SI` / `Purchases` / `SF`).
  2. **Doubtful Accounts & Allowances**: Reclassification (Francophone mode), initial allowance, adjustments, and **net imputation write-offs** (avoiding double recording of loss and reversal; uncovered shortfall recognized as loss, excess released to reversal).
  3. **Straight-Line Depreciation**: Monthly *prorata temporis* (`m/12`) starting from the **availability date**, with a final-period rounding plug ensuring accumulated depreciation never exceeds the depreciable base and NBV never drops below residual value.
- **Smart Error Diagnostics**: Order-independent matching with per-side duplicate aggregation, distinguishing `Unbalanced`, `Incomplete`, `Reversal`, `Wrong Account`, and `Calculation Error` cases.
- **Visual Feedback**: Reference journal entries, step-by-step math breakdown, full depreciation schedules, **T-Accounts**, and **Accounting Equation** checks ($\Delta \text{Assets} = \Delta \text{Liabilities} + \Delta \text{Equity}$).
- **Local Error Log & Offline PWA**: Mistakes are saved locally in `localStorage` for offline review and retry. Works offline after first load via Service Worker.
- **Multi-Currency**: Supports `USD`, `EUR`, `GBP`, `CAD`, `HTG`, `XOF`, `BRL`, `MXN`, `CHF`, and `JPY` (including zero-decimal formatting and tolerance rules).

## Scope Notes (v1.0)
- **Taxes (VAT / TCA)** are excluded in v1.0 because rates and rules vary by jurisdiction.
- **Perpetual inventory** is planned for v2.0.
- National sub-account numbers (PCG, SYSCOHADA, Haitian PCN) are intentionally omitted in v1.0 to avoid cross-country conflicts.

## Author
**Jefferson Fleuriné** — Accounting & Management Student | [@JeffersonF6zio](https://x.com/JeffersonF6zio) | [GitHub](https://github.com/jef-02)
