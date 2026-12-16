"""TikTok Marketing API synchronous Ad Report for one USD advertiser."""

import json
import re

from tiktok_common import (
    ADS_URL, PAGING, amount, headers, identifier, money_usd, parse_day, request, require, run, usd, windows,
)


def count(value):
    if value is None or value in ("", "-"):
        return None
    number = amount(value)
    require(number == int(number), "Fractional TikTok count; check attribution settings.")
    return int(number)


def collect(args):
    auth = headers(args, ads=True)
    params = {
        "advertiser_ids": json.dumps([args.advertiser_id]),
        "dimensions": json.dumps(["campaign_id", "stat_time_day"]),
        "metrics": json.dumps(["currency", "spend", "clicks", "onsite_shopping"]),
        "filtering": json.dumps([{"field_name": "campaign_status", "filter_type": "IN",
                                  "filter_values": ["STATUS_ALL"]}]),
        "page_size": 1000,
    }
    seen = set()
    for start, end in windows(args):
        params.update(start_date=start.isoformat(), end_date=end.isoformat())
        page, expected, received = 1, None, 0
        while True:
            data = request("GET", ADS_URL, params=dict(params, page=page), headers=auth)
            rows, info = data.get("list"), data.get("page_info")
            require(isinstance(rows, list) and isinstance(info, dict), PAGING)
            fields = ("page", "total_page", "page_size", "total_number")
            require(all(type(info.get(field)) is int and info[field] >= 0 for field in fields), PAGING)
            pages = info["total_page"]
            current = (pages, info["page_size"], info["total_number"])
            if expected is None:
                expected = current
            require(info["page"] == page and current == expected and
                    0 < info["page_size"] <= params["page_size"] and
                    len(rows) <= info["page_size"], PAGING)
            require(pages > 0 or info["total_number"] == 0, PAGING)
            for row in rows:
                require(isinstance(row, dict))
                dims, metrics = row.get("dimensions"), row.get("metrics")
                require(isinstance(dims, dict) and isinstance(metrics, dict))
                campaign = identifier(dims.get("campaign_id"))
                day = dims.get("stat_time_day")
                require(isinstance(day, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}(?: 00:00:00)?", day))
                day = day[:10]
                require(start <= parse_day(day) <= end)
                require((campaign, day) not in seen, PAGING)
                seen.add((campaign, day))
                usd(metrics.get("currency"))
                # Gross revenue includes adjustments that are not an item subtotal.
                yield {"date": day, "campaign": campaign, "spend": money_usd(amount(metrics.get("spend"))),
                       "clicks": count(metrics.get("clicks")), "orders": count(metrics.get("onsite_shopping")),
                       "sales": None}
            received += len(rows)
            if page >= pages:
                require(received == info["total_number"], PAGING)
                break
            require(rows and received < info["total_number"], PAGING)
            page += 1


if __name__ == "__main__":
    raise SystemExit(run("ads", collect))
