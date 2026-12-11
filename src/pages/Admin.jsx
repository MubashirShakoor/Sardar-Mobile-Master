import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ShoppingBag, Wrench, Wallet, Receipt, Banknote, Package, Truck, UserCog, Lock, User, Settings, History, LogOut, ChevronRight, Plus, Pencil, ShieldCheck, KeyRound, Download, Upload, RotateCcw, Trash2, TrendingUp, TrendingDown, Unlock } from 'lucide-react';
import { useStore, fmt, num, fmtDT, fmtDate, startOfDay, DAY, userName } from '../store.jsx';
import { Header, Card, Section, Badge, Empty, Field, Input, MoneyInput, Select, Seg, Sheet, Toggle, useUI, Bi } from '../ui.jsx';
import { useNav } from '../nav.js';

/* =================================== more =================================== */

export function MorePage() {
  const { me, logout } = useStore();
  const { go } = useNav();
  const { confirm } = useUI();
  const owner = me.role === 'owner';
  const tiles = [
    { k: 'sales', en: 'Sales', ur: 'فروخت', icon: ShoppingBag, tone: 'sale' },
    { k: 'repairs', en: 'Repairs', ur: 'مرمت', icon: Wrench, tone: 'repair' },
    { k: 'easypaisa', en: 'EasyPaisa', ur: 'ایزی پیسہ', icon: Wallet, tone: 'ep' },
    { k: 'expenses', en: 'Expenses', ur: 'اخراجات', icon: Receipt, tone: 'exp' },
    { k: 'cash', en: 'Cash & Accounts', ur: 'نقد / اکاؤنٹ', icon: Banknote, tone: 'green' },
    { k: 'inventory', en: 'Stock', ur: 'اسٹاک', icon: Package, tone: 'blue' },
    owner && { k: 'suppliers', en: 'Suppliers', ur: 'سپلائر', icon: Truck, tone: 'amber' },
    owner && { k: 'employees', en: 'Employees', ur: 'ملازمین', icon: UserCog, tone: 'violet' },
    owner && { k: 'reports', en: 'Reports', ur: 'رپورٹ', icon: Lock, tone: 'dark' },
    owner && { k: 'activity', en: 'Activity log', ur: 'ریکارڈ', icon: History, tone: 'gray' },
  ].filter(Boolean);
  const out = async () => { if (await confirm({ title: 'Log out?', okText: 'Log out' })) logout(); };
  return (
    <div className="page">
      <Header title="More" ur="مزید" />
      <div className="pad-x stack">
        <Card className="me-card" onClick={() => go('profile')}>
          <span className="avatar">{me.name[0]}</span>
          <div className="grow"><b>{me.name}</b><small>{owner ? 'Owner · full access' : `Worker${me.title ? ' · ' + me.title : ''}`}</small></div>
          <ChevronRight size={20} />
        </Card>
        <div className="tiles">
          {tiles.map((t) => (
            <button key={t.k} className={`tile ${t.tone}`} onClick={() => go(t.k)}>
              <span className="qi"><t.icon size={24} /></span>
              <Bi en={t.en} ur={t.ur} />
            </button>
          ))}
        </div>
        <div className="list">
          <button className="list-item" onClick={() => go('profile')}><span className="li-icon"><User size={20} /></span><span className="li-main"><b>My profile & password</b></span><ChevronRight size={18} /></button>
          {owner && <button className="list-item" onClick={() => go('settings')}><span className="li-icon"><Settings size={20} /></span><span className="li-main"><b>Settings & backup</b></span><ChevronRight size={18} /></button>}
          <button className="list-item" onClick={out}><span className="li-icon red"><LogOut size={20} /></span><span className="li-main"><b className="red-t">Log out</b></span></button>
        </div>
        {!owner && <p className="muted center-t sm-t"><ShieldCheck size={14} /> Reports, employees and settings are for the owner only.</p>}
      </div>
    </div>
  );
}

/* ================================= employees ================================= */

