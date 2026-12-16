import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import {
  IconChevronDown,
  IconX,
  IconChevronRight,
  IconCheck,
  IconPlus,
  IconMinus,
  IconArrowUpRight,
  IconArrowDownRight,
  IconExternalLink,
} from '@tabler/icons-react'
import { names, num } from './model.js'

export const Context = createContext(null)
export const useShop = () => useContext(Context)
export const imagePath = (name) => './images/' + name
export const I = ({ as: Icon, size = 18, ...opts }) => (
  <Icon size={size} aria-hidden="true" stroke={1.75} {...opts} />
)
export const Next = (props) => <I as={IconChevronRight} size={16} {...props} />
export const Brand = ({ name, size = 20 }) =>
  name === 'FBA' ? null : (
    <img
      className={'brand-img b-' + name}
      alt=""
      src={imagePath(name.toLowerCase() + '.com.png')}
      width={size}
      height={size}
    />
  )
export const Channel = ({ name }) => (
  <span className="channel">
    <Brand name={name} size={19} />
    {names[name]}
  </span>
)
export const Picture = ({ item, size = 36 }) => (
  <img
    className="product-image"
    alt=""
    src={imagePath('gear' + item + '.webp')}
    width={size}
    height={size}
  />
)
export const Face = ({ size = 36 }) => (
  <img className="creator-image" alt="" src={imagePath('camp0.webp')} width={size} height={size} />
)
export function Tag({ children, type = '', dot = true }) {
  return (
    <span className={'tag ' + type}>
      {dot && <span className="tag-mark" />}
      {children}
    </span>
  )
}
export function Status({ value }) {
  const style = {
    'On hold': 'warn',
    FBA: 'neutral',
    'In transit': 'info',
    Packed: 'good',
    Delivered: 'good',
    'To pack': 'sand',
  }
  return <Tag type={style[value]}>{value === 'FBA' ? 'Amazon FBA' : value}</Tag>
}
export const RefLink = ({ url, children }) => (
  <a className="ref" href={url} rel="noreferrer" target="_blank">
    {children}
    <I as={IconExternalLink} size={14} />
  </a>
)
export function Action({ children, onClick, className = '', ...props }) {
  return (
    <button className={'text-action ' + className} onClick={onClick} {...props}>
      {children}
      <Next />
    </button>
  )
}
export function Diff({ current, previous, lowerGood = false, label }) {
  if (!previous) return null
  const rel = ((current - previous) / previous) * 100
  const good = lowerGood ? rel < 0 : rel > 0
  return (
    <span
      className={'delta ' + (rel === 0 ? '' : good ? 'positive' : 'negative')}
      title={label || 'Compared with the previous period'}
    >
      {rel !== 0 && (
        <I as={rel > 0 ? IconArrowUpRight : IconArrowDownRight} size={15} stroke={2.1} />
      )}
      <span className="sr-only">{rel > 0 ? 'Up' : 'Down'} </span>
      {Math.abs(rel).toFixed(1)}%
    </span>
  )
}
export function PanelTitle({ children, action, subtitle }) {
  return (
    <div className="panel-title">
      <div>
        <h2>{children}</h2>
        {subtitle && <p className="muted detail">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
export function Select({ label, children, value, onChange, icon, className = '', ...props }) {
  return (
    <label className={'select ' + className}>
      {icon && <I as={icon} size={17} />}
      <select
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      >
        {children}
      </select>
      <I as={IconChevronDown} size={15} />
    </label>
  )
}
export function Segs({ items, value, onChange, label, className = '' }) {
  return (
    <div className={'segs ' + className} role="group" aria-label={label}>
      {items.map(([id, name]) => (
        <button type="button" key={id} aria-pressed={value === id} onClick={() => onChange(id)}>
          {name}
        </button>
      ))}
    </div>
  )
}
export function Stepper({ label, value, onChange, min = 0, max = 50 }) {
  return (
    <div className="stepper">
      <button
        onClick={() => onChange(value - 1)}
        aria-label={'Decrease ' + label}
        disabled={value <= min}
      >
        <I as={IconMinus} size={16} />
      </button>
      <output aria-label={label}>{num(value)}</output>
      <button
        onClick={() => onChange(value + 1)}
        aria-label={'Increase ' + label}
        disabled={value >= max}
      >
        <I as={IconPlus} size={16} />
      </button>
    </div>
  )
}
export function Pop({ label, trigger, children, className = '', ariaLabel }) {
  const [show, set] = useState(false)
  const r = useRef(null)
  useEffect(() => {
    if (!show) return
    const close = (e) => {
      if (!r.current?.contains(e.target)) set(false)
    }
    const key = (e) => {
      if (e.key === 'Escape') {
        set(false)
        r.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('focusin', close)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('focusin', close)
      document.removeEventListener('keydown', key)
    }
  }, [show])
  return (
    <div className={'pop ' + className} ref={r}>
      <button
        className="pop-trigger"
        onClick={() => set(!show)}
        aria-label={ariaLabel || label}
        aria-expanded={show}
      >
        {trigger}
      </button>
      {show && (
        <div className="pop-body" aria-label={label} onClick={() => set(false)}>
          {children}
        </div>
      )}
    </div>
  )
}
export function Option({ children, active, onClick }) {
  return (
    <button onClick={onClick} className={active ? 'chosen' : ''}>
      {children}
      {active && <I as={IconCheck} size={16} />}
    </button>
  )
}
export function Modal({ title, children, wide = false, kind = 'drawer', onClose }) {
  const r = useRef(null)
  useEffect(() => {
    const el = r.current
    const previous = document.activeElement
    el.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = old
      previous?.focus?.({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={r}
      className={'modal ' + kind + (wide ? ' wide' : '')}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-inner">
        <div className="modal-head">
          <h2 id="modal-title">{title}</h2>
          <button aria-label="Close" className="icon-button" onClick={onClose}>
            <I as={IconX} size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function ListLine({ label, value, children, em }) {
  return (
    <div className={'list-line' + (em ? ' strong' : '')}>
      <span>{label}</span>
      <span>{value ?? children}</span>
    </div>
  )
}
export const Once = ({ title, children }) => (
  <details className="once">
    <summary>
      {title}
      <I as={IconChevronDown} size={16} />
    </summary>
    <div className="details-body">{children}</div>
  </details>
)
