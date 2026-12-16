import React, { useEffect, useId, useRef, useState } from 'react'
import {
  IconAdjustmentsHorizontal,
  IconArrowRight,
  IconBox,
  IconCheck,
  IconChevronDown,
  IconMinus,
  IconPlus,
  IconX,
} from '@tabler/icons-react'
import { Picture } from '../core.jsx'
import {
  billingEnvelope,
  destinations,
  dimensionSteps,
  money,
  products,
  ratedDimensions,
  units,
  round,
  item,
} from '../model.js'
import { checkCarton } from '../packing.js'
import { defaults, dims, label, whole } from './present.js'
import { PackModel } from '../studio/PackModel.jsx'

export function Sheet({ title, onClose, kind, children }) {
  const ref = useRef(null),
    id = useId()
  useEffect(() => {
    const node = ref.current,
      prior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.body.style.overflow = prior
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={'pf-dialog pf-d-' + kind}
    >
      <div className="pf-dialog-inner">
        <div className="pf-dtop">
          <h2 id={id}>{title}</h2>
          <button onClick={onClose} aria-label="Close dialog">
            <IconX size={21} stroke={1.6} />
          </button>
        </div>
        <div className="pf-dialog-body">{children}</div>
      </div>
    </dialog>
  )
}

function Qty({ value, onValue }) {
  const [editing, edit] = useState(null)
  const valid = (n) => n >= 1 && n <= 12 && Number.isInteger(+n)
  const onChange = (e) => {
    const n = e.target.value
    if (valid(n)) {
      edit(null)
      onValue(+n)
    } else edit(n)
  }
  return (
    <div className="pf-qty">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={value === 1}
        onClick={() => {
          edit(null)
          onValue(value - 1)
        }}
      >
        <IconMinus size={17} />
      </button>
      <input
        type="number"
        min={1}
        max={12}
        inputMode="numeric"
        value={editing ?? value}
        aria-label="Order quantity"
        aria-invalid={editing !== null}
        onFocus={(e) => e.target.select()}
        onBlur={() => edit(null)}
        onChange={onChange}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') e.target.blur()
        }}
      />
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={value === 12}
        onClick={() => {
          edit(null)
          onValue(value + 1)
        }}
      >
        <IconPlus size={17} />
      </button>
      {editing !== null && <span role="alert">Enter 1–12 items</span>}
    </div>
  )
}

export function Inputs({ settings, update, order, open }) {
  const { qty, lb, dest, pad, stack, days, stepped } = settings
  const product = order?.product ?? 0
  return (
    <section className="pf-inputs" aria-label="Shipment">
      <div className="pf-pitem">
        <Picture item={product} size={40} />
        <div>
          <b>{products[product].name}</b>
          <span>Each item is {dims(item)} in</span>
        </div>
      </div>
      <div className="pf-quant">
        <span>Quantity</span>
        <Qty value={qty} onValue={(qty) => update({ qty })} />
      </div>
      <label className="pf-lane">
        <span>Ship to</span>
        <span className="pf-lane-val">
          <b>{destinations[dest].name}</b>
          <IconChevronDown size={16} />
          <select
            value={dest}
            aria-label="Ship to"
            onChange={(e) => update({ dest: +e.target.value })}
          >
            {destinations.map((d, i) => (
              <option key={i} value={i}>
                {d.name}
              </option>
            ))}
          </select>
        </span>
      </label>
      <button
        className="pf-config"
        onClick={() => open('settings')}
        aria-label="Packing settings"
        title="Packing settings"
      >
        <span>
          <b>
            {lb} lb each · {pad ? pad + ' in' : 'No'} padding
          </b>
          <span className={stepped ? 'pf-rounding-on' : ''}>
            {stepped
              ? dimensionSteps.join('/') + ' in rounding'
              : stack
                ? 'Can stack'
                : 'No stacking'}{' '}
            · {days ? days + ' day limit' : 'Any speed'}
          </span>
        </span>
        <IconAdjustmentsHorizontal size={19} stroke={1.65} />
      </button>
    </section>
  )
}

