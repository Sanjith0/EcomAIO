"""TikTok Shop order snapshot for one USD shop."""

from tiktok_common import ORDERS, amount, money_usd, require, run, shop_records, usd


FULFILLMENT = {"FULFILLMENT_BY_SELLER": "Merchant", "FULFILLMENT_BY_TIKTOK": "Platform"}
STATUS = {
    "AWAITING_SHIPMENT": "Open",
    "AWAITING_COLLECTION": "Packed",
    "IN_TRANSIT": "Shipped",
    "DELIVERED": "Shipped",
    "COMPLETED": "Shipped",
    "CANCELLED": "Cancelled",
}


def normalize(day, oid, order):
    # Shipping labels do not establish who stores, picks or packs an order.
    fulfillment = FULFILLMENT.get(order.get("fulfillment_type"), "Unknown")
    status = STATUS.get(order.get("status"), "Unknown")
    if order.get("is_buyer_request_cancel") and status in ("Open", "Packed"):
        status = "Unknown"
    sales = None
    payment = order.get("payment")
    if payment is not None:
        require(isinstance(payment, dict))
        if payment.get("sub_total") is not None:
            usd(payment.get("currency"))
            if order.get("status") not in ("UNPAID", "CANCELLED", "ON_HOLD"):
                sales = money_usd(amount(payment["sub_total"]))
    items = order.get("line_items") or []
    require(isinstance(items, list) and all(isinstance(item, dict) for item in items))
    # One line ID represents a single purchased unit; never count bundle components again.
    ids = [item.get("id") for item in items]
    qty = None
    if ids and all(isinstance(key, str) and key for key in ids):
        require(len(set(ids)) == len(ids), "Duplicate TikTok line items; check the order report.")
        qty = len(ids)
    row = {"id": oid, "date": day, "qty": qty, "sales": sales,
           "fulfillment": fulfillment, "status": status, "shipping": None}
    if items:
        sku = items[0].get("seller_sku")
        if isinstance(sku, str) and sku.strip() and all(i.get("seller_sku") == sku for i in items):
            row["sku"] = sku
    return row


def collect(args):
    for day, oid, order in shop_records(args, ORDERS):
        yield normalize(day, oid, order)


if __name__ == "__main__":
    raise SystemExit(run("tiktok", collect))