export function EmployeesPage() {
  const { db, act } = useStore();
  const { back } = useNav();
  const { attempt, confirm } = useUI();
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(null);
  const toggle = async (u) => {
    if (await confirm({ title: u.active ? `Block ${u.name}?` : `Activate ${u.name}?`, message: u.active ? 'They will not be able to log in. Their old records stay.' : '', danger: u.active, okText: u.active ? 'Block' : 'Activate' }))
      attempt(() => act('toggleUser', u.id), u.active ? 'Account blocked' : 'Account active');
  };
  return (
    <div className="page">
      <Header title="Employees" ur="ملازمین" onBack={back} right={<button className="icon-btn" onClick={() => setEdit({})}><Plus size={22} /></button>} />
      <div className="pad-x stack">
        <button className="btn primary block" onClick={() => setEdit({})}><Plus size={20} /> Add employee</button>
        {db.users.map((u) => {
          const custs = db.customers.filter((c) => c.by === u.id).length;
          return (
            <Card key={u.id} className={!u.active ? 'cancelled' : ''}>
              <div className="row gap center-v">
                <span className="avatar sm">{u.name[0]}</span>
                <div className="grow"><b>{u.name}</b><small className="block muted">@{u.username} · {u.phone}</small></div>
                <Badge tone={u.role === 'owner' ? 'violet' : u.active ? 'green' : 'red'}>{u.role === 'owner' ? 'Owner' : u.active ? (u.title || 'Worker') : 'Blocked'}</Badge>
              </div>
              <small className="muted">{custs} customers added</small>
              <div className="row gap">
                <button className="btn ghost sm grow" onClick={() => setView(u)}><History size={16} /> Activity</button>
                <button className="btn ghost sm grow" onClick={() => setEdit(u)}><Pencil size={16} /> Edit</button>
                {u.role !== 'owner' && <button className={`btn ghost sm grow ${u.active ? 'danger-t' : ''}`} onClick={() => toggle(u)}>{u.active ? 'Block' : 'Activate'}</button>}
              </div>
            </Card>
          );
        })}
      </div>
      <UserSheet u={edit} onClose={() => setEdit(null)} />
      <Sheet open={!!view} onClose={() => setView(null)} title={`${view?.name} – activity`}>
        <div className="list">
          {db.activity.filter((a) => a.userId === view?.id).slice(0, 80).map((a) => (
            <div key={a.id} className="list-item static"><span className="li-main"><b>{a.text}</b><small>{fmtDT(a.at)}</small></span></div>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

function UserSheet({ u, onClose }) {
  const { act } = useStore();
  const { attempt } = useUI();
  const [f, setF] = useState({});
  useEffect(() => { if (u) setF({ name: '', phone: '', username: '', title: '', ...u, password: '' }); }, [u]);
  if (!u) return null;
  const save = () => {
    if (!f.name.trim() || !f.username.trim()) return attempt(() => { throw new Error('Name and login ID are required'); });
    if (attempt(() => act('saveUser', f), u.id ? 'Employee updated' : 'Employee account created ✓')) onClose();
  };
  const s = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Sheet open onClose={onClose} title={u.id ? 'Edit employee' : 'New employee'} footer={<button className="btn primary big block" onClick={save}>Save</button>}>
      <Field label="Full name" ur="نام"><Input value={f.name} onChange={s('name')} /></Field>
      <Field label="Phone" ur="فون"><Input inputMode="tel" value={f.phone} onChange={s('phone')} /></Field>
      <Field label="Job" hint="e.g. Salesman, Technician"><Input value={f.title} onChange={s('title')} /></Field>
      <Field label="Login ID" hint="Small letters, no spaces"><Input autoCapitalize="none" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value.replace(/\s/g, '').toLowerCase() })} /></Field>
      <Field label={u.id ? 'New password' : 'Password'} hint={u.id ? 'Leave empty to keep the old password' : 'At least 4 characters'}><Input type="password" value={f.password} onChange={s('password')} /></Field>
    </Sheet>
  );
}

/* ================================== reports ================================== */

const PER = {
  day: { label: 'Daily', start: (o) => startOfDay() - o * DAY, end: (o) => startOfDay() - o * DAY + DAY, name: (s) => fmtDate(s) },
  week: { label: 'Weekly', start: (o) => startOfDay() - 6 * DAY - o * 7 * DAY, end: (o) => startOfDay() + DAY - o * 7 * DAY, name: (s, e) => `${fmtDate(s).slice(0, -5)} – ${fmtDate(e - 1).slice(0, -5)}` },
  month: { label: 'Monthly', start: (o) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - o, 1).getTime(); }, end: (o) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - o + 1, 1).getTime(); }, name: (s) => new Date(s).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) },
  year: { label: 'Yearly', start: (o) => new Date(new Date().getFullYear() - o, 0, 1).getTime(), end: (o) => new Date(new Date().getFullYear() - o + 1, 0, 1).getTime(), name: (s) => String(new Date(s).getFullYear()) },
};

