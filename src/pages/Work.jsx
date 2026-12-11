import React, { useMemo, useState } from 'react';
import { ShoppingBag, Wrench, Wallet, Plus, Scale } from 'lucide-react';
import { useStore, fmt, num, fmtDT, startOfDay, DAY, userName, REPAIR_STEPS, balances } from '../store.jsx';
import { Header, Card, Badge, Empty, Select, SearchBox, Field, MoneyInput, Sheet } from '../ui.jsx';
import { useNav } from '../nav.js';
import { custName } from './Customers.jsx';

const periodFrom = (p) => (p === 'today' ? startOfDay() : p === 'week' ? startOfDay() - 6 * DAY : p === 'month' ? startOfDay() - 29 * DAY : 0);
const PERIODS = [{ value: 'today', label: 'Today' }, { value: 'week', label: 'Last 7 days' }, { value: 'month', label: 'Last 30 days' }, { value: 'all', label: 'All time' }];

export function SalesPage() {
  const { db, me } = useStore();
  const { back, go } = useNav();
  const [p, setP] = useState('today');
  const rows = db.sales.filter((s) => s.at >= periodFrom(p)).sort((a, b) => b.at - a.at);
  const live = rows.filter((s) => !s.cancelled);
  const items = live.reduce((a, s) => a + s.items.reduce((x, i) => x + i.qty, 0), 0);
  return (
    <div className="page">
      <Header title="Accessories Sales" ur="سامان کی فروخت" onBack={back} right={<button className="icon-btn" onClick={() => go('add', { preset: 'sale' })}><Plus size={22} /></button>} />
      <div className="pad-x stack">
        <Select value={p} onChange={setP} options={PERIODS} />
        <div className="stats">
          <div className="stat static"><b>{live.length}</b><small>Sales</small></div>
          <div className="stat static"><b>{items}</b><small>Items sold</small></div>
          {me.role === 'owner' && <div className="stat static wide"><b>{fmt(live.reduce((a, s) => a + s.total, 0))}</b><small>Sale amount</small></div>}
        </div>
        {rows.length === 0 ? <Empty icon={ShoppingBag} text="No sales in this period" /> : rows.map((s) => {
          const c = db.customers.find((x) => x.id === s.customerId);
          return (
            <Card key={s.id} className={s.cancelled ? 'cancelled' : ''} onClick={() => go('customer', { id: s.customerId })}>
              <div className="row between"><b>{custName(c)}</b><b>{fmt(s.total)}</b></div>
              <small className="muted block">{s.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</small>
              <div className="row between"><small className="muted">{fmtDT(s.at)} · by {userName(db, s.by)}</small>{s.cancelled && <Badge tone="red">Cancelled</Badge>}</div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function RepairsPage() {
  const { db } = useStore();
  const { back, go } = useNav();
  const [tab, setTab] = useState('open');
  const [q, setQ] = useState('');
  const all = db.repairs.filter((r) => !r.cancelled);
  const count = (s) => all.filter((r) => (s === 'open' ? r.status !== 'delivered' : r.status === s)).length;
  const rows = all
    .filter((r) => (tab === 'open' ? r.status !== 'delivered' : r.status === tab))
    .filter((r) => { const c = db.customers.find((x) => x.id === r.customerId); return !q || [r.model, r.problem, c?.name, c?.phone].some((x) => x?.toLowerCase().includes(q.toLowerCase())); })
    .sort((a, b) => b.at - a.at);
  const tone = { received: 'amber', in_progress: 'blue', repaired: 'teal', delivered: 'green' };
  return (
    <div className="page">
      <Header title="Mobile Repairs" ur="موبائل مرمت" onBack={back} right={<button className="icon-btn" onClick={() => go('add', { preset: 'repair' })}><Plus size={22} /></button>} />
      <div className="sticky-tools">
        <SearchBox value={q} onChange={setQ} placeholder="Model, problem, customer…" />
        <div className="chips scroll">
          {[{ id: 'open', en: 'All open' }, ...REPAIR_STEPS].map((s) => <button key={s.id} className={`chip ${tab === s.id ? 'on' : ''}`} onClick={() => setTab(s.id)}>{s.en} <em>{count(s.id)}</em></button>)}
        </div>
      </div>
      <div className="pad-x stack">
        {rows.length === 0 ? <Empty icon={Wrench} text="No repairs here" /> : rows.map((r) => {
          const c = db.customers.find((x) => x.id === r.customerId);
          const step = REPAIR_STEPS.find((s) => s.id === r.status);
          return (
            <Card key={r.id} onClick={() => go('customer', { id: r.customerId })}>
              <div className="row between"><b>{r.model}</b><Badge tone={tone[r.status]}>{step.en}</Badge></div>
              <small className="block">{r.problem}</small>
              <div className="row between"><small className="muted">{custName(c)} · {fmtDT(r.at)}</small><b>{fmt(r.charges)}</b></div>
              <small className="muted">Technician: {r.technicianId ? userName(db, r.technicianId) : <span className="amber-t">not assigned</span>}</small>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function EasyPaisaPage() {
  const { db, me } = useStore();
  const { back, go } = useNav();
  const [p, setP] = useState('today');
  const [type, setType] = useState('');
  const [rec, setRec] = useState(false);
  const rows = db.ep.filter((t) => t.at >= periodFrom(p) && (!type || t.type === type)).sort((a, b) => b.at - a.at);
  const live = rows.filter((t) => !t.cancelled);
  const dep = live.filter((t) => t.type === 'deposit'), wd = live.filter((t) => t.type === 'withdraw');
  const cashIn = dep.reduce((a, t) => a + t.amount + t.charge, 0) + wd.reduce((a, t) => a + t.charge, 0);
  const cashOut = wd.reduce((a, t) => a + t.amount, 0);
  return (
    <div className="page">
      <Header title="EasyPaisa" ur="ایزی پیسہ" onBack={back} right={<button className="icon-btn" onClick={() => go('add', { preset: 'ep' })}><Plus size={22} /></button>} />
      <div className="pad-x stack">
        <Card className="ep-hero">
          <small>EasyPaisa balance (system)</small>
          <b>{fmt(balances(db).easypaisa)}</b>
          <button className="btn ghost sm" onClick={() => setRec(true)}><Scale size={16} /> Check with real balance</button>
        </Card>
        <div className="row gap">
          <Select value={p} onChange={setP} options={PERIODS} />
          <Select value={type} onChange={setType} options={[{ value: '', label: 'Both' }, { value: 'deposit', label: 'Deposits' }, { value: 'withdraw', label: 'Withdrawals' }]} />
        </div>
        <div className="stats">
          <div className="stat static"><b>{dep.length}</b><small>Deposits · {fmt(dep.reduce((a, t) => a + t.amount, 0))}</small></div>
          <div className="stat static"><b>{wd.length}</b><small>Withdrawals · {fmt(wd.reduce((a, t) => a + t.amount, 0))}</small></div>
          <div className="stat static"><b className="green-t">{fmt(cashIn)}</b><small>Cash received</small></div>
          <div className="stat static"><b className="red-t">{fmt(cashOut)}</b><small>Cash paid</small></div>
          {me.role === 'owner' && <div className="stat static wide"><b>{fmt(live.reduce((a, t) => a + t.charge, 0))}</b><small>Service charges earned</small></div>}
        </div>
        {rows.length === 0 ? <Empty icon={Wallet} text="No EasyPaisa entries" /> : rows.map((t) => {
          const c = db.customers.find((x) => x.id === t.customerId);
          return (
            <Card key={t.id} className={t.cancelled ? 'cancelled' : ''} onClick={() => go('customer', { id: t.customerId })}>
              <div className="row between"><b className={t.type === 'deposit' ? 'blue-t' : 'ep-t'}>{t.type === 'deposit' ? '↑ Deposit' : '↓ Withdraw'}</b><b>{fmt(t.amount)}</b></div>
              <div className="row between"><small className="muted">{t.account} · {custName(c)}</small><small>fee {fmt(t.charge)}</small></div>
              <div className="row between"><small className="muted">{fmtDT(t.at)} · by {userName(db, t.by)}</small>{t.cancelled && <Badge tone="red">Cancelled</Badge>}</div>
            </Card>
          );
        })}
      </div>
      <ReconcileSheet open={rec} onClose={() => setRec(false)} />
    </div>
  );
}

function ReconcileSheet({ open, onClose }) {
  const { db } = useStore();
  const [actual, setActual] = useState('');
  const sys = balances(db).easypaisa;
  const diff = num(actual) - sys;
  return (
    <Sheet open={open} onClose={onClose} title="EasyPaisa check (milaan)">
      <p className="muted">Open your EasyPaisa app, see the real balance and type it here.</p>
      <div className="row between line"><span>System balance</span><b>{fmt(sys)}</b></div>
      <Field label="Real balance in EasyPaisa app"><MoneyInput value={actual} onChange={setActual} autoFocus /></Field>
      {actual !== '' && (
        <div className={`alert ${diff === 0 ? 'ok' : 'warn'}`}>
          {diff === 0 ? 'Perfect match ✓ Hisaab theek hai' : `Difference: ${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))}. ${diff > 0 ? 'More money than recorded.' : 'Less money than recorded — check entries.'}`}
        </div>
      )}
    </Sheet>
  );
}
