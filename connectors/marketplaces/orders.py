"""Private US marketplace order reads. Never log provider responses or credentials."""

import argparse
import json
import os
import re
import sys
import uuid
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import parse_qsl

import requests


UTC = timezone.utc
AMAZON = "https://sellingpartnerapi-na.amazon.com/orders/2026-01-01/orders"
US_MARKET = "ATVPDKIKX0DER"
WALMART = "https://marketplace.walmartapis.com/v3"
NODES = {"SellerFulfilled": "Merchant", "WFSFulfilled": "Platform", "3PLFulfilled": "Unknown"}
AUTH = {
    "amazon": ("x-amz-access-token", "AMZ_SP_ACCESS_TOKEN"),
    "walmart": ("WM_SEC.ACCESS_TOKEN", "WALMART_ACCESS_TOKEN"),
}


class Failure(Exception):
    """Only constant, safe messages may be displayed."""


def require(condition, message="Malformed or incomplete response; no rows returned."):
    if not condition:
        raise Failure(message)


def request(method, url, headers, **options):
    # Do not implicitly select a .netrc account, or forward headers on redirects.
    options.setdefault("auth", lambda req: req)
    response = requests.request(method, url, headers={"Accept": "application/json", **headers},
                                timeout=(5, 30), allow_redirects=False, **options)
    errors = {401: "Authorization expired or invalid.", 403: "Access denied; check seller authorization.",
              429: "Rate limited; wait before retrying the whole window."}
    require(response.status_code == 200, errors.get(response.status_code, "Provider request failed."))
    data = response.json(parse_float=Decimal)
    require(isinstance(data, dict) and not any(data.get(k) for k in ("error", "errors", "errorCode")))
    return data


def walmart_headers():
    return {"WM_QOS.CORRELATION_ID": str(uuid.uuid4()), "WM_SVC.NAME": "Walmart Marketplace",
            "WM_MARKET": "us"}


def setting(name):
    value = os.environ.get(name)
    require(value and value.strip(), "Missing authorization settings.")
    return value


def authorization(source, mode):
    header, variable = AUTH[source]
    if mode == "proxy":
        require(os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy"),
                "Run with the authorized host credential wrapper.")
        return {}  # Header supplied by the seller's credential proxy.
    if mode == "access":
        token = setting(variable)
    elif source == "amazon":
        token = request("POST", "https://api.amazon.com/auth/o2/token", {}, data={
            "grant_type": "refresh_token", "refresh_token": setting("AMZ_LWA_REFRESH_TOKEN"),
            "client_id": setting("AMZ_LWA_CLIENT_ID"), "client_secret": setting("AMZ_LWA_CLIENT_SECRET"),
        }).get("access_token")
    else:
        token = request("POST", WALMART + "/token", walmart_headers(),
                        auth=(setting("WALMART_CLIENT_ID"), setting("WALMART_CLIENT_SECRET")),
                        data={"grant_type": "client_credentials"}).get("access_token")
    require(isinstance(token, str) and token.strip() and token.isprintable(),
            "No usable access token returned.")
    return {header: token}


def usd(money, currency):
    if not money or money.get(currency) != "USD":
        return None
    amount = str(money.get("amount"))
    return Decimal(amount) if re.fullmatch(r"[0-9]{1,12}(?:\.[0-9]{1,12})?", amount) else None


def complete_sum(values):
    parts = list(values)
    if parts and None not in parts:
        return sum(parts)
    return None


def row(key, created, quantities, sales, fulfillment, status, skus):
    require(isinstance(key, str) and key.strip() and key.isprintable() and created.tzinfo)
    if sales is not None:
        require(0 <= sales <= 9999999999, "Recheck USD amounts and reporting window.")
        sales = sales.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    qty = complete_sum(int(q) if re.fullmatch(r"[1-9][0-9]{0,8}", str(q)) else None
                       for q in quantities)
    result = {"id": key, "date": created.astimezone(UTC).date().isoformat(), "qty": qty,
              "sales": float(sales) if sales is not None else None, "status": status,
              "fulfillment": fulfillment, "shipping": None}
    if len(skus) == 1:
        sku = next(iter(skus))
        if isinstance(sku, str) and sku.strip() and sku.isprintable():
            result["sku"] = sku
    return created.astimezone(UTC), result