function calc(db, s, e) {
  const inR = (x) => x.at >= s && x.at < e && !x.cancelled;
  const sales = db.sales.filter(inR), repairs = db.repairs.filter(inR), ep = db.ep.filter(inR), exps = db.expenses.filter(inR), purch = db.purchases.filter(inR);
  const r = {};
  r.salesAmt = sales.reduce((a, x) => a + x.total, 0);
  r.salesCost = sales.reduce((a, x) => a + x.items.reduce((b, i) => b + i.qty * i.cost, 0), 0);
  r.itemsSold = sales.reduce((a, x) => a + x.items.reduce((b, i) => b + i.qty, 0), 0);
  r.repairAmt = repairs.reduce((a, x) => a + x.charges, 0);
  r.partsCost = repairs.reduce((a, x) => a + x.parts.reduce((b, p) => b + p.cost, 0), 0);
  r.repairsDone = db.repairs.filter((x) => !x.cancelled && x.times.delivered >= s && x.times.delivered < e).length;
  r.epFees = ep.reduce((a, x) => a + x.charge, 0);
  r.epCount = ep.length;
  r.epVolume = ep.reduce((a, x) => a + x.amount, 0);
  r.expenses = exps.reduce((a, x) => a + x.amount, 0);
  r.purchases = purch.reduce((a, x) => a + x.total, 0);
  r.income = r.salesAmt + r.repairAmt + r.epFees;
  r.gross = r.salesAmt - r.salesCost + r.repairAmt - r.partsCost + r.epFees;
  r.net = r.gross - r.expenses;
  const led = db.ledger.filter((l) => l.at >= s && l.at < e);
  r.cashIn = led.filter((l) => l.account === 'cash' && l.amount > 0).reduce((a, l) => a + l.amount, 0);
  r.cashOut = led.filter((l) => l.account === 'cash' && l.amount < 0).reduce((a, l) => a - l.amount, 0);
  r.accTx = led.filter((l) => l.account !== 'cash').length;
  r.accIn = led.filter((l) => l.account !== 'cash' && l.amount > 0).reduce((a, l) => a + l.amount, 0);
  r.accOut = led.filter((l) => l.account !== 'cash' && l.amount < 0).reduce((a, l) => a - l.amount, 0);
  const emp = {};
  db.users.forEach((u) => { emp[u.id] = { name: u.name, customers: 0, sales: 0, repairs: 0, ep: 0 }; });
  db.customers.filter((c) => c.at >= s && c.at < e && emp[c.by]).forEach((c) => emp[c.by].customers++);
  sales.forEach((x) => emp[x.by] && (emp[x.by].sales += x.total));
  repairs.forEach((x) => { const t = x.technicianId || x.by; if (emp[t]) emp[t].repairs++; });
  ep.forEach((x) => emp[x.by] && emp[x.by].ep++);
  r.emp = Object.values(emp);
  const prod = {};
  sales.forEach((x) => x.items.forEach((i) => { const p = (prod[i.productId] ||= { name: i.name, qty: 0, amt: 0, profit: 0 }); p.qty += i.qty; p.amt += i.qty * i.price; p.profit += i.qty * (i.price - i.cost); }));
  r.products = Object.values(prod).sort((a, b) => b.amt - a.amt);
  return r;
}

function buckets(per, s, e) {
  const out = [];
  if (per === 'day') { for (let h = 8; h < 24; h += 2) out.push({ s: s + h * 3600e3, e: s + (h + 2) * 3600e3, l: `${h > 12 ? h - 12 : h}${h >= 12 ? 'p' : 'a'}` }); out[0].s = s; out[out.length - 1].e = e; }
  else if (per === 'year') { for (let m = 0; m < 12; m++) { const d = new Date(s); out.push({ s: new Date(d.getFullYear(), m, 1).getTime(), e: new Date(d.getFullYear(), m + 1, 1).getTime(), l: new Date(d.getFullYear(), m, 1).toLocaleDateString('en-GB', { month: 'narrow' }) }); } }
  else for (let t = s; t < e; t += DAY) out.push({ s: t, e: t + DAY, l: String(new Date(t).getDate()) });
  return out;
}

