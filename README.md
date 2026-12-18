# Ops morning dashboard (ID8NXT take-home)

One command to run (Node 18+, no dependencies to install):

```bash
npm start
# open http://localhost:3000
```

Tests: `npm test`

## What it does
An operations lead gets the answer first, not a data dump:
1. **Needs attention first** — the service whose error rate rose most in the last 7 days vs the prior 7 (in this dataset: `search`, whose error rate and p95 both jump in the final stretch).
2. **Highest cost per 1k requests** — where spend is least efficient.
3. **Total spend / requests / errors** for the period.
Below that: a per-service table (error %, last-7-day error %, change, avg p95, cost/1k, total cost) and a **filter by service**.

API: `GET /api/summary[?service=search]`, `GET /api/services`, `GET /api/quality`.

## Rough edges found in the data, and what I did
- **Exact duplicate** (`payments-api`, 2026-10-12, identical row twice): dropped one copy so traffic/cost are not double-counted.
- **Conflicting duplicate + case variant** (2026-10-19: a second row labelled `Payments-API` with web-gateway-sized traffic, while `web-gateway` has no row that day): normalised the name for matching, then **quarantined** the conflicting row instead of guessing it was really web-gateway. The missing web-gateway day is reported in the UI's data-quality list. Relabelling on a hunch would silently corrupt both services' numbers.
- **Missing p95** (`media-resize` 2026-10-05, `auth-api` 2026-10-15): excluded from latency averages (shown as missing, never averaged as 0).
- **Negative cost** (`search` 2026-10-09, -$130.28): excluded from cost totals and flagged; a refund/credit would need a separate field, not a negative usage cost.
- **Missing day** (`web-gateway` 2026-10-19): surfaced explicitly rather than interpolated.

Every issue is returned by `/api/quality` and listed on the page, so a reviewer can audit each decision.

## Stack choice
Zero-dependency Node HTTP server + one static page. For a 1-hour take-home this keeps "runs with one command" true on any machine with Node 18+, with the data-cleaning logic in `src/data.js` covered by `node --test`. In production I would port this to Next.js/TypeScript (my usual stack) with the same cleaning module behind an API route.

## What I would change with more time
Add a date-range filter and a small error-rate trend chart per service, and alert thresholds (e.g. error rate > 1% or p95 doubling week-over-week) so "needs attention" is rule-based and explainable, not only ranked.
