import React, { useEffect, useState } from 'react';
import { Receipt, Plus, ArrowLeftRight, ArrowDownLeft, ArrowUpRight, ClipboardCheck, PlusCircle, Ban } from 'lucide-react';
import { useStore, fmt, num, fmtDT, startOfDay, DAY, userName, accName, balances, ACCOUNTS } from '../store.jsx';
import { Header, Card, Section, Badge, Empty, Field, Input, MoneyInput, Select, Seg, Chips, Sheet, AccountPicker, Toggle, useUI, Bi } from '../ui.jsx';
import { useNav } from '../nav.js';
import { Balances } from './Home.jsx';

const PERIODS = [{ value: 'today', label: 'Today' }, { value: 'week', label: 'Last 7 days' }, { value: 'month', label: 'Last 30 days' }, { value: 'all', label: 'All time' }];
const from = (p) => (p === 'today' ? startOfDay() : p === 'week' ? startOfDay() - 6 * DAY : p === 'month' ? startOfDay() - 29 * DAY : 0);

/* ================================= expenses ================================= */

export function ExpensesPage({ openAdd }) {
  const { db, me, act } = useStore();
  const { back } = useNav();
  const { attempt, confirm } = useUI();
  const [p, setP] = useState('month');
  const [cat, setCat] = useState('');
  const [add, setAdd] = useState(!!openAdd);
  const rows = db.expenses.filter((e) => e.at >= from(p) && (!cat || e.category === cat)).sort((a, b) => b.at - a.at);
  const live = rows.filter((e) => !e.cancelled);
  const byCat = {};
  live.forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
  const total = live.reduce((a, e) => a + e.amount, 0);
  const cancel = async (e) => {
    if (await confirm({ title: 'Cancel this expense?', message: 'Money will go back to ' + accName(e.method) + '. It stays in history.', danger: true, okText: 'Cancel it' }))
      attempt(() => act('cancel', 'expense', e.id, 'Wrong entry'), 'Expense cancelled');
  };
  return (
    <div className="page">
      <Header title="Expenses" ur="اخراجات" onBack={back} right={<button className="icon-btn" onClick={() => setAdd(true)}><Plus size={22} /></button>} />
      <div className="pad-x stack">
        <div className="row gap">
          <Select value={p} onChange={setP} options={PERIODS} />
          <Select value={cat} onChange={setCat} options={[{ value: '', label: 'All categories' }, ...db.settings.expenseCategories]} />
        </div>
        <Card className="ep-hero red"><small>Total expenses</small><b>{fmt(total)}</b>
          <div className="cat-bars">{Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
            <div key={k} className="cat-bar"><span>{k}</span><div><i style={{ width: `${(v / total) * 100}%` }} /></div><b>{fmt(v)}</b></div>
          ))}</div>
        </Card>
        <button className="btn primary block big" onClick={() => setAdd(true)}><Plus size={22} /> Add expense</button>
        {rows.length === 0 ? <Empty icon={Receipt} text="No expenses" /> : (
          <div className="list">
            {rows.map((e) => (
              <div key={e.id} className={`list-item static ${e.cancelled ? 'cancelled' : ''}`}>
                <span className="li-icon red"><Receipt size={18} /></span>
                <span className="li-main"><b>{e.title}</b><small>{e.category} · {accName(e.method)} · {userName(db, e.by)} · {fmtDT(e.at)}</small>{e.note && <small>{e.note}</small>}</span>
                <span className="li-end"><b className="red-t">{fmt(e.amount)}</b>{e.cancelled ? <Badge tone="red">Cancelled</Badge> : me.role === 'owner' && <button className="link red-t" onClick={() => cancel(e)}><Ban size={14} /></button>}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <ExpenseSheet open={add} onClose={() => setAdd(false)} />
    </div>
  );
}

function ExpenseSheet({ open, onClose }) {
  const { db, act } = useStore();
  const { attempt } = useUI();
  const blank = { category: db.settings.expenseCategories[0], title: '', amount: '', method: 'cash', note: '' };
  const [f, setF] = useState(blank);
  const save = () => { if (attempt(() => act('addExpense', f), 'Expense saved ✓')) { setF(blank); onClose(); } };
  return (
    <Sheet open={open} onClose={onClose} title="Add expense · خرچہ" footer={<button className="btn primary big block" onClick={save}>Save expense</button>}>
      <Field label="Category"><Chips options={db.settings.expenseCategories} active={f.category} onPick={(c) => setF({ ...f, category: c })} /></Field>
      <Field label="Amount" ur="رقم"><MoneyInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
      <Field label="Expense name" hint="Optional, e.g. Tea for shop"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={f.category} /></Field>
      <Field label="Paid from"><AccountPicker value={f.method} onChange={(m) => setF({ ...f, method: m })} /></Field>
      <Field label="Details" hint="Optional"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      <p className="muted sm-t">Date & time are saved automatically.</p>
    </Sheet>
  );
}

/* ============================== cash & accounts ============================== */

const TYPE_L = { customer_payment: 'Customer payment', ep_deposit: 'EasyPaisa deposit', ep_withdraw: 'EasyPaisa withdraw', expense: 'Expense', purchase: 'Supplier purchase', supplier_payment: 'Supplier payment', transfer: 'Transfer', money_in: 'Money in', money_out: 'Money out', reversal: 'Cancelled entry', closing_adjust: 'Closing adjustment' };

export function CashPage() {
  const { db, me } = useStore();
  const { back } = useNav();
  const [acc, setAcc] = useState('');
  const [p, setP] = useState('today');
  const [sheet, setSheet] = useState(null);
  const owner = me.role === 'owner';
  const rows = db.ledger.filter((l) => l.at >= from(p) && (!acc || l.account === acc)).sort((a, b) => b.at - a.at);
  const inn = rows.filter((l) => l.amount > 0).reduce((a, l) => a + l.amount, 0);
  const out = rows.filter((l) => l.amount < 0).reduce((a, l) => a - l.amount, 0);
  return (
    <div className="page">
      <Header title="Cash & Accounts" ur="نقد اور اکاؤنٹس" onBack={back} />
      <div className="pad-x stack">
        <div className="hero mini"><Balances /></div>
        <div className="action-row">
          <button className="act" onClick={() => setSheet('transfer')}><ArrowLeftRight size={22} /><span>Move money</span></button>
          <button className="act" onClick={() => setSheet('closing')}><ClipboardCheck size={22} /><span>Day closing</span></button>
          {owner && <button className="act" onClick={() => setSheet('manual')}><PlusCircle size={22} /><span>Money in/out</span></button>}
        </div>
        <div className="row gap">
          <Select value={p} onChange={setP} options={PERIODS} />
          <Select value={acc} onChange={setAcc} options={[{ value: '', label: 'All accounts' }, ...ACCOUNTS.map((a) => ({ value: a.id, label: a.en }))]} />
        </div>
        <div className="stats">
          <div className="stat static"><b className="green-t">{fmt(inn)}</b><small>Money in</small></div>
          <div className="stat static"><b className="red-t">{fmt(out)}</b><small>Money out</small></div>
        </div>
        <Section title="Transactions" ur="لین دین">
          {rows.length === 0 ? <p className="muted">No transactions.</p> : (
            <div className="list">
              {rows.slice(0, 150).map((l) => (
                <div key={l.id} className="list-item static">
                  <span className={`li-icon ${l.amount > 0 ? 'green' : 'red'}`}>{l.amount > 0 ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}</span>
                  <span className="li-main"><b>{TYPE_L[l.type] || l.type}</b><small>{l.note} · {accName(l.account)}</small><small>{userName(db, l.by)} · {fmtDT(l.at)}</small></span>
                  <b className={l.amount > 0 ? 'green-t' : 'red-t'}>{l.amount > 0 ? '+' : '−'}{fmt(Math.abs(l.amount)).replace('Rs ', '')}</b>
                </div>
              ))}
            </div>
          )}
        </Section>
        {db.closings.length > 0 && (
          <Section title="Day closings" ur="روزانہ حساب">
            {db.closings.slice(0, 10).map((c) => (
              <Card key={c.id}>
                <div className="row between"><b>{fmtDT(c.at)}</b><small className="muted">{userName(db, c.by)}</small></div>
                {ACCOUNTS.map((a) => (
                  <div key={a.id} className="row between line sm-t"><span>{a.en}: {fmt(c.actual[a.id])}</span><span className={c.diff[a.id] === 0 ? 'green-t' : 'red-t'}>{c.diff[a.id] === 0 ? '✓ match' : (c.diff[a.id] > 0 ? '+' : '−') + fmt(Math.abs(c.diff[a.id]))}</span></div>
                ))}
              </Card>
            ))}
          </Section>
        )}
      </div>
      <TransferSheet open={sheet === 'transfer'} onClose={() => setSheet(null)} />
      <ManualSheet open={sheet === 'manual'} onClose={() => setSheet(null)} />
      <ClosingSheet open={sheet === 'closing'} onClose={() => setSheet(null)} />
    </div>
  );
}

function TransferSheet({ open, onClose }) {
  const { act } = useStore();
  const { attempt } = useUI();
  const [f, setF] = useState({ from: 'cash', to: 'bank', amount: '', note: '' });
  const save = () => { if (attempt(() => act('transfer', f.from, f.to, f.amount, f.note), 'Money moved ✓')) { setF({ ...f, amount: '', note: '' }); onClose(); } };
  return (
    <Sheet open={open} onClose={onClose} title="Move money" footer={<button className="btn primary big block" onClick={save}>Move {fmt(f.amount)}</button>}>
      <p className="muted">Example: deposit shop cash into bank, or load EasyPaisa with cash.</p>
      <Field label="From"><AccountPicker value={f.from} onChange={(v) => setF({ ...f, from: v })} /></Field>
      <Field label="To"><AccountPicker value={f.to} onChange={(v) => setF({ ...f, to: v })} /></Field>
      <Field label="Amount"><MoneyInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
      <Field label="Note" hint="Optional"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
    </Sheet>
  );
}

function ManualSheet({ open, onClose }) {
  const { act } = useStore();
  const { attempt } = useUI();
  const [f, setF] = useState({ dir: 'in', account: 'cash', amount: '', note: '' });
  const save = () => {
    if (!num(f.amount) || !f.note.trim()) return attempt(() => { throw new Error('Enter amount and reason'); });
    if (attempt(() => act('manualEntry', f.account, num(f.amount) * (f.dir === 'in' ? 1 : -1), f.note), 'Saved ✓')) { setF({ ...f, amount: '', note: '' }); onClose(); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Money in / out" footer={<button className="btn primary big block" onClick={save}>Save</button>}>
      <Seg value={f.dir} onChange={(v) => setF({ ...f, dir: v })} options={[{ value: 'in', label: '+ Money in' }, { value: 'out', label: '− Money out' }]} />
      <Field label="Account"><AccountPicker value={f.account} onChange={(v) => setF({ ...f, account: v })} /></Field>
      <Field label="Amount"><MoneyInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
      <Field label="Reason" ur="وجہ"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. Owner added cash" /></Field>
    </Sheet>
  );
}

function ClosingSheet({ open, onClose }) {
  const { db, me, act } = useStore();
  const { attempt } = useUI();
  const b = balances(db);
  const [actual, setActual] = useState({});
  const [adjust, setAdjust] = useState(false);
  useEffect(() => { if (open) { setActual({}); setAdjust(false); } }, [open]);
  const save = () => { if (attempt(() => act('dailyClosing', Object.fromEntries(ACCOUNTS.map((a) => [a.id, actual[a.id] ?? b[a.id]])), adjust), 'Day closed ✓')) onClose(); };
  return (
    <Sheet open={open} onClose={onClose} title="Day closing · روزانہ حساب" footer={<button className="btn primary big block" onClick={save}>Save closing</button>}>
      <p className="muted">Count the real money and type it. The app shows the difference.</p>
      {ACCOUNTS.map((a) => {
        const v = actual[a.id] ?? String(Math.round(b[a.id]));
        const diff = num(v) - b[a.id];
        return (
          <div key={a.id} className="closing-row">
            <div className="row between"><b><Bi en={a.en} ur={a.ur} inline /></b><small className="muted">System: {fmt(b[a.id])}</small></div>
            <MoneyInput value={v} onChange={(x) => setActual({ ...actual, [a.id]: x })} />
            <small className={Math.round(diff) === 0 ? 'green-t' : 'red-t'}>{Math.round(diff) === 0 ? '✓ Matches' : `Difference ${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))}`}</small>
          </div>
        );
      })}
      {me.role === 'owner' && <Toggle checked={adjust} onChange={setAdjust} label="Fix the difference" sub="Make system balance equal to counted money" />}
    </Sheet>
  );
}