export function ReportsPage() {
  const { db, me, verifyOwner } = useStore();
  const { back } = useNav();
  const [unlocked, setUnlocked] = useState(false);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [per, setPer] = useState('month');
  const [off, setOff] = useState(0);
  const [tip, setTip] = useState(null);

  if (me.role !== 'owner') return null;
  if (!unlocked) {
    const unlock = (e) => { e.preventDefault(); if (verifyOwner(pw)) { setUnlocked(true); setPw(''); } else setErr('Wrong password. Ghalat password.'); };
    return (
      <div className="page">
        <Header title="Reports" ur="رپورٹ" onBack={back} />
        <form className="center-screen" onSubmit={unlock}>
          <div className="lock-circle"><Lock size={36} /></div>
          <h2>Enter owner password</h2>
          <p className="muted">Profit, loss and revenue are protected. Password is asked every time.</p>
          <input className="input pin" type="password" autoFocus value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); }} placeholder="Password" />
          {err && <div className="alert err">{err}</div>}
          <button className="btn primary big block" disabled={!pw}><Unlock size={20} /> Unlock reports</button>
        </form>
      </div>
    );
  }

  const P = PER[per];
  const s = P.start(off), e = P.end(off);
  const r = calc(db, s, e);
  const bk = buckets(per, s, e).map((b) => ({ ...b, v: calc(db, b.s, b.e).income }));
  const max = Math.max(1, ...bk.map((b) => b.v));
  const prof = r.net >= 0;

  return (
    <div className="page">
      <Header title="Reports" ur="رپورٹ" onBack={back} right={<button className="icon-btn" onClick={() => setUnlocked(false)} aria-label="Lock"><Lock size={20} /></button>} />
      <div className="pad-x stack">
        <Seg value={per} onChange={(v) => { setPer(v); setOff(0); }} options={Object.entries(PER).map(([k, v]) => ({ value: k, label: v.label }))} />
        <div className="period-nav">
          <button className="icon-btn" onClick={() => setOff(off + 1)} aria-label="Previous">‹</button>
          <b>{P.name(s, e)}</b>
          <button className="icon-btn" onClick={() => setOff(Math.max(0, off - 1))} disabled={off === 0} aria-label="Next">›</button>
        </div>

        <Card className={`pl-hero ${prof ? 'profit' : 'loss'}`}>
          <small>{prof ? 'Net profit · خالص منافع' : 'Net loss · نقصان'}</small>
          <b>{prof ? <TrendingUp size={26} /> : <TrendingDown size={26} />} {fmt(Math.abs(r.net))}</b>
          <div className="row between"><span>Income {fmt(r.income)}</span><span>Expenses {fmt(r.expenses)}</span></div>
        </Card>

        <Card>
          <div className="chart-head"><b>Income</b><small className="muted">{tip ? `${tip.l}: ${fmt(tip.v)}` : 'Tap a bar to see amount'}</small></div>
          <div className="bars" role="img" aria-label="Income chart">
            {bk.map((b, i) => (
              <button key={i} className={`bar ${tip?.i === i ? 'on' : ''}`} onClick={() => setTip({ ...b, i })} title={`${b.l}: ${fmt(b.v)}`}>
                <i style={{ height: b.v > 0 ? `max(3px, ${(b.v / max) * 100}%)` : 0 }} />
                <small>{bk.length > 16 ? (i % 5 === 0 || i === bk.length - 1 ? b.l : '') : b.l}</small>
              </button>
            ))}
          </div>
        </Card>

        <Section title="Profit & Loss" ur="منافع و نقصان">
          <Card className="pl-table">
            <Row l="Accessories sales" v={r.salesAmt} />
            <Row l="  − Cost of items sold" v={-r.salesCost} muted />
            <Row l="Repair income" v={r.repairAmt} />
            <Row l="  − Parts used" v={-r.partsCost} muted />
            <Row l="EasyPaisa service charges" v={r.epFees} />
            <Row l="Gross profit" v={r.gross} strong />
            <Row l="  − Expenses" v={-r.expenses} muted />
            <Row l={prof ? 'Net profit' : 'Net loss'} v={r.net} strong tone />
            <div className="divider" />
            <Row l="Stock bought from suppliers" v={r.purchases} muted />
          </Card>
        </Section>

        <Section title="Business summary" ur="خلاصہ">
          <div className="stats">
            <div className="stat static"><b>{r.itemsSold}</b><small>Accessories sold</small></div>
            <div className="stat static"><b>{r.repairsDone}</b><small>Repairs delivered</small></div>
            <div className="stat static"><b>{r.epCount}</b><small>EasyPaisa txns · {fmt(r.epVolume)}</small></div>
            <div className="stat static"><b>{r.accTx}</b><small>Account txns</small></div>
            <div className="stat static"><b className="green-t">{fmt(r.cashIn)}</b><small>Cash received</small></div>
            <div className="stat static"><b className="red-t">{fmt(r.cashOut)}</b><small>Cash paid</small></div>
            <div className="stat static"><b className="green-t">{fmt(r.accIn)}</b><small>Into accounts</small></div>
            <div className="stat static"><b className="red-t">{fmt(r.accOut)}</b><small>Out of accounts</small></div>
          </div>
        </Section>

        <Section title="Employee performance" ur="ملازمین">
          <Card className="table-card">
            <table>
              <thead><tr><th>Name</th><th>Cust.</th><th>Sales</th><th>Repairs</th><th>EP</th></tr></thead>
              <tbody>{r.emp.map((x) => <tr key={x.name}><td>{x.name.split(' ')[0]}</td><td>{x.customers}</td><td>{fmt(x.sales).replace('Rs ', '')}</td><td>{x.repairs}</td><td>{x.ep}</td></tr>)}</tbody>
            </table>
          </Card>
        </Section>

        <Section title="Product-wise sales" ur="اشیاء">
          {r.products.length === 0 ? <p className="muted">No sales in this period.</p> : (
            <Card className="table-card">
              <table>
                <thead><tr><th>Product</th><th>Qty</th><th>Sale</th><th>Profit</th></tr></thead>
                <tbody>{r.products.map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.qty}</td><td>{fmt(p.amt).replace('Rs ', '')}</td><td className="green-t">{fmt(p.profit).replace('Rs ', '')}</td></tr>)}</tbody>
              </table>
            </Card>
          )}
        </Section>
      </div>
    </div>
  );
}

