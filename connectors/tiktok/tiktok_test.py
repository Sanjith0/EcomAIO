"""Offline only. All tokens, IDs, orders, and HTTP responses are fabricated."""

from contextlib import redirect_stderr, redirect_stdout
from datetime import datetime, timezone
from io import StringIO
import json
import os
import unittest
from unittest.mock import Mock, patch

import ads
import affiliates
import shop_orders
import tiktok_common as tt


DAY = "2026-12-15"
WHEN = int(datetime(2026, 12, 15, 12, tzinfo=timezone.utc).timestamp())
DATES = ["--since", DAY, "--until", DAY]
AD_DATES = DATES + ["--advertiser-id", "789"]
ENV = {"TIKTOK_SHOP_APP_KEY": "demo", "TIKTOK_SHOP_APP_SECRET": "fictional",
       "TIKTOK_SHOP_CIPHER": "example", "TIKTOK_SHOP_ACCESS_TOKEN": "shop-fixture",
       "TIKTOK_ADS_ACCESS_TOKEN": "ads-fixture"}


def response(data, status=200, code=0):
    result = Mock(status_code=status)
    result.json.return_value = {"code": code, "data": data, "message": "do-not-log"}
    return result


def shop_page(*orders, total=1, token=""):
    return response({"orders": list(orders), "total_count": total, "next_page_token": token})


def order(oid="123", **extra):
    return dict({"id": oid, "create_time": WHEN, "status": "AWAITING_SHIPMENT",
                 "fulfillment_type": "FULFILLMENT_BY_SELLER", "shipping_type": "TIKTOK",
                 "payment": {"currency": "USD", "sub_total": "12.50", "total_amount": "27.50",
                             "shipping_fee": "10.00", "taxes": "5.00"},
                 "recipient_address": {"name": "do-not-log"}, "buyer_message": "do-not-log",
                 "line_items": [{"id": "1", "seller_sku": "AB"}, {"id": "2", "seller_sku": "AB"}]},
                **extra)


def sku(sid, **extra):
    return dict({"sku_id": sid, "content_type": "VIDEO", "content_id": "99",
                 "creator_username": "demo.creator", "settlement_status": "SETTLED",
                 "actual_commission_base": {"currency": "USD", "amount": "12.35"},
                 "actual_paid_commission": {"currency": "USD", "amount": "2.25"},
                 "estimated_paid_commission": {"currency": "USD", "amount": "999"}},
                **extra)


def ad_page(page, cid="10", currency="USD", total=1):
    return response({"list": [{"dimensions": {"campaign_id": cid, "stat_time_day": DAY + " 00:00:00"},
                               "metrics": {"currency": currency, "spend": "11.20", "clicks": "34",
                                           "onsite_shopping": "2", "total_onsite_shopping_value": "50"}}],
                     "page_info": {"page": page, "page_size": 1, "total_page": total,
                                   "total_number": total}})


