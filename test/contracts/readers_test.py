"""Offline Python → JS contract. From repo root: python3 -B test/contracts/readers_test.py

Requires Node 20+, installed npm dependencies and Python 3.9+ with requests.
Running outside Node test discovery keeps the JS-only suite independent of Python.
"""

from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
import runpy
import subprocess
import sys
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "connectors" / name) for name in ("marketplaces", "tiktok")]

# Share the providers' invented HTTP fixtures but run the actual CLI entry points.
import orders_test as market
import tiktok_test as tik


CHECK = """
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseFeed, validateFeed } from './src/store/parse.js'
import { activity, ledger } from './src/store/ledger.js'

const reports = JSON.parse(readFileSync(0, 'utf8'))
const feeds = {}
for (const id of ['amazon', 'walmart', 'tiktok', 'affiliates', 'ads']) {
  const raw = JSON.parse(reports[id])
  assert.equal(raw.source, id)
  const feed = parseFeed(id, reports[id])
  assert.deepEqual(feed, validateFeed(raw.source, raw.rows, { allowEmpty: true }))
  // Detect silent field drops or changes, including nulls and long identifiers.
  raw.rows.forEach((row, i) => {
    for (const [key, value] of Object.entries(row)) {
      assert.equal(feed.rows[i][key], value, id + ': ' + key)
    }
  })
  feeds[id] = feed
}

const book = ledger(feeds)
assert.deepEqual(book.counts, { Amazon: 1, Walmart: 2, TikTok: 2 })
assert.equal(book.fba, 1)
assert.deepEqual(book.queue.map(o => o.key).sort(), ['TikTok:0009007199254740993', 'Walmart:0009007199254740993'])
assert.equal(book.spend, null) // Buyer shipping is not label spend.
assert.equal(book.sales, 26.45) // 5.25 + 4.35 + 4.35 + 12.50, no attribution or cancellations.
assert.equal(book.salesCount, 4)

const [creator] = activity(feeds.affiliates.rows, 'creator')
assert.deepEqual([creator.name, creator.orders, creator.sales, creator.commission, creator.views],
                 ['demo.creator', 1, 24.7, 4.5, null])
const [campaign] = activity(feeds.ads.rows, 'campaign')
assert.deepEqual([campaign.name, campaign.spend, campaign.orders, campaign.clicks, campaign.sales],
                 ['9007199254740993', 11.2, 2, 34, null])
"""


class ReaderContract(unittest.TestCase):
    def test_provider_to_ledger(self):
        oid = "0009007199254740993"
        responses = {
            "amazon": [market.reply({"orders": [market.amz()]})],
            "walmart": [market.page(market.wmt(oid, market.line())),
                        market.page(market.wmt("W2", market.line())), market.page()],
            "tiktok": [tik.shop_page(tik.order(oid), tik.order("42", status="CANCELLED"), total=2)],
            "affiliates": [tik.shop_page(tik.order(oid, skus=[tik.sku("1"), tik.sku("2")]), total=2)],
            "ads": [tik.ad_page(1, cid="9007199254740993")],
        }
        scripts = {"tiktok": "shop_orders.py", "affiliates": "affiliates.py", "ads": "ads.py"}
        fake_os = Mock(environ={**tik.ENV, "AMZ_SP_ACCESS_TOKEN": "private", "WALMART_ACCESS_TOKEN": "private"})
        reports = {}
        with patch.object(market.orders, "datetime", market.Clock), \
                patch.object(market.orders, "os", fake_os), patch.object(tik.tt, "os", fake_os), \
                patch("socket.socket.connect", side_effect=AssertionError("Network disabled")), \
                patch("requests.request") as http:
            for source, pages in responses.items():
                http.side_effect = pages
                with redirect_stdout(StringIO()) as output:
                    if source in scripts:
                        script = str(ROOT / "connectors" / "tiktok" / scripts[source])
                        args = tik.AD_DATES if source == "ads" else tik.DATES
                        with patch.object(sys, "argv", [script, *args]), self.assertRaises(SystemExit) as exit_:
                            runpy.run_path(script, run_name="__main__")
                        code = exit_.exception.code
                    else:
                        code = market.orders.main([source, *tik.DATES])
                self.assertEqual(code, 0, source)
                reports[source] = output.getvalue()
                self.assertNotRegex(reports[source], "private|do-not-log|fixture|fictional")
        subprocess.run(["node", "--input-type=module", "--eval", CHECK], cwd=ROOT,
                       input=json.dumps(reports), text=True, check=True, timeout=20)


if __name__ == "__main__":
    unittest.main()