const Row = ({ l, v, strong, muted, tone }) => (
  <div className={`pl-row ${strong ? 'strong' : ''} ${muted ? 'muted' : ''}`}>
    <span>{l.trim()}</span>
    <b className={tone ? (v >= 0 ? 'green-t' : 'red-t') : ''}>{v < 0 ? '− ' : ''}{fmt(Math.abs(v))}</b>
  </div>
);

/* ================================== profile ================================== */

export function ProfilePage() {
  const { db, me, act } = useStore();
  const { back } = useNav();
  const { attempt } = useUI();
  const [f, setF] = useState({ name: me.name, phone: me.phone });
  const [pw, setPw] = useState({ cur: '', next: '', again: '' });
  const changePw = () => {
    if (pw.next !== pw.again) return attempt(() => { throw new Error('New passwords do not match'); });
    if (attempt(() => act('changePassword', pw.cur, pw.next), 'Password changed ✓')) setPw({ cur: '', next: '', again: '' });
  };
  const mine = db.activity.filter((a) => a.userId === me.id).slice(0, 15);
  return (
    <div className="page">
      <Header title="My profile" ur="پروفائل" onBack={back} />
      <div className="pad-x stack">
        <Card className="center-t">
          <span className="avatar lg">{me.name[0]}</span>
          <h2>{me.name}</h2>
          <Badge tone={me.role === 'owner' ? 'violet' : 'green'}>{me.role === 'owner' ? 'Owner' : 'Worker'}</Badge>
          <small className="muted block">Login ID: @{me.username}</small>
        </Card>
        <Section title="My details">
          <Card>
            <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Phone"><Input inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <button className="btn primary block" onClick={() => attempt(() => act('updateProfile', f), 'Profile saved ✓')}>Save details</button>
          </Card>
        </Section>
        <Section title="Change password" ur="پاس ورڈ">
          <Card>
            <Field label="Current password"><Input type="password" value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} /></Field>
            <Field label="New password"><Input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
            <Field label="New password again"><Input type="password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} /></Field>
            <button className="btn primary block" disabled={!pw.cur || !pw.next} onClick={changePw}><KeyRound size={18} /> Change password</button>
          </Card>
        </Section>
        <Section title="My recent activity">
          <div className="list">{mine.map((a) => <div key={a.id} className="list-item static"><span className="li-main"><b>{a.text}</b><small>{fmtDT(a.at)}</small></span></div>)}</div>
        </Section>
      </div>
    </div>
  );
}

/* ================================== settings ================================= */