class TikTokTests(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, ENV, clear=True)
        env.start()
        self.addCleanup(env.stop)
        http = patch.object(tt.requests, "request")
        self.http = http.start()
        self.addCleanup(http.stop)

    def invoke(self, source="tiktok", dates=DATES, ok=True):
        module = {"ads": ads, "tiktok": shop_orders, "affiliates": affiliates}[source]
        stdout, stderr = StringIO(), StringIO()
        with redirect_stdout(stdout), redirect_stderr(stderr):
            result = tt.run(source, module.collect, dates)
        for forbidden in ["do-not-log", "ads-fixture", "shop-fixture", "fictional", "sign="]:
            self.assertNotIn(forbidden, stdout.getvalue() + stderr.getvalue())
        if ok:
            self.assertEqual(result, 0, stderr.getvalue())
            self.assertEqual(stderr.getvalue(), "")
            data = json.loads(stdout.getvalue())
            self.assertEqual(data["source"], source)
            return data["rows"]
        self.assertEqual(result, 1)
        self.assertEqual(stdout.getvalue(), "")
        self.assertTrue(stderr.getvalue())
        return stderr.getvalue()

    def test_synthetic_signature(self):
        params = {"page_token": "a+/=", "timestamp": 1, "app_key": "demo", "sign": "skip",
                  "shop_cipher": "example", "page_size": 100, "access_token": "skip"}
        self.assertEqual(tt.sign("fictional", tt.ORDERS, params, b'{"a":1}'),
                         "193de4838dfc8528e03206f43d903835ba11e406d15c5df534576281ff193139")

    def test_money_and_cancellation_pending(self):
        self.assertEqual(tt.money_usd(tt.amount("1.235")), 1.24)
        self.http.side_effect = [shop_page(order(status="AWAITING_COLLECTION",
                                                 is_buyer_request_cancel=True))]
        self.assertEqual(self.invoke()[0]["status"], "Unknown")

    def test_shop_pages_and_whitelist(self):
        other = order("456", fulfillment_type="FULFILLMENT_BY_TIKTOK", status="IN_TRANSIT",
                      line_items=[{"id": "1", "seller_sku": "AB"}, {"id": "2", "seller_sku": "BC"}])
        self.http.side_effect = [shop_page(order(), total=2, token="a+/="), shop_page(other, total=2)]
        first, second = self.invoke()
        self.assertEqual(first, {"date": DAY, "id": "123", "qty": 2, "sales": 12.5, "shipping": None,
                                 "status": "Open", "fulfillment": "Merchant", "sku": "AB"})
        self.assertEqual((second["fulfillment"], second["status"]), ("Platform", "Shipped"))
        self.assertNotIn("sku", second)
        one, two = self.http.call_args_list
        self.assertEqual(one.args, ("POST", tt.SHOP_HOST + tt.ORDERS))
        self.assertNotIn("page_token", one.kwargs["params"])
        self.assertEqual(two.kwargs["params"]["page_token"], "a+/=")
        self.assertEqual(one.kwargs["data"], two.kwargs["data"])
        self.assertEqual(two.kwargs["headers"]["x-tts-access-token"], "shop-fixture")
        self.assertFalse(two.kwargs["allow_redirects"])
        self.assertTrue(two.kwargs["timeout"])

    def test_missing_and_unready(self):
        for state in ("UNPAID", "ON_HOLD", "PARTIALLY_SHIPPING", "CANCELLED"):
            row = shop_orders.normalize(DAY, "1", order(status=state, fulfillment_type=None,
                                                       payment=None, line_items=[]))
            self.assertEqual(row["fulfillment"], "Unknown")
            self.assertNotEqual(row["status"], "Open")
            self.assertIsNone(row["qty"])
            self.assertIsNone(row["sales"])

    def test_empty_shop_report_and_dst(self):
        self.http.return_value = shop_page(total=0)
        self.assertEqual(self.invoke(dates=["--since", "2026-03-08", "--until", "2026-03-08",
                                            "--timezone", "America/Chicago"]), [])
        bounds = json.loads(self.http.call_args.kwargs["data"])
        self.assertEqual(bounds["create_time_lt"] - bounds["create_time_ge"], 23 * 3600)

    def test_broken_shop_pagination(self):
        for pages in [[shop_page(order(), total=2)],
                      [shop_page(order(), total=2, token="x"), shop_page(order(), total=2)],
                      [shop_page(order(), total=3, token="x"), shop_page(order("4"), total=3, token="x")]]:
            self.http.side_effect = pages
            self.assertIn("pagination", self.invoke(ok=False))

    def test_affiliate_sku_count_and_dedup(self):
        skus = [sku("1"), sku("2"), sku("3", settlement_status="TO_SETTLE"), sku("4", content_type="LIVE"),
                sku("5", creator_username=""), sku("6", fully_return="Yes"), sku("7", is_carousel=True)]
        self.http.return_value = shop_page(order(skus=skus), total=len(skus))
        self.assertEqual(self.invoke("affiliates"), [{"date": DAY, "creator": "demo.creator", "video": "99",
                                                     "sales": 24.7, "commission": 4.5, "orders": 1,
                                                     "clicks": None, "views": None}])
        self.assertEqual(self.http.call_args.args, ("POST", tt.SHOP_HOST + tt.AFFILIATES))

    def test_affiliate_unknown_commission_not_zero(self):
        self.http.return_value = shop_page(order(skus=[sku("1", actual_paid_commission=None)]))
        self.assertIsNone(self.invoke("affiliates")[0]["commission"])

    def test_ads_pages(self):
        self.http.side_effect = [ad_page(1, total=2), ad_page(2, cid="11", total=2)]
        rows = self.invoke("ads", AD_DATES)
        self.assertEqual(rows[0], {"date": DAY, "campaign": "10", "spend": 11.2, "orders": 2,
                                   "clicks": 34, "sales": None})
        self.assertEqual(rows[1]["campaign"], "11")
        last = self.http.call_args
        self.assertEqual(last.args, ("GET", tt.ADS_URL))
        self.assertEqual(last.kwargs["params"]["page"], 2)
        self.assertEqual(last.kwargs["headers"]["Access-Token"], "ads-fixture")
        self.assertEqual(json.loads(last.kwargs["params"]["advertiser_ids"]), ["789"])

    def test_bad_ads_pagination(self):
        for second in [ad_page(2, total=2), ad_page(1, cid="11", total=2), ad_page(2, cid="11", total=3)]:
            self.http.side_effect = [ad_page(1, total=2), second]
            self.assertIn("pagination", self.invoke("ads", AD_DATES, ok=False))

    def test_no_currency_guessing(self):
        self.http.return_value = ad_page(1, currency="EUR")
        self.assertIn("USD", self.invoke("ads", AD_DATES, ok=False))
        self.http.return_value = shop_page(order(payment={"sub_total": "15", "currency": "CAD"}))
        self.assertIn("USD", self.invoke(ok=False))

    def test_bad_args_or_config_no_http(self):
        for args in [DATES + ["--token", "do-not-log"], DATES + ["--via-proxy"],
                     ["--since", "2026-02-30", "--until", DAY], DATES + ["--timezone", "../"]]:
            self.invoke(dates=args, ok=False)
        del os.environ["TIKTOK_SHOP_APP_SECRET"]
        self.assertIn("APP_SECRET", self.invoke(ok=False))
        self.http.assert_not_called()

    def test_proxy_never_injects_token_itself(self):
        os.environ["HTTPS_PROXY"] = "http://proxy.invalid"
        self.http.return_value = ad_page(1)
        self.invoke("ads", AD_DATES + ["--via-proxy"])
        self.assertNotIn("Access-Token", self.http.call_args.kwargs["headers"])

    def test_http_and_api_errors_redacted(self):
        malformed = response({})
        malformed.json.side_effect = ValueError("do-not-log")
        for failure in [response(None, status=401), response(None, status=403), response(None, status=429),
                        response(None, code=123), response(None, status=302), malformed,
                        tt.requests.Timeout("do-not-log?sign=foo")]:
            self.http.side_effect = [failure]
            self.invoke(ok=False)


if __name__ == "__main__":
    unittest.main()