def amazon_items(obj):
    parts = (obj.get("proceeds") or {}).get("breakdowns") or []
    matches = [part for part in parts if part.get("type") == "ITEM"]
    return usd(matches[0].get("subtotal"), "currencyCode") if len(matches) == 1 else None


def amazon_row(order):
    channel = order.get("salesChannel") or {}
    require(channel.get("marketplaceId", US_MARKET) == US_MARKET)
    items = order.get("orderItems") or []
    require(isinstance(items, list))
    fulfillment = order.get("fulfillment") or {}
    owner = {"AMAZON": "FBA", "MERCHANT": "Merchant"}.get(fulfillment.get("fulfilledBy"), "Unknown")
    status = {"UNSHIPPED": "Open", "SHIPPED": "Shipped", "CANCELLED": "Cancelled"}.get(
        fulfillment.get("fulfillmentStatus"), "Unknown")
    if (order.get("proceeds") or {}).get("breakdowns"):
        sales = amazon_items(order)
    else:
        sales = complete_sum(amazon_items(item) for item in items)
    return row(order["orderId"], datetime.fromisoformat(order["createdTime"].replace("Z", "+00:00")),
               (item.get("quantityOrdered") for item in items), sales, owner, status,
               {(item.get("product") or {}).get("sellerSku") for item in items})


