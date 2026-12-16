# Private US order readers

Run inside one seller’s authorized private worker with Python 3.9+ and `requests`. Never put credentials, provider responses or order rows into a shared project, public site, chat, command line or logs. These scripts do not link an account, schedule runs or modify orders.

```sh
python3 connectors/marketplaces/orders.py amazon --since 2026-12-01 --until 2026-12-15
python3 connectors/marketplaces/orders.py walmart --since 2026-12-01 --until 2026-12-15
```

Dates are inclusive UTC creation dates. Today is a snapshot; [Amazon searchOrders](https://developer-docs.amazon/sp-api/reference/searchorders) lags by at least two minutes. Use complete days within [Amazon’s two-year US history](https://developer-docs.amazon/sp-api/reference/searchorders.md) or [Walmart’s 180-day, 10,000-order query limit](https://developer.walmart.com/us-marketplace/docs/get-all-orders). There is no seller selector: use a separate, isolated authorization for each account.

## Choose one authorization path

Default: have the seller’s private secret manager inject a fresh access token as `AMZ_SP_ACCESS_TOKEN` or `WALMART_ACCESS_TOKEN`. Alternatively append `--proxy-auth` and run under the seller’s authorized host-specific credential wrapper; use the exact handle returned by their vault, not a guessed handle. These modes do not renew credentials.

| Provider | Proxy host and injected header | Optional `--renew-auth` in seller’s own private runtime |
|---|---|---|
| Amazon [US store](https://developer-docs.amazon/sp-api/docs/marketplace-ids) | `sellingpartnerapi-na.amazon.com` → `x-amz-access-token` | `AMZ_LWA_CLIENT_ID`, `AMZ_LWA_CLIENT_SECRET`, `AMZ_LWA_REFRESH_TOKEN` |
| Walmart US | `marketplace.walmartapis.com` → `WM_SEC.ACCESS_TOKEN` | `WALMART_CLIENT_ID`, `WALMART_CLIENT_SECRET` (direct seller only) |

`--renew-auth` makes one authentication POST per run, then only order GETs. It cannot be combined with the proxy mode. No tokens are saved or refreshed mid-run.

- Amazon: [self-authorize a private app](https://developer-docs.amazon/sp-api/docs/self-authorization) with an [eligible Orders role](https://developer-docs.amazon/sp-api/docs/orders-api) such as Inventory and Order Tracking. [LWA access tokens](https://developer-docs.amazon/sp-api/docs/connecting-to-the-selling-partner-api) typically last one hour. [Rotate app secrets](https://developer-docs.amazon/sp-api/docs/rotating-your-apps-lwa-credentials) every 180 days; [public apps require reauthorization](https://developer-docs.amazon/sp-api/docs/renew-authorizations) every 365 days or when adding a role.
- Walmart: authorize Orders reads. The [Token API](https://developer.walmart.com/us-marketplace/reference/tokenapi) issues 15-minute access tokens. The renewal flag uses the seller’s own client-credentials grant; solution providers must implement [seller consent and OAuth renewal](https://developer.walmart.com/us-marketplace/docs/oauth-20-authorization) externally and supply a current access token.

## Result and failure handling

Consume stdout privately only on exit 0: one JSON object with `source` and `rows`. Each order has `id`, `date`, `qty`, `sales`, `status`, `fulfillment`, `shipping: null`, plus `sku` only for a single known SKU. Missing measures stay null. Sales are gross USD merchandise, not net proceeds, paid shipping or tax. Cancelled orders remain identifiable; exclude them from booked sales. Unknown or mixed states are not ready to pack.

- [Amazon Orders 2026-01-01](https://developer-docs.amazon/sp-api/reference/searchorders.md): request only FULFILLMENT and PROCEEDS, follow pagination tokens, omit explicit non-Amazon channels, and use the [ITEM subtotal](https://developer-docs.amazon/sp-api/docs/orders-api-migration-guide) at order level or complete line subtotals. Only explicit Amazon or merchant fulfillment maps to FBA or Merchant.
- [Walmart All Orders](https://developer.walmart.com/us-marketplace/reference/getallorders): one row per purchase order. Page SellerFulfilled, WFSFulfilled and 3PLFulfilled separately (Merchant, Platform and Unknown). Sum only [PRODUCT ItemPrice charges](https://developer.walmart.com/us-marketplace/reference/getallorders.md). Buyer details are discarded.

Incomplete pages, conflicting IDs, failed authorization, throttling and transport failures stop the run without a partial batch. Keep the last good snapshot. Check approval for 401/403; wait after 429 or use smaller date windows for volume limits. Offline tests: `python3 -B -m unittest discover -s connectors/marketplaces -p '*_test.py'`.
