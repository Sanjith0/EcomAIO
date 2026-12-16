"""Settled direct-creator TikTok Shop video conversions, not an audience report."""

import re

from tiktok_common import AFFILIATES, amount, identifier, money_usd, require, run, shop_records, usd


def money(value):
    require(isinstance(value, dict), "Settled affiliate amount missing. Check the affiliate report.")
    usd(value.get("currency"))
    return amount(value.get("amount"))


def collect(args):
    totals = {}
    for day, oid, sku in shop_records(args, AFFILIATES):
        creator = sku.get("creator_username")
        if sku.get("content_type") != "VIDEO" or sku.get("settlement_status") != "SETTLED":
            continue
        if not creator or sku.get("fully_return") == "Yes" or sku.get("is_carousel") is True:
            continue
        require(isinstance(creator, str) and re.fullmatch(r"[\w.]+", creator))
        video = identifier(sku.get("content_id"))
        sales = money(sku.get("actual_commission_base"))
        paid = sku.get("actual_paid_commission")
        group = totals.setdefault((day, creator, video), {"ids": set(), "sales": 0, "paid": 0})
        group["ids"].add(oid)
        group["sales"] += sales
        if paid is None:
            group["paid"] = None
        elif group["paid"] is not None:
            group["paid"] += money(paid)

    for (day, creator, video), group in sorted(totals.items()):
        yield {"date": day, "creator": creator, "video": video, "orders": len(group["ids"]),
               "sales": money_usd(group["sales"]), "clicks": None, "views": None,
               "commission": money_usd(group["paid"]) if group["paid"] is not None else None}


if __name__ == "__main__":
    raise SystemExit(run("affiliates", collect))
