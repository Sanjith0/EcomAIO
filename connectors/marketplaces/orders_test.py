"""Offline contract tests; do not read real environment settings or call a provider."""

import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
from datetime import datetime, timezone
from unittest.mock import Mock, patch

if __package__:
    from . import orders
else:
    import orders


class Clock(datetime):
    @classmethod
    def now(cls, tz=None):
        return cls(2026, 12, 16, 10, 30, tzinfo=timezone.utc)


def reply(data, status=200):
    return Mock(status_code=status, **{"json.return_value": data})


def amz(key="A1", **extra):
    return {"orderId": key, "createdTime": "2026-12-15T04:30:00Z",
            "buyer": {"buyerName": "private"}, "fulfillment": {"fulfilledBy": "AMAZON",
                                                               "fulfillmentStatus": "SHIPPED"},
            "orderItems": [{"quantityOrdered": 2, "product": {"sellerSku": "X"},
                            "proceeds": {"breakdowns": [
                                {"type": "ITEM", "subtotal": {"currencyCode": "USD", "amount": "5.25"}},
                                {"type": "SHIPPING", "subtotal": {"currencyCode": "USD", "amount": "2"}}]}}],
            "proceeds": {"grandTotal": {"currencyCode": "USD", "amount": "7.25"}}, **extra}


def line(status="Created", sku="Z"):
    return {"item": {"sku": sku}, "orderLineQuantity": {"amount": "1", "unitOfMeasurement": "EACH"},
            "charges": {"charge": [{"chargeType": "PRODUCT", "chargeName": "ItemPrice",
                                     "chargeAmount": {"currency": "USD", "amount": 4.35}},
                                    {"chargeType": "SHIPPING", "chargeName": "Shipping",
                                     "chargeAmount": {"currency": "USD", "amount": 9}}]},
            "orderLineStatuses": {"orderLineStatus": [{"status": status}]}}


def wmt(key, *lines, **extra):
    return {"purchaseOrderId": key, "orderDate": 1797292800000,
            "shippingInfo": {"phone": "private"}, "orderLines": {"orderLine": list(lines)}, **extra}


def page(*items, total=None, cursor=None):
    return reply({"list": {"meta": {"totalCount": len(items) if total is None else total,
                                     "nextCursor": cursor}, "elements": {"order": list(items)}}})


