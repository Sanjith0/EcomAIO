import React from 'react'
import {
  IconInfoCircle,
  IconShoppingCart,
  IconArrowRight,
  IconCheck,
  IconRefresh,
} from '@tabler/icons-react'
import {
  useShop,
  PanelTitle,
  Tag,
  ListLine,
  RefLink,
  I,
  Stepper,
  Once,
  imagePath,
} from './core.jsx'
import { money, stockFor, priceEach, initialCart, purchase, dimsText } from './model.js'

export function PurchaseSummary({ items = true }) {
  const { po } = useShop()
  return (
    <>
      {items && (
        <div className="purchase-items">
          {po.lines.map((p) => (
            <div key={p.id} className="list-line">
              <div>
                <strong>
                  {p.qty} × {p.title}
                </strong>
                <p className="detail muted">
                  {p.inside ? dimsText(p.inside) : p.desc} · <RefLink url={p.url}>{p.id}</RefLink>
                </p>
              </div>
              <span>{money(p.total)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="ledger purchase-bill">
        <ListLine label="Supplies">{money(po.subtotal)}</ListLine>
        <ListLine label="Estimated freight">{money(po.ship)}</ListLine>
        <ListLine label="Estimated tax">{money(po.tax)}</ListLine>
        <ListLine label="Estimated total" em>
          {money(po.total)}
        </ListLine>
      </div>
    </>
  )
}
export default function Supplies() {
  const { orders, s, cart, change, po, open, plan } = useShop()
  const stock = stockFor(orders)
  const alert = stock.filter((x) => x.reorder).length
  const state = s.po
  function adjust(i, n) {
    const updated = [...cart]
    updated[i] = n
    change({ cart: updated, po: null })
  }
  return (
    <>
      <div className="intro-row">
        <p>
          {plan.count + (s.rate == null ? 1 : 0)} reserved cartons
          {s.rate == null ? ' including the held order' : ''} · {alert} supplies below minimum
        </p>
        <button
          className="btn ghost"
          onClick={() => change({ cart: null, po: null }, 'Draft refreshed from remaining stock')}
        >
          <I as={IconRefresh} size={16} />
          Rebuild draft
        </button>
      </div>
      <div className="supply-columns">
        <section className="card panel inventory">
          <PanelTitle subtitle="A low balance adds whole bundles to the draft. It never places a real order.">
            Stock after today’s batch
          </PanelTitle>
          <div className="stock-head">
            <span>Supply</span>
            <span>On hand</span>
            <span>Order units</span>
          </div>
          {stock.map((p, i) => (
            <div key={p.id} className="stock-row">
              <div>
                <h3>{p.title}</h3>
                <p className="detail muted">{p.inside ? dimsText(p.inside) : p.desc}</p>
                <RefLink url={p.url}>{p.id}</RefLink>
              </div>
              <div className="stock-level">
                <strong className={p.reorder ? 'warning' : ''}>
                  {p.left} {p.unit === 'boxes' && p.left === 1 ? 'box' : p.unit}
                  {p.reorder ? ' · Low' : ''}
                </strong>
                <p className="detail muted">
                  {p.opening} − {p.used} reserved
                </p>
                <p className="detail muted">Minimum {p.threshold}</p>
              </div>
              <div className="stock-edit">
                <Stepper
                  label={p.title + ' bundles'}
                  value={cart[i]}
                  onChange={(n) => adjust(i, n)}
                  max={100}
                />
                <p className="detail muted">
                  {p.bundle === 1
                    ? 'Individual rolls'
                    : p.bundle + ' per ' + (p.unit === 'boxes' ? 'bundle' : 'case')}
                </p>
              </div>
            </div>
          ))}
          <Once title="Reservation and replenishment rules">
            <p>
              The demo reserves one carton, 8 ft of paper and 2 yd of tape per open order, including
              holds. Past handoffs are already deducted. Paper and tape usage are planning
              assumptions.
            </p>
            <p>
              When stock drops below its minimum, the draft tops up to the next whole pack covering
              the target. Carton targets are 35 singles, 24 doubles and 16 triples. Tall cartons are
              optional. Paper and tape targets are 810 ft and 320 yd.
            </p>
            <p>
              Rebuilding resets any manual quantities and requires a fresh approval. No stock is
              added until physical receipt.
            </p>
          </Once>
        </section>
        <section className="card panel purchase">
          <div className="spread">
            <h2>Uline {state === 'approved' ? 'order' : 'draft'}</h2>
            <Tag type={state === 'approved' ? 'good' : state === 'declined' ? 'neutral' : 'warn'}>
              {state === 'approved'
                ? 'Approved'
                : state === 'declined'
                  ? 'Declined'
                  : po.lines.length
                    ? 'Needs approval'
                    : 'Empty'}
            </Tag>
          </div>
          <img src={imagePath('cartons.webp')} alt="" className="carton-photo" />
          {po.lines.length > 0 ? (
            <>
              {po.lines.map((p) => (
                <div className="purchase-line" key={p.id}>
                  <div className="spread">
                    <strong>{p.title}</strong>
                    <strong>{money(p.total)}</strong>
                  </div>
                  <p className="detail muted">
                    {p.qty} {p.inside ? 'boxes' : 'roll' + (p.qty === 1 ? '' : 's')} ×{' '}
                    {money(p.each)} · <RefLink url={p.url}>{p.id}</RefLink>
                  </p>
                </div>
              ))}
              <PurchaseSummary items={false} />
              <button className="btn primary full" onClick={() => open('review', 'po')}>
                {state ? 'View decision' : 'Review order'} <I as={IconArrowRight} size={17} />
              </button>
              <p className="footnote">
                {state === 'approved'
                  ? 'Approved in this demo. Nothing has been ordered or charged.'
                  : 'Catalog snapshot with simulated shipping and tax. No live cart or payment.'}{' '}
                Editing the draft resets approval.
              </p>
            </>
          ) : (
            <div className="empty">
              <h3>No supplies selected</h3>
              <p>Use the quantity controls or rebuild the draft from low stock.</p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