def stamp(dt):
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def amazon(start, stop, auth):
    params = {"createdAfter": stamp(start), "createdBefore": stamp(stop), "marketplaceIds": US_MARKET,
              "includedData": "FULFILLMENT,PROCEEDS", "maxResultsPerPage": 100}
    seen = set()
    while True:
        headers = {**auth, "User-Agent": "EcomAIO/1.0 (Language=Python)",
                   "x-amz-date": datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")}
        data = request("GET", AMAZON, headers, params=params)
        require(isinstance(data["orders"], list))
        for order in data["orders"]:
            if (order.get("salesChannel") or {}).get("channelName") == "NON_AMAZON":
                continue  # Do not count off-Amazon fulfillment as a second store sale.
            yield amazon_row(order)
        if "pagination" not in data:
            return
        token = data["pagination"]["nextToken"]
        require(isinstance(token, str) and token.strip() and token not in seen and len(seen) < 1000)
        seen.add(token)
        params = {**params, "paginationToken": token}


def walmart_product(line):
    charges = (line.get("charges") or {}).get("charge") or []
    prices = [c for c in charges if c.get("chargeType") == "PRODUCT" and c.get("chargeName") == "ItemPrice"]
    return usd(prices[0].get("chargeAmount"), "currency") if len(prices) == 1 else None


def walmart_row(order, node):
    lines = (order.get("orderLines") or {}).get("orderLine") or []
    require(isinstance(lines, list) and type(order["orderDate"]) is int)
    actual = (order.get("shipNode") or {}).get("type", node)
    require(actual.lower() == node.lower())
    statuses = set()
    quantities = []
    for line in lines:
        quantity = line.get("orderLineQuantity") or {}
        quantities.append(quantity.get("amount") if quantity.get("unitOfMeasurement") in ("EA", "EACH") else None)
        entries = (line.get("orderLineStatuses") or {}).get("orderLineStatus") or [{}]
        for entry in entries:
            statuses.add({"Created": "Open", "Acknowledged": "Open", "Shipped": "Shipped",
                          "Delivered": "Shipped", "Cancelled": "Cancelled"}.get(entry.get("status"), "Unknown"))
    return row(order["purchaseOrderId"], datetime.fromtimestamp(order["orderDate"] / 1000, UTC),
               quantities, complete_sum(walmart_product(line) for line in lines), NODES[node],
               next(iter(statuses)) if len(statuses) == 1 else "Unknown",
               {(line.get("item") or {}).get("sku") for line in lines})


def walmart(start, stop, auth):
    for node in NODES:
        # The start filter can be exclusive; include the preceding second and trim locally.
        base = {"createdStartDate": stamp(start - timedelta(seconds=1)), "createdEndDate": stamp(stop),
                "limit": "200", "shipNodeType": node, "replacementInfo": "true"}
        params = base
        seen = set()
        expected, count = None, 0
        while True:
            page = request("GET", WALMART + "/orders", {**auth, **walmart_headers()}, params=params)["list"]
            meta = page["meta"]
            total = meta["totalCount"]
            require(type(total) is int and 0 <= total <= 10000 and expected in (None, total))
            expected = total
            orders = (page["elements"] or {}).get("order", [])
            require(isinstance(orders, list))
            count += len(orders)
            for order in orders:
                yield walmart_row(order, node)
            cursor = meta.get("nextCursor")
            if cursor in (None, ""):
                require(count == total)
                break
            require(orders and count < total and cursor.startswith("?") and cursor not in seen)
            seen.add(cursor)
            # Cursor is query data, never a URL. Preserve the original filters if omitted.
            pairs = parse_qsl(cursor[1:], strict_parsing=True, keep_blank_values=True, max_num_fields=64)
            extra = dict(pairs)
            require(pairs and len(extra) == len(pairs) and extra.get("shipNodeType", node) == node)
            params = {**extra, **base}


def collect(source, since, until, mode, now):
    require(since <= until <= now.date(), "Use an ordered UTC range ending no later than today.")
    start = datetime.combine(since, time.min, UTC)
    end = datetime.combine(until + timedelta(days=1), time.min, UTC)
    if source == "amazon":
        earliest = now.replace(year=now.year - 2, day=28 if (now.month, now.day) == (2, 29) else now.day)
        cutoff = now - timedelta(minutes=2)
        reader = amazon
    else:
        earliest = now - timedelta(days=180) + timedelta(seconds=1)
        cutoff = now
        reader = walmart
    require(start >= earliest, "Window begins before the provider's order history limit.")
    require(start < cutoff and (until == now.date() or end <= cutoff), "Window is too recent; retry later.")
    rows, ids = [], set()
    stop = min(end, cutoff)
    lower = start - timedelta(seconds=1) if source == "walmart" else start
    for created, result in reader(start, stop, authorization(source, mode)):
        require(lower <= created <= stop)
        # Both upper-bound midnight and the padded Walmart second can be outside the requested dates.
        if not start <= created < end:
            continue
        require(result["id"] not in ids)
        ids.add(result["id"])
        rows.append(result)
    return {"source": source, "rows": rows}


class Parser(argparse.ArgumentParser):
    def error(self, message):
        super().error("invalid arguments; use --help (never pass secrets on the command line)")


def main(argv=None):
    parser = Parser(description=__doc__, allow_abbrev=False)
    parser.add_argument("source", choices=AUTH)
    for flag in ("--since", "--until"):
        parser.add_argument(flag, type=date.fromisoformat, required=True, help="inclusive UTC date YYYY-MM-DD")
    auth = parser.add_mutually_exclusive_group()
    auth.add_argument("--proxy-auth", action="store_const", const="proxy", dest="mode")
    auth.add_argument("--renew-auth", action="store_const", const="renew", dest="mode")
    parser.set_defaults(mode="access")
    args = parser.parse_args(argv)
    try:
        result = collect(**vars(args), now=datetime.now(UTC))
        output = json.dumps(result, separators=(",", ":"), allow_nan=False)
    except Failure as error:
        print(error, file=sys.stderr)
        return 1
    except (requests.RequestException, OSError, ValueError, KeyError, TypeError, AttributeError,
            ArithmeticError, RecursionError, IndexError):
        print("Network or provider data error; no rows returned.", file=sys.stderr)
        return 1
    print(output)
    return 0


if __name__ == "__main__":
    sys.exit(main())