class Contract(unittest.TestCase):
    def test_cent_precision_at_order_total(self):
        amount = orders.usd({"currency": "USD", "amount": "2.335"}, "currency")
        item = orders.row("A", Clock.now(), [1], amount, "FBA", "Open", set())[1]
        self.assertEqual(item["sales"], 2.34)

    def setUp(self):
        self.env = {"AMZ_SP_ACCESS_TOKEN": "private", "WALMART_ACCESS_TOKEN": "private"}
        for target, attr, value in [(orders, "datetime", Clock), (orders, "os", Mock(environ=self.env)),
                                    (orders.requests, "request", Mock())]:
            guard = patch.object(target, attr, value)
            guard.start()
            self.addCleanup(guard.stop)
        self.http = orders.requests.request

    def run_cli(self, source, replies, *flags, fail=False, day="2026-12-15"):
        self.http.reset_mock()
        self.http.side_effect = replies
        output, errors = io.StringIO(), io.StringIO()
        with redirect_stdout(output), redirect_stderr(errors):
            code = orders.main([source, "--since", day, "--until", day, *flags])
        self.assertNotIn("private", output.getvalue() + errors.getvalue())
        self.assertNotIn("Traceback", errors.getvalue())
        if fail:
            self.assertNotEqual(code, 0)
            self.assertEqual(output.getvalue(), "")
            self.assertTrue(errors.getvalue())
            return
        self.assertEqual(code, 0, errors.getvalue())
        self.assertEqual(errors.getvalue(), "")
        result = json.loads(output.getvalue())
        self.assertEqual(set(result), {"source", "rows"})
        self.assertEqual(result["source"], source)
        return result["rows"]

    def test_amazon_page_contract(self):
        second = amz("A2", fulfillment={"fulfilledBy": "MERCHANT", "fulfillmentStatus": "UNSHIPPED"},
                     proceeds={"breakdowns": [{"type": "ITEM", "subtotal": {"currencyCode": "USD", "amount": "8"}}]})
        first, last = self.run_cli("amazon", [
            reply({"orders": [amz()], "pagination": {"nextToken": "private"}}), reply({"orders": [second]})])
        self.assertEqual(first, {"id": "A1", "date": "2026-12-15", "qty": 2, "sku": "X", "sales": 5.25,
                                 "status": "Shipped", "fulfillment": "FBA", "shipping": None})
        self.assertEqual((last["fulfillment"], last["status"], last["sales"]), ("Merchant", "Open", 8))
        a, b = self.http.call_args_list
        self.assertEqual(a.args, ("GET", orders.AMAZON))
        self.assertEqual(a.kwargs["params"]["includedData"], "FULFILLMENT,PROCEEDS")
        self.assertEqual(b.kwargs["params"], {**a.kwargs["params"], "paginationToken": "private"})
        self.assertIn("x-amz-access-token", a.kwargs["headers"])
        self.assertFalse(a.kwargs["allow_redirects"])
        self.assertTrue(a.kwargs["timeout"])

    def test_incomplete_or_pending_is_not_ready_for_packing(self):
        items = amz()["orderItems"] + [{"quantityOrdered": 0}]
        row, = self.run_cli("amazon", [reply({"orders": [amz(
            orderItems=items, fulfillment={"fulfillmentStatus": "PENDING"})]})])
        self.assertEqual((row["status"], row["fulfillment"]), ("Unknown", "Unknown"))
        self.assertIsNone(row["qty"])
        self.assertIsNone(row["sales"])
        self.assertNotIn("sku", row)

    def test_walmart_paging_all_nodes_and_mixed_lines(self):
        other = line("Shipped")
        other["charges"]["charge"][0]["chargeAmount"]["currency"] = "CAD"
        rows = self.run_cli("walmart", [
            page(wmt("W1", line(), line("Acknowledged")), total=2, cursor="?poIndex=1&hasMoreElements=true"),
            page(wmt("W2", line(), other, line("Cancelled", "Y")), total=2),
            page(wmt("W3", line("Delivered"))), page(wmt("W4", line("Cancelled")))])
        self.assertEqual([r["fulfillment"] for r in rows], ["Merchant", "Merchant", "Platform", "Unknown"])
        self.assertEqual([r["status"] for r in rows], ["Open", "Unknown", "Shipped", "Cancelled"])
        self.assertEqual((rows[0]["sales"], rows[0]["qty"], rows[0]["sku"]), (8.7, 2, "Z"))
        self.assertIsNone(rows[1]["sales"])
        self.assertNotIn("sku", rows[1])
        self.assertTrue(all(row["shipping"] is None for row in rows))
        calls = self.http.call_args_list
        self.assertEqual(calls[1].kwargs["params"]["poIndex"], "1")
        self.assertEqual([c.kwargs["params"]["shipNodeType"] for c in calls],
                         ["SellerFulfilled", "SellerFulfilled", "WFSFulfilled", "3PLFulfilled"])
        self.assertEqual(len({c.kwargs["headers"]["WM_QOS.CORRELATION_ID"] for c in calls}), 4)
        self.assertTrue(all(c.args == ("GET", orders.WALMART + "/orders") for c in calls))

    def test_bad_pages_never_return_partial_rows(self):
        first = reply({"orders": [amz()], "pagination": {"nextToken": "private"}})
        for bad in [reply({"orders": [amz()]}), reply({"orders": [{}]}), reply({"orders": {}}),
                    reply({"orders": [], "pagination": {}}), reply({"orders": [], "errors": ["private"]}),
                    reply({"orders": [amz("A2")], "pagination": {"nextToken": "private"}}),
                    orders.requests.Timeout("private"), ValueError("private")]:
            with self.subTest(response=type(bad)):
                self.run_cli("amazon", [first, bad], fail=True)
        for bad in [page(wmt("W"), total=2), page(wmt("W"), total=2, cursor="https://invalid.test/"),
                    page(wmt("W", shipNode={"type": "WFSFulfilled"})), page(total=10001)]:
            self.run_cli("walmart", [bad], fail=True)

    def test_provider_failures_stop_without_retry(self):
        for status in (301, 401, 403, 429, 500):
            with self.subTest(status=status):
                self.run_cli("walmart", [page(wmt("W", line())), reply({"error": "private"}, status)], fail=True)
                self.assertEqual(self.http.call_count, 2)

    def test_dates_and_history(self):
        orders_at_midnight = [amz(createdTime="2026-12-16T00:00:00Z"), amz("A2", createdTime="2026-12-15T00:00:00Z")]
        result = self.run_cli("amazon", [reply({"orders": orders_at_midnight})])
        self.assertEqual([r["id"] for r in result], ["A2"])
        self.run_cli("amazon", [reply({"orders": []})], day="2026-12-16")
        self.assertEqual(self.http.call_args.kwargs["params"]["createdBefore"], "2026-12-16T10:28:00Z")
        self.run_cli("walmart", [], fail=True, day="2025-12-01")
        self.http.assert_not_called()

    def test_proxy_and_missing_auth(self):
        self.env.clear()
        self.run_cli("amazon", [], fail=True)
        self.http.assert_not_called()
        self.env["HTTPS_PROXY"] = "private"
        self.run_cli("amazon", [reply({"orders": []})], "--proxy-auth")
        self.assertNotIn("x-amz-access-token", self.http.call_args.kwargs["headers"])

    def test_renewal_only_posts_to_token_endpoint(self):
        self.env.update({key: "private" for key in ("AMZ_LWA_CLIENT_ID", "AMZ_LWA_CLIENT_SECRET",
                                                    "AMZ_LWA_REFRESH_TOKEN", "WALMART_CLIENT_ID", "WALMART_CLIENT_SECRET")})
        for source, url, grant, responses in [
            ("amazon", "https://api.amazon.com/auth/o2/token", "refresh_token", [reply({"orders": []})]),
            ("walmart", orders.WALMART + "/token", "client_credentials", [page(), page(), page()])]:
            self.run_cli(source, [reply({"access_token": "private2"}), *responses], "--renew-auth")
            first, *reads = self.http.call_args_list
            self.assertEqual(first.args, ("POST", url))
            self.assertEqual(first.kwargs["data"]["grant_type"], grant)
            self.assertTrue(all(c.args[0] == "GET" and c.kwargs["headers"][orders.AUTH[source][0]] == "private2"
                                for c in reads))
            self.run_cli(source, [reply({"access_token": None})], "--renew-auth", fail=True)
            self.assertEqual(self.http.call_count, 1)


if __name__ == "__main__":
    unittest.main()