export function Settings({ settings, onApply }) {
  const [draft, set] = useState({ ...settings })
  const field = (key, value) => set((p) => ({ ...p, [key]: value }))
  const valid = draft.lb >= 0.1 && draft.lb <= 50 && +draft.lb === round(+draft.lb)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onApply({ ...draft, lb: +draft.lb })
      }}
      className="pf-adjust"
    >
      <p className="pf-helper">
        Each item measures {dims(item)} in. Change the assumptions to recalculate every box and
        service.
      </p>
      <label className="pf-adjust-line">
        <span>
          Weight per item <small>Before adding the shipping box</small>
        </span>
        <span className="pf-field">
          <input
            type="number"
            aria-label="Weight per item"
            min=".1"
            max="50"
            step=".01"
            value={draft.lb}
            inputMode="decimal"
            onChange={(e) => field('lb', e.target.value)}
            aria-invalid={!valid}
          />
          lb
        </span>
      </label>
      {!valid && (
        <p role="alert" className="pf-bad">
          Enter 0.1 to 50 lb, up to two decimal places.
        </p>
      )}
      <label className="pf-adjust-line">
        <span>
          Padding per wall <small>Allow space on all six sides</small>
        </span>
        <select
          aria-label="Padding per wall"
          value={draft.pad}
          onChange={(e) => field('pad', +e.target.value)}
        >
          {[0, 0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3].map((p) => (
            <option key={p} value={p}>
              {p ? p + ' in' : 'None'}
            </option>
          ))}
        </select>
      </label>
      <label className="pf-adjust-line">
        <span>
          Stack items <small>Use more than one layer per box</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Stack items"
          checked={draft.stack}
          onChange={(e) => field('stack', e.target.checked)}
        />
      </label>
      <label className="pf-adjust-line">
        <span>
          {dimensionSteps.join(' / ')} in rounding
          <small id="pf-rounding-note">
            Demo only. Round the longest, middle and shortest outside edges up to multiples of{' '}
            {dimensionSteps[0]}, {dimensionSteps[1]} and {dimensionSteps[2]} inches for dimensional
            weight. Fit and length fees stay the same.
          </small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label={dimensionSteps.join(' / ') + ' in rounding'}
          aria-describedby="pf-rounding-note"
          checked={draft.stepped}
          onChange={(e) => field('stepped', e.target.checked)}
        />
      </label>
      <label className="pf-adjust-line">
        <span>
          Delivery limit <small>Business days in transit</small>
        </span>
        <select
          aria-label="Delivery limit"
          value={draft.days}
          onChange={(e) => field('days', +e.target.value)}
        >
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n ? 'Within ' + units(n, 'day') : 'No limit'}
            </option>
          ))}
        </select>
      </label>
      <p className="pf-helper">
        Zero padding assumes each item is already protected. Padding adds space at the carton walls,
        not between items.
      </p>
      <div className="pf-buttons">
        <button
          type="button"
          className="pf-soft"
          onClick={() => set({ ...defaults, qty: draft.qty, dest: draft.dest, mode: draft.mode })}
        >
          Restore defaults
        </button>
        <button className="pf-primary" disabled={!valid}>
          Apply settings <IconCheck size={18} />
        </button>
      </div>
    </form>
  )
}

export function CustomSize({ settings, chosen, mine, onSet, product, plans }) {
  const [size, setSize] = useState(mine || chosen?.cartons[0].inside || item)
  const valid = size.every((v) => v >= 1 && v <= 180 && +v === round(+v))
  const result = valid ? checkCarton({ ...settings, inside: size.map(Number) }) : null
  const same =
    result?.fits &&
    plans.find(
      (p) => p.cartons.length === 1 && p.cartons[0].inside.join() === size.map(Number).join(),
    )
  const quoted = same || result?.plan
  const preview =
    result && result.capacity > 0
      ? result.plan ||
        checkCarton({ ...settings, inside: size.map(Number), qty: result.capacity }).plan
      : null
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (result?.fits) onSet(size.map(Number))
      }}
      className="pf-adjust"
    >
      <p className="pf-helper">
        Enter the inside measurements of one box. We test all six rotations of your {dims(item)} in
        item, using one orientation at a time.
      </p>
      <div className="pf-measurements">
        {['Length', 'Width', 'Height'].map((s, i) => (
          <label key={s}>
            {s}
            <span className="pf-field">
              <input
                type="number"
                aria-label={'Inside ' + s.toLowerCase()}
                min="1"
                max="180"
                step=".01"
                inputMode="decimal"
                required
                value={size[i]}
                onChange={(e) => setSize(size.map((v, k) => (i === k ? e.target.value : v)))}
              />
              in
            </span>
          </label>
        ))}
      </div>
      {result ? (
        <div role="status" className={'pf-fit-report' + (!result.fits ? ' pf-short' : '')}>
          {preview ? (
            <div>
              <PackModel
                carton={preview.cartons[0]}
                product={product}
                edgeFee={quoted?.rate?.oversize}
                billingSize={settings.stepped ? billingEnvelope(preview.cartons[0]) : null}
              />
            </div>
          ) : (
            <IconBox size={60} stroke={1.2} />
          )}
          <section>
            <h3>
              {result.fits
                ? settings.qty === 1
                  ? 'Fits one item.'
                  : 'Fits all ' + settings.qty + ' items.'
                : result.capacity
                  ? 'Fits only ' + result.capacity + ' of ' + settings.qty + '.'
                  : 'Too small for one item.'}
            </h3>
            <p>
              {whole(result.capacity)} maximum · {result.grid.join(' × ')} grid
            </p>
            <p>
              {settings.pad} in per wall · {settings.stack ? 'Stacking allowed' : 'One layer only'}
            </p>
            {quoted?.rate && (
              <b>
                {label(quoted.rate)} · {money(quoted.total)} total
              </b>
            )}
            {quoted?.rate?.oversize > 0 && (
              <p className="pf-fee-copy">Includes a {money(quoted.rate.oversize)} length fee</p>
            )}
            {quoted?.rate && settings.stepped && (
              <p>Billed as {dims(ratedDimensions(quoted.cartons[0], true))} in (demo)</p>
            )}
            {quoted && !quoted.rate && <p>No service meets the delivery limit.</p>}
            {!result.fits && chosen && (
              <p>
                Compare against {dims(chosen.cartons[0].inside)} in
                {chosen.cartons.length > 1 ? ' for the first box.' : '.'}
              </p>
            )}
          </section>
        </div>
      ) : (
        <p role="alert" className="pf-bad">
          Enter 1 to 180 inches per side, up to two decimal places.
        </p>
      )}
      <p className="pf-helper">
        This checks geometric fit only. Confirm the packed weight, cushioning, box exterior and
        shipping eligibility before use.
      </p>
      <div className="pf-buttons">
        {mine && (
          <button className="pf-soft" type="button" onClick={() => onSet(null)}>
            Remove my box
          </button>
        )}
        <button type="submit" className="pf-primary" disabled={!result?.fits}>
          Compare this box <IconArrowRight size={18} />
        </button>
      </div>
    </form>
  )
}
