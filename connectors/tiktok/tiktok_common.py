"""Read-only TikTok reporting helpers. Never print raw API responses or exceptions."""

import argparse
from datetime import date, datetime, time, timedelta
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import hmac
import json
import os
import re
import sys
from time import time as now
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import requests


SHOP_HOST = "https://open-api.tiktokglobalshop.com"
ORDERS = "/order/202309/orders/search"
AFFILIATES = "/affiliate_seller/202410/orders/search"
ADS_URL = "https://business-api.tiktok.com/open_api/v2.0/report/integrated/get/"
PAGING = "Inconsistent TikTok pagination; retry with a shorter, closed date range."
FORMAT = "Unexpected TikTok response; check the API version and reporting fields."
AUTH = "Check seller authorization, access token, app permissions and account selection."


class ReportError(Exception):
    """Only fixed messages and non-sensitive constants belong in this exception."""


def require(condition, reason=FORMAT):
    if not condition:
        raise ReportError(reason)


def env(name):
    value = os.environ.get(name, "")
    require(value and value.isascii() and value.isprintable() and not value.isspace(),
            f"Configure {name} in this seller's secret manager.")
    return value


def headers(args, ads=False):
    result = {"Content-Type": "application/json"}
    if args.via_proxy:
        require(os.getenv("HTTPS_PROXY") or os.getenv("https_proxy"),
                "Run under the authorized host-specific HTTPS credential proxy.")
    elif ads:
        result["Access-Token"] = env("TIKTOK_ADS_ACCESS_TOKEN")
    else:
        result["x-tts-access-token"] = env("TIKTOK_SHOP_ACCESS_TOKEN")
    return result


def request(method, url, **kwargs):
    try:
        response = requests.request(method, url, timeout=(8, 45), allow_redirects=False, **kwargs)
    except requests.RequestException:
        raise ReportError("TikTok connection failed. Check network and timeout, then retry.") from None
    if response.status_code in (401, 403):
        raise ReportError(AUTH)
    if response.status_code == 429:
        raise ReportError("TikTok rate limit reached. Retry later.")
    require(response.status_code == 200, "TikTok HTTP error. Check API access and retry later.")
    try:
        body = response.json()
    except ValueError:
        raise ReportError(FORMAT) from None
    require(isinstance(body, dict) and type(body.get("code")) is int)
    if body["code"] != 0:
        raise ReportError(f"TikTok API code {body['code']}. {AUTH} Check dates, signature and clock.")
    require(isinstance(body.get("data"), dict))
    return body["data"]


def identifier(value):
    require(isinstance(value, str) and re.fullmatch(r"[0-9]+", value))
    return value


def amount(value):
    require(isinstance(value, (str, int, float)) and re.fullmatch(r"[0-9]{1,13}(?:\.[0-9]{1,10})?", str(value)),
            "Invalid monetary amount; verify the USD report.")
    return Decimal(str(value))


def money_usd(value):
    """Round only the final row total, never each fractional line item."""
    require(0 <= value <= 9999999999, "Recheck USD amounts and reporting window.")
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def usd(currency):
    require(currency == "USD", "Only confirmed USD amounts are supported. Select a USD account.")


def sign(secret, path, params, body):
    query = "".join(key + str(params[key]) for key in sorted(params)
                    if key not in ("sign", "access_token"))
    key = secret.encode()
    message = key + (path + query).encode() + body + key
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def windows(args):
    start = args.since
    while start <= args.until:
        end = start + timedelta(days=min(29, (args.until - start).days))
        yield start, end
        start = end + timedelta(days=1)


def shop_records(args, path):
    """Validate counts before releasing any output; affiliate totals count SKU orders."""
    require(path in (ORDERS, AFFILIATES))
    secret = env("TIKTOK_SHOP_APP_SECRET")
    base = {"app_key": env("TIKTOK_SHOP_APP_KEY"), "shop_cipher": env("TIKTOK_SHOP_CIPHER"),
            "page_size": 100}
    auth = headers(args)
    seen = set()
    for start, end in windows(args):
        lower = int(datetime.combine(start, time.min, args.timezone).timestamp())
        upper = int(datetime.combine(end + timedelta(days=1), time.min, args.timezone).timestamp())
        body = json.dumps({"create_time_ge": lower, "create_time_lt": upper},
                          separators=(",", ":")).encode()
        tokens = set()
        token = ""
        count = 0
        total = None
        while True:
            params = dict(base, timestamp=int(now()))
            if token:
                params["page_token"] = token
            params["sign"] = sign(secret, path, params, body)
            data = request("POST", SHOP_HOST + path, params=params, data=body, headers=auth)
            reported = data.get("total_count")
            require(type(reported) is int and reported >= 0, PAGING)
            if total is None:
                total = reported
            require(reported == total, PAGING)
            orders = data.get("orders", [] if total == 0 else None)
            require(isinstance(orders, list), PAGING)
            for order in orders:
                require(isinstance(order, dict))
                oid = identifier(order.get("id"))
                timestamp = order.get("create_time")
                require(type(timestamp) is int and lower <= timestamp < upper)
                day = datetime.fromtimestamp(timestamp, args.timezone).date().isoformat()
                if path == ORDERS:
                    require(oid not in seen, PAGING)
                    seen.add(oid)
                    count += 1
                    yield day, oid, order
                else:
                    skus = order.get("skus")
                    require(isinstance(skus, list) and skus)
                    for sku in skus:
                        require(isinstance(sku, dict))
                        key = (oid, identifier(sku.get("sku_id")))
                        require(key not in seen, PAGING)
                        seen.add(key)
                        count += 1
                        yield day, oid, sku
            token = data.get("next_page_token", "")
            if token in (None, ""):
                require(count == total, PAGING)
                break
            require(isinstance(token, str) and token not in tokens and orders and count < total, PAGING)
            tokens.add(token)


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise ReportError("Invalid options. Use --help for usage; do not supply credentials as arguments.")


def parse_day(value):
    require(re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value), "Use YYYY-MM-DD dates.")
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ReportError("Invalid calendar date.") from None


def run(source, collect, argv=None):
    parser = Parser(description=f"Export one seller's {source} report (inclusive dates).",
                    allow_abbrev=False)
    parser.add_argument("--since", required=True, type=parse_day)
    parser.add_argument("--until", required=True, type=parse_day)
    parser.add_argument("--via-proxy", "--proxy-auth", action="store_true",
                        help="Use authorized HTTPS proxy header injection instead of token env.")
    if source == "ads":
        parser.add_argument("--advertiser-id", required=True)
    else:
        parser.add_argument("--timezone", default="UTC", help="IANA timezone for Shop dates.")
    try:
        args = parser.parse_args(argv)
        require(args.since <= args.until < date.max, "Check date bounds; since must not exceed until.")
        if source == "ads":
            require(re.fullmatch(r"[0-9]+", args.advertiser_id), "Use a numeric advertiser ID.")
        else:
            try:
                args.timezone = ZoneInfo(args.timezone)
            except (ZoneInfoNotFoundError, ValueError):
                raise ReportError("Use an installed IANA time zone such as America/Chicago.") from None
        result = {"source": source, "rows": list(collect(args))}
        print(json.dumps(result, allow_nan=False, separators=(",", ":")))
        return 0
    except ReportError as exc:
        print(str(exc), file=sys.stderr)
    except Exception:
        # Third-party exceptions may include signed URLs, tokens, or customer data.
        print("TikTok export failed. Check configuration and response format.", file=sys.stderr)
    return 1
