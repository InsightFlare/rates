# InsightFlare Rates

Static historical exchange-rate datasets for InsightFlare. No runtime Worker, database, API key, or per-currency pair lookup required.

## API v1

The USD base is always 1. All rates are units of the quoted currency per USD. Cross-rate A to B = rates[B] / rates[A]. Codes are uppercase upstream codes (including non-ISO codes); not all codes are available for every date.

| Path | Payload |
| --- | --- |
| /v1/latest.json | Latest available daily record |
| /v1/daily/YYYY-MM-DD.json | Exact observed date, USD-base rates |
| /v1/monthly/YYYY-MM.json | Monthly map: days[date][currency] |
| /v1/yearly/YYYY.json | Annual map: days[date][currency] |
| /v1/currencies.json | Observed codes and latest codes |
| /v1/manifest.json | Dataset revision, coverage, missing dates |

Daily records contain schema, date, base, source and rates. Monthly and annual records contain schema, period, base, source and days. Missing dates and codes are not fabricated; consumers may explicitly use the last observed day according to their reporting policy. The manifest revision is a SHA-256 of the ordered daily records. History may be revised; record the revision when reproducibility is required. Dates use UTC. This dataset is for analytics, not financial settlement or live market pricing.

## Revenue-optimized subset
The /v1/revenue/monthly/YYYY-MM.json, /v1/revenue/yearly/YYYY.json, /v1/revenue/latest.json and /v1/revenue/currencies.json endpoints use the same USD base and schema as the full dataset. They retain only the pinned InsightFlare revenue currency allowlist (derived from release candidate 63480054). This is a consumer-specific subset, not a promise that every supported currency has an upstream observation. Full endpoints remain unchanged. Missing dates are not filled; consumers may apply an explicit bounded previous-observation fallback.

/v1/revenue/history/CODE.json holds all observed days of one currency from the same allowlist: rates[date] is the number of units per USD. Converting A to B needs only the files of A and B. Every allowlisted code has a file; rates is empty when the code was never observed.

## Build and maintenance

Requires Node.js 22+; no dependencies.

    npm test
    npm run sync
    npm run build
    npm run check

The default backfill begins 2024-03-06 (coverage is verified per date, not assumed). Use npm run sync -- --from YYYY-MM-DD --to YYYY-MM-DD for a bounded range. Existing files are skipped unless --refresh is passed. The updater uses the upstream CDN and its documented Cloudflare fallback, validates the returned date and USD base, and never silently fills gaps. Validated data is committed by the scheduled GitHub Actions workflow; gaps are reported and retried. Two verified historical gaps (2025-12-10 and 2026-12-03) are warnings only when both mirrors return HTTP 404. Other errors and upstream latest data more than two UTC days old fail the update.

The official static API is hosted at [rates.insightflare.net](https://rates.insightflare.net/). Production is connected to Cloudflare Workers Builds on main with npm test && npm run check and npx wrangler deploy; preview builds are disabled. GitHub Actions commits validated datasets to main for deployment. For an independent mirror, deploy public/ as static assets with your own Worker name and hostname (adjust wrangler.jsonc first). GitHub repository mirrors can also serve the same public/v1 files.

## Source and licensing

Derived from [fawazahmed0/exchange-api](https://github.com/fawazahmed0/exchange-api), which publishes its repository under CC0-1.0 and offers date-addressable CDN endpoints. Upstream rates may incorporate third-party sources; downstream users should review their applicable terms. No claim is made that all underlying third-party data is independently licensed by InsightFlare. The scripts and original documentation in this repository are dedicated to the public domain under CC0-1.0.
