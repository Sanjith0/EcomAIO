# TikTok read-only reports

Run one seller and one account at a time, inside their private worker (Python 3.9+, `requests`, installed IANA time zones). The scripts neither link accounts nor refresh tokens, schedule work or change orders. Keep credentials, signed requests, order IDs, creator handles and output out of chat, logs, shared storage and the public app.

```sh
python3 connectors/tiktok/shop_orders.py --since 2026-12-01 --until 2026-12-15
python3 connectors/tiktok/affiliates.py --since 2026-12-01 --until 2026-12-15
python3 connectors/tiktok/ads.py --since 2026-12-01 --until 2026-12-15 --advertiser-id "$ADVERTISER_ID"
```

Dates are inclusive. Shop uses order creation time, UTC unless you add `--timezone America/Chicago` or another IANA zone. Ads uses reporting days as returned by TikTok. Align Shop to the advertiser's time zone for comparisons. Requests split at 30 days per [daily report limits](https://business-api.tiktok.com/portal/docs/how-to-run-synchronous-or-asynchronous-reports-using-reporting-api/v2.0).

## Authorization

Have the seller's private secret manager inject only the required variables. Never pass secrets as arguments. For a fixed token header, `--via-proxy` (alias `--proxy-auth`) omits the token variable and relies on the authorized HTTPS credential wrapper for the exact host and header below. Use only the seller's approved vault handle. The proxy cannot perform Shop signing.

- Shop: obtain [seller authorization](https://partner.tiktokshop.com/docv2/page/tts-developer-guide). Set `TIKTOK_SHOP_APP_KEY`, `TIKTOK_SHOP_APP_SECRET` and `TIKTOK_SHOP_CIPHER` for that [authorized shop](https://partner.tiktokshop.com/docv2/page/get-authorized-shops), plus a fresh `TIKTOK_SHOP_ACCESS_TOKEN` or proxy header `x-tts-access-token` on `open-api.tiktokglobalshop.com`. The two search POSTs are reads; each [signs the exact body and query](https://partner.tiktokshop.com/docv2/page/sign-your-api-request). Keep the worker clock synchronized.
- Ads: grant [Reporting → Consolidated Report](https://business-api.tiktok.com/portal/docs/api-reference/v2.0) for the specified advertiser. Use `TIKTOK_ADS_ACCESS_TOKEN` or proxy header `Access-Token` on `business-api.tiktok.com`. This authorization is separate from Shop.

## Interpreting results

Consume stdout privately on exit 0 only: one JSON object with `source` and `rows`. Missing measures stay null. Currency mismatches, inconsistent pagination, duplicate keys, authorization errors and timeouts fail without a partial batch. Keep the last good snapshot; check access and scopes, then rerun a smaller closed period. Replace overlapping periods rather than appending them.

- `tiktok` — [Get Order List](https://partner.tiktokshop.com/docv2/page/get-order-list-202309), scope `seller.order.info`. One order per row; [USD merchandise subtotal after discounts](https://partner.tiktokshop.com/docv2/page/get-order-detail-202309), not net proceeds or a refund ledger. Sales are null for unpaid, held or cancelled orders. Count [unique unit lines](https://partner.tiktokshop.com/docv2/page/order-api-overview), retaining a seller SKU only when every line agrees. Only explicit fulfillment type sets Merchant or Platform; TikTok Shipping does not. Shipping cost stays null. Awaiting shipment maps to Open unless cancellation is requested; awaiting collection maps to Packed. Held, unpaid, partial and unmapped states are Unknown, not ready to pack.
- `affiliates` — [Search Seller Affiliate Orders](https://partner.tiktokshop.com/docv2/page/search-seller-affiliate-orders), [Read Seller Affiliate Collaborations](https://partner.tiktokshop.com/docv2/page/affiliate-integration). Settled direct-creator video SKUs only, excluding full returns and carousels. Sales are actual commission base after refunds; commission is direct creator payment only, not Shop Ads or bonuses. Counts are unique orders per creator/video/day, not unique across videos. Recent days can be empty until settlement; re-read prior periods. No click or view data. For broader coverage, [Affiliate Center → Analytics → Performance → export the relevant list](https://seller-us.tiktok.com/university/essay?knowledge_id=6115786490283790&lang=en).
- `ads` — [synchronous Ad Report](https://business-api.tiktok.com/portal/docs/report-types/v2.0), [campaign ID and day](https://business-api.tiktok.com/portal/docs/supported-dimensions-for-ad-reports/v2.0), [including deleted campaigns](https://business-api.tiktok.com/portal/docs/supported-filters-for-ad-reports/v2.0). Reports [spend, destination clicks and Shop order submissions](https://business-api.tiktok.com/portal/docs/supported-metrics-for-ad-reports/v2.0). Sales stay null because gross attributed revenue is not a merchandise subtotal. No separate GMV Max or advertiser-only reporting. For extra metrics use [Ads Manager → Analytics → Custom reports → Export](https://ads.tiktok.com/resources/help/article/create-manage-reports).

Never add attribution to Shop totals: the same order can earn multiple credits. Offline tests use invented fixtures, not seller access: `python3 -B -m unittest discover -s connectors/tiktok -p '*_test.py'`.