function ListEditor({ label, items, onChange }) {
  const [v, setV] = useState('');
  return (
    <Field label={label}>
      <div className="chips">
        {items.map((x) => <span key={x} className="chip static">{x}<button onClick={() => onChange(items.filter((i) => i !== x))} aria-label={`Remove ${x}`}>×</button></span>)}
      </div>
      <div className="row gap"><Input value={v} onChange={(e) => setV(e.target.value)} placeholder="Add new…" /><button className="btn ghost" onClick={() => { if (v.trim() && !items.includes(v.trim())) onChange([...items, v.trim()]); setV(''); }}><Plus size={18} /></button></div>
    </Field>
  );
}

export function SettingsPage() {
  const { db, act, backups, backupNow, restore, resetDemo } = useStore();
  const { back } = useNav();
  const { attempt, confirm, notify } = useUI();
  const st = db.settings;
  const [shop, setShop] = useState({ shopName: st.shopName, phone: st.phone, address: st.address });
  const [open, setOpen] = useState({ ...st.opening });
  const fileRef = useRef();
  const save = (patch, msg = 'Settings saved ✓') => attempt(() => act('saveSettings', patch), msg);
  const list = backups();

  const download = () => {
    const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sardarji-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    notify('Backup file downloaded');
  };
  const copyBackup = async () => { try { await navigator.clipboard.writeText(JSON.stringify(db)); notify('Backup copied – paste it in a safe place'); } catch { notify('Could not copy', 'err'); } };
  const upload = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = async () => {
      try {
        const data = JSON.parse(rd.result);
        if (await confirm({ title: 'Restore this backup?', message: 'All current data on this phone will be replaced.', danger: true, okText: 'Restore' })) attempt(() => restore(data), 'Data restored ✓');
      } catch { notify('This is not a valid backup file', 'err'); }
    };
    rd.readAsText(f);
    e.target.value = '';
  };

  return (
    <div className="page">
      <Header title="Settings" ur="ترتیبات" onBack={back} />
      <div className="pad-x stack">
        <Section title="Shop details" ur="دکان">
          <Card>
            <Field label="Shop name"><Input value={shop.shopName} onChange={(e) => setShop({ ...shop, shopName: e.target.value })} /></Field>
            <Field label="Phone"><Input value={shop.phone} onChange={(e) => setShop({ ...shop, phone: e.target.value })} /></Field>
            <Field label="Address"><Input value={shop.address} onChange={(e) => setShop({ ...shop, address: e.target.value })} /></Field>
            <button className="btn primary block" onClick={() => save(shop)}>Save shop details</button>
          </Card>
        </Section>

        <Section title="Language" ur="زبان">
          <Card><Seg value={st.lang} onChange={(v) => save({ lang: v }, 'Language changed')} options={[{ value: 'en', label: 'English' }, { value: 'both', label: 'English + اردو' }]} /></Card>
        </Section>

        <Section title="Work types on + screen" ur="کام کی اقسام">
          <Card>
            <Toggle checked={st.ops.sale} onChange={(v) => save({ ops: { ...st.ops, sale: v } })} label="Accessories sales" />
            <Toggle checked={st.ops.repair} onChange={(v) => save({ ops: { ...st.ops, repair: v } })} label="Mobile repairs" />
            <Toggle checked={st.ops.ep} onChange={(v) => save({ ops: { ...st.ops, ep: v } })} label="EasyPaisa" />
          </Card>
        </Section>

        <Section title="Categories & options">
          <Card>
            <ListEditor label="Product categories" items={st.productCategories} onChange={(v) => save({ productCategories: v })} />
            <ListEditor label="Expense categories" items={st.expenseCategories} onChange={(v) => save({ expenseCategories: v })} />
            <ListEditor label="Common repair problems" items={st.repairProblems} onChange={(v) => save({ repairProblems: v })} />
            <ListEditor label="Quick requirement buttons" items={st.requirementChips} onChange={(v) => save({ requirementChips: v })} />
          </Card>
        </Section>

        <Section title="EasyPaisa service charges" ur="فیس">
          <Card>
            <p className="muted sm-t">Fee is filled automatically from this list. Above the last limit, 1% is used.</p>
            {st.epRates.map((r, i) => (
              <div key={i} className="row gap center-v rate-row">
                <span className="sm-t">Up to</span><MoneyInput value={r.upto} onChange={(v) => save({ epRates: st.epRates.map((x, j) => (j === i ? { ...x, upto: num(v) } : x)) }, '')} />
                <span className="sm-t">fee</span><MoneyInput value={r.fee} onChange={(v) => save({ epRates: st.epRates.map((x, j) => (j === i ? { ...x, fee: num(v) } : x)) }, '')} />
                <button className="icon-btn sm" onClick={() => save({ epRates: st.epRates.filter((_, j) => j !== i) })}><Trash2 size={16} /></button>
              </div>
            ))}
            <button className="btn ghost block" onClick={() => save({ epRates: [...st.epRates, { upto: (st.epRates.at(-1)?.upto || 0) * 2 || 1000, fee: 0 }] })}><Plus size={18} /> Add limit</button>
          </Card>
        </Section>

        <Section title="Opening balances" ur="ابتدائی رقم">
          <Card>
            <div className="grid3">
              <Field label="Cash"><MoneyInput value={open.cash} onChange={(v) => setOpen({ ...open, cash: v })} /></Field>
              <Field label="EasyPaisa"><MoneyInput value={open.easypaisa} onChange={(v) => setOpen({ ...open, easypaisa: v })} /></Field>
              <Field label="Bank"><MoneyInput value={open.bank} onChange={(v) => setOpen({ ...open, bank: v })} /></Field>
            </div>
            <button className="btn primary block" onClick={() => save({ opening: { cash: num(open.cash), easypaisa: num(open.easypaisa), bank: num(open.bank) } })}>Save opening balances</button>
          </Card>
        </Section>

        <Section title="Alerts">
          <Card><Toggle checked={st.lowStockAlert} onChange={(v) => save({ lowStockAlert: v })} label="Low stock warning" sub="Show on home screen" /></Card>
        </Section>

        <Section title="Backup & restore" ur="بیک اپ">
          <Card>
            <Toggle checked={st.autoBackup} onChange={(v) => save({ autoBackup: v })} label="Automatic daily backup" sub="Keeps last 7 days on this phone" />
            <div className="row gap">
              <button className="btn ghost grow" onClick={download}><Download size={18} /> Download</button>
              <button className="btn ghost grow" onClick={() => fileRef.current.click()}><Upload size={18} /> Restore file</button>
              <input ref={fileRef} type="file" accept="application/json" hidden onChange={upload} />
            </div>
            <div className="row gap"><button className="btn ghost grow" onClick={() => { backupNow(); notify('Backup saved on phone'); }}>Backup now</button><button className="btn ghost grow" onClick={copyBackup}>Copy backup</button></div>
            {list.length > 0 && <small className="muted block">Saved backups:</small>}
            {list.map((b) => (
              <div key={b.at} className="row between line">
                <span className="sm-t">{fmtDT(b.at)}</span>
                <button className="link" onClick={async () => { if (await confirm({ title: 'Restore this backup?', message: `Data will go back to ${fmtDT(b.at)}.`, danger: true, okText: 'Restore' })) attempt(() => restore(b.data), 'Data restored ✓'); }}><RotateCcw size={14} /> Restore</button>
              </div>
            ))}
          </Card>
        </Section>

        <Section title="Demo">
          <Card>
            <p className="muted sm-t">This preview keeps data only on this phone/browser. Reset to bring back the sample data.</p>
            <button className="btn ghost danger-t block" onClick={async () => { if (await confirm({ title: 'Reset all data?', message: 'Everything will be replaced with fresh sample data.', danger: true, okText: 'Reset' })) { resetDemo(); notify('Sample data loaded'); } }}>Reset demo data</button>
          </Card>
        </Section>
      </div>
    </div>
  );
}

/* ================================== activity ================================= */

export function ActivityPage() {
  const { db } = useStore();
  const { back } = useNav();
  const [who, setWho] = useState('');
  const rows = db.activity.filter((a) => !who || a.userId === who);
  return (
    <div className="page">
      <Header title="Activity log" ur="ریکارڈ" onBack={back} />
      <div className="pad-x stack">
        <Select value={who} onChange={setWho} options={[{ value: '', label: 'Everyone' }, ...db.users.map((u) => ({ value: u.id, label: u.name }))]} />
        <div className="list">
          {rows.slice(0, 200).map((a) => (
            <div key={a.id} className="list-item static">
              <span className="avatar sm">{userName(db, a.userId)[0]}</span>
              <span className="li-main"><b>{a.text}</b><small>{userName(db, a.userId)} · {fmtDT(a.at)}</small></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
