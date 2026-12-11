import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ChevronLeft, X, Check, AlertTriangle, Minus, Plus, Search, Info } from 'lucide-react';
import { useStore, num } from './store.jsx';

/* ------------------------------ toast + confirm ------------------------------ */

const UICtx = createContext(null);
export const useUI = () => useContext(UICtx);

export function UIProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [dialog, setDialog] = useState(null);
  const timer = useRef();

  const notify = useCallback((msg, type = 'ok') => {
    clearTimeout(timer.current);
    setToast({ msg, type, k: Math.random() });
    timer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const confirm = useCallback((opts) => new Promise((resolve) => setDialog({ ...opts, resolve })), []);
  const close = (v) => { dialog?.resolve(v); setDialog(null); };

  // run an action and show success / error automatically
  const attempt = useCallback((fn, okMsg) => {
    try { const r = fn(); if (okMsg) notify(okMsg); return r ?? true; }
    catch (e) { notify(e.message || 'Something went wrong', 'err'); return false; }
  }, [notify]);

  return (
    <UICtx.Provider value={{ notify, confirm, attempt }}>
      {children}
      {toast && (
        <div key={toast.k} className={`toast ${toast.type}`} role="status">
          {toast.type === 'err' ? <AlertTriangle size={20} /> : <Check size={20} />}
          <span>{toast.msg}</span>
        </div>
      )}
      {dialog && (
        <div className="overlay center" onClick={() => close(false)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <div className={`dialog-icon ${dialog.danger ? 'danger' : ''}`}>{dialog.danger ? <AlertTriangle /> : <Info />}</div>
            <h3>{dialog.title}</h3>
            {dialog.message && <p>{dialog.message}</p>}
            <div className="row gap">
              <button className="btn ghost grow" onClick={() => close(false)}>{dialog.cancelText || 'No, go back'}</button>
              <button className={`btn grow ${dialog.danger ? 'danger' : 'primary'}`} onClick={() => close(true)}>{dialog.okText || 'Yes'}</button>
            </div>
          </div>
        </div>
      )}
    </UICtx.Provider>
  );
}

/* ---------------------------------- text ---------------------------------- */

// English label with an optional small Urdu line underneath
export function Bi({ en, ur, inline }) {
  const { db } = useStore();
  const showUr = db.settings.lang === 'both' && ur;
  if (inline) return <>{en}{showUr && <span className="ur-inline"> · {ur}</span>}</>;
  return <span className="bi"><span>{en}</span>{showUr && <span className="ur" lang="ur" dir="rtl">{ur}</span>}</span>;
}

/* --------------------------------- layout ---------------------------------- */

export function Header({ title, ur, onBack, right, sub }) {
  return (
    <header className="topbar">
      {onBack ? <button className="icon-btn" onClick={onBack} aria-label="Back"><ChevronLeft size={26} /></button> : <span className="topbar-pad" />}
      <div className="topbar-title">
        <h1>{title}</h1>
        {(ur || sub) && <small>{sub || <Bi en="" ur={ur} />}</small>}
      </div>
      <div className="topbar-right">{right}</div>
    </header>
  );
}

export function Sheet({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={22} /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

export const Card = ({ children, className = '', onClick, style }) => (
  <div className={`card ${onClick ? 'tap' : ''} ${className}`} onClick={onClick} style={style}>{children}</div>
);

export const Section = ({ title, ur, right, children }) => (
  <section className="section">
    {(title || right) && <div className="section-head"><h3><Bi en={title} ur={ur} inline /></h3>{right}</div>}
    {children}
  </section>
);

export const Badge = ({ tone = 'gray', children }) => <span className={`badge ${tone}`}>{children}</span>;

export const Empty = ({ icon: Icon, text, action }) => (
  <div className="empty">{Icon && <Icon size={40} strokeWidth={1.5} />}<p>{text}</p>{action}</div>
);

/* ---------------------------------- inputs ---------------------------------- */

export function Field({ label, ur, hint, children, error }) {
  return (
    <label className="field">
      {label && <span className="field-label"><Bi en={label} ur={ur} inline /></span>}
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-err">{error}</span>}
    </label>
  );
}

export const Input = (p) => <input className="input" {...p} />;

export function MoneyInput({ value, onChange, ...p }) {
  return (
    <div className="money">
      <span>Rs</span>
      <input className="input" inputMode="numeric" pattern="[0-9]*" value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0" {...p} />
    </div>
  );
}

export function Select({ value, onChange, options, placeholder }) {
  return (
    <select className="input select" value={value} onChange={(e) => onChange(e.target.value)}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function Seg({ value, onChange, options }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button type="button" key={o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.icon && <o.icon size={18} />}{o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips({ options, onPick, active }) {
  return (
    <div className="chips">
      {options.map((o) => <button type="button" key={o} className={`chip ${active === o ? 'on' : ''}`} onClick={() => onPick(o)}>{o}</button>)}
    </div>
  );
}

export function Stepper({ value, onChange, min = 0, max = 9999 }) {
  const v = num(value);
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(Math.max(min, v - 1))} aria-label="Less"><Minus size={18} /></button>
      <input inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ''))} />
      <button type="button" onClick={() => onChange(Math.min(max, v + 1))} aria-label="More"><Plus size={18} /></button>
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = 'Search' }) {
  return (
    <div className="search">
      <Search size={20} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} type="search" />
      {value && <button onClick={() => onChange('')} aria-label="Clear"><X size={18} /></button>}
    </div>
  );
}

export function AccountPicker({ value, onChange, accounts = ['cash', 'easypaisa', 'bank'] }) {
  const L = { cash: 'Cash', easypaisa: 'EasyPaisa', bank: 'Bank' };
  return <Seg value={value} onChange={onChange} options={accounts.map((a) => ({ value: a, label: L[a] }))} />;
}

export function Toggle({ checked, onChange, label, sub }) {
  return (
    <button type="button" className="toggle-row" onClick={() => onChange(!checked)}>
      <span><b>{label}</b>{sub && <small>{sub}</small>}</span>
      <span className={`switch ${checked ? 'on' : ''}`}><span /></span>
    </button>
  );
}
