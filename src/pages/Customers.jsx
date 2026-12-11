import React, { useEffect, useMemo, useState } from 'react';
import { Plus, ShoppingBag, Wrench, Wallet, Phone, Users, Check, Trash2, Pencil, Receipt, X, Share2, Printer, Ban, MessageCircle, ArrowDownLeft, ArrowUpRight, PackagePlus, Save, UserCircle } from 'lucide-react';
import { useStore, fmt, num, fmtDT, fmtDate, customerMoney, customerStatus, STATUS, REPAIR_STEPS, epFee, userName, startOfDay, DAY, accName } from '../store.jsx';
import { Header, Bi, Card, Section, Badge, Empty, Field, Input, MoneyInput, Select, Seg, Chips, Stepper, SearchBox, AccountPicker, Sheet, useUI } from '../ui.jsx';
import { useNav } from '../nav.js';

const OPS = [
  { id: 'sale', en: 'Accessories', ur: 'سامان کی فروخت', icon: ShoppingBag },
  { id: 'repair', en: 'Mobile Repair', ur: 'موبائل مرمت', icon: Wrench },
  { id: 'ep', en: 'EasyPaisa', ur: 'ایزی پیسہ', icon: Wallet },
];
export const custName = (c) => c?.name || (c?.phone ? c.phone : `Customer #${c?.no}`);

/* =============================== customer list =============================== */

export function CustomersPage() {
  const { db } = useStore();
  const { go } = useNav();
  const [q, setQ] = useState('');
  const [st, setSt] = useState('all');
  const [when, setWhen] = useState('all');
  const [op, setOp] = useState('');

  const rows = useMemo(() => {
    const from = when === 'today' ? startOfDay() : when === 'week' ? startOfDay() - 6 * DAY : 0;
    const s = q.trim().toLowerCase();
    return db.customers
      .filter((c) => !c.deleted && c.at >= from)
      .filter((c) => !op || c.ops?.[op])
      .filter((c) => !s || [c.name, c.phone, c.requirement, String(c.no)].some((x) => x?.toLowerCase().includes(s)) || db.repairs.some((r) => r.customerId === c.id && r.model.toLowerCase().includes(s)))
      .map((c) => ({ c, st: customerStatus(db, c.id), m: customerMoney(db, c.id) }))
      .filter((x) => st === 'all' || x.st === st)
      .sort((a, b) => b.c.at - a.c.at);
  }, [db, q, st, when, op]);

  return (
    <div className="page">
      <Header title="Customers" ur="گاہک" sub={`${rows.length} found`} />
      <div className="sticky-tools">
        <SearchBox value={q} onChange={setQ} placeholder="Name, phone, mobile model…" />
        <div className="chips scroll">
          {[['all', 'All'], ['pending', 'Pending'], ['in_progress', 'In progress'], ['ready', 'Ready'], ['due', 'Payment due'], ['completed', 'Completed']].map(([v, l]) => (
            <button key={v} className={`chip ${st === v ? 'on' : ''}`} onClick={() => setSt(v)}>{l}</button>
          ))}
        </div>
        <div className="row gap">
          <Select value={when} onChange={setWhen} options={[{ value: 'all', label: 'Any date' }, { value: 'today', label: 'Today' }, { value: 'week', label: 'Last 7 days' }]} />
          <Select value={op} onChange={setOp} options={[{ value: '', label: 'All work types' }, ...OPS.map((o) => ({ value: o.id, label: o.en }))]} />
        </div>
      </div>
      {rows.length === 0 ? <Empty icon={Users} text="No customers found" action={<button className="btn primary" onClick={() => go('add')}><Plus size={20} /> Add customer</button>} /> : (
        <div className="list pad-x">
          {rows.map(({ c, st, m }) => <CustomerRow key={c.id} c={c} st={st} m={m} onClick={() => go('customer', { id: c.id })} />)}
        </div>
      )}
    </div>
  );
}

function CustomerRow({ c, st, m, onClick }) {
  return (
    <button className="list-item" onClick={onClick}>
      <span className="avatar sm">{(c.name || '#')[0].toUpperCase()}</span>
      <span className="li-main">
        <b>{custName(c)}</b>
        <small>
          <span className="op-dots">{OPS.filter((o) => c.ops?.[o.id]).map((o) => <o.icon key={o.id} size={14} className={`op-${o.id}`} />)}</span>
          {fmtDT(c.at)}
        </small>
      </span>
      <span className="li-end">
        <Badge tone={STATUS[st].tone}>{STATUS[st].en}</Badge>
        {m.due > 0 && <small className="red-t">Due {fmt(m.due)}</small>}
      </span>
    </button>
  );
}

/* ============================== add customer (+) ============================= */

const blankDraft = (preset) => ({
  id: Math.random().toString(36).slice(2, 8), startedAt: Date.now(),
  name: '', phone: '', requirement: '',
  ops: { sale: preset === 'sale', repair: preset === 'repair', ep: preset === 'ep' },
  sale: { items: [], paid: '', paidTouched: false, method: 'cash' },
  repair: { model: '', problem: '', charges: '', advance: '', technicianId: '', method: 'cash' },
  ep: { type: 'deposit', account: '', amount: '', charge: '', chargeTouched: false },
});

function useDrafts(userId, preset) {
  const key = 'sjmm_drafts_' + userId;
  const [state, setState] = useState(() => {
    let s;
    try { s = JSON.parse(localStorage.getItem(key)); } catch { /* ignore */ }
    if (!s?.list?.length) s = { list: [blankDraft(preset)], cur: 0 };
    else if (preset) { s.list.push(blankDraft(preset)); s.cur = s.list.length - 1; }
    return s;
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* ignore */ } }, [state, key]);
  return [state, setState];
}

export function AddCustomerPage({ preset }) {
  const { db, me, act } = useStore();
  const { back, replace } = useNav();
  const { notify, confirm } = useUI();
  const [st, setSt] = useDrafts(me.id, preset);
  const d = st.list[st.cur] || st.list[0];
  const set = (patch) => setSt((s) => ({ ...s, list: s.list.map((x, i) => (i === s.cur ? { ...x, ...patch } : x)) }));
  const setPart = (k) => (patch) => set({ [k]: { ...d[k], ...patch } });

  const enabled = OPS.filter((o) => db.settings.ops[o.id]);
  const saleTotal = d.sale.items.reduce((a, i) => a + num(i.qty) * num(i.price), 0);
  const anyOp = d.ops.sale || d.ops.repair || d.ops.ep;

  const addTab = () => setSt((s) => ({ list: [...s.list, blankDraft()], cur: s.list.length }));
  const closeTab = async (i) => {
    const x = st.list[i];
    const dirty = x.name || x.phone || x.requirement || x.sale.items.length || x.repair.model || x.ep.amount;
    if (dirty && !(await confirm({ title: 'Discard this entry?', message: 'Is customer ki entry mita di jaye gi.', danger: true, okText: 'Discard' }))) return;
    setSt((s) => {
      const list = s.list.filter((_, j) => j !== i);
      return list.length ? { list, cur: Math.min(s.cur >= i ? s.cur - (s.cur > 0 ? 1 : 0) : s.cur, list.length - 1) } : { list: [blankDraft()], cur: 0 };
    });
  };

  const validate = () => {
    if (!anyOp && !d.requirement.trim()) return 'Tick at least one work type, or write the requirement';
    if (d.ops.sale && !d.sale.items.length) return 'Select products for the sale';
    if (d.ops.repair && !d.repair.model.trim()) return 'Enter the mobile model for repair';
    if (d.ops.ep && !(num(d.ep.amount) > 0)) return 'Enter the EasyPaisa amount';
    return '';
  };

  const save = () => {
    const err = validate();
    if (err) return notify(err, 'err');
    try {
      const sale = { ...d.sale, paid: d.sale.paidTouched ? num(d.sale.paid) : saleTotal };
      const ep = { ...d.ep, charge: d.ep.chargeTouched ? num(d.ep.charge) : epFee(db.settings, d.ep.amount) };
      const id = act('addCustomer', { ...d, sale, ep });
      notify('Customer saved ✓  Mehfooz ho gaya');
      const list = st.list.filter((_, i) => i !== st.cur);
      if (list.length) setSt({ list, cur: Math.max(0, st.cur - 1) });
      else { try { localStorage.removeItem('sjmm_drafts_' + me.id); } catch { /* ignore */ } setSt({ list: [blankDraft()], cur: 0 }); }
      if (!list.length) replace('customer', { id });
    } catch (e) { notify(e.message, 'err'); }
  };

  return (
    <div className="page add-page">
      <Header title="New Customer" ur="نیا گاہک" onBack={back} sub={new Date(d.startedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} />

      <div className="draft-tabs">
        {st.list.map((x, i) => (
          <div key={x.id} className={`draft-tab ${i === st.cur ? 'on' : ''}`} onClick={() => setSt((s) => ({ ...s, cur: i }))}>
            <UserCircle size={16} />
            <span>{x.name || x.phone || `Customer ${i + 1}`}</span>
            {st.list.length > 1 && <button onClick={(e) => { e.stopPropagation(); closeTab(i); }} aria-label="Close"><X size={14} /></button>}
          </div>
        ))}
        <button className="draft-add" onClick={addTab}><Plus size={18} /> Another</button>
      </div>

      <div className="pad-x stack">
        <Card>
          <div className="grid2">
            <Field label="Name" ur="نام" hint="Optional"><Input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Customer name" /></Field>
            <Field label="Phone" ur="فون" hint="Optional"><Input value={d.phone} inputMode="tel" onChange={(e) => set({ phone: e.target.value })} placeholder="03xx xxxxxxx" /></Field>
          </div>
          <Field label="What does the customer need?" ur="ضرورت">
            <Input value={d.requirement} onChange={(e) => set({ requirement: e.target.value })} placeholder="e.g. charger + glass" />
          </Field>
          <Chips options={db.settings.requirementChips} onPick={(c) => set({ requirement: d.requirement ? (d.requirement.includes(c) ? d.requirement : d.requirement + ', ' + c) : c })} />
        </Card>

        <div className="op-title"><Bi en="Select work type (one or more)" ur="کام منتخب کریں" inline /></div>
        <div className="op-checks">
          {enabled.map((o) => (
            <button key={o.id} type="button" className={`op-check op-${o.id} ${d.ops[o.id] ? 'on' : ''}`} onClick={() => set({ ops: { ...d.ops, [o.id]: !d.ops[o.id] } })} role="checkbox" aria-checked={d.ops[o.id]}>
              <span className="box">{d.ops[o.id] && <Check size={18} strokeWidth={3} />}</span>
              <o.icon size={28} />
              <Bi en={o.en} ur={o.ur} />
            </button>
          ))}
        </div>

        {d.ops.sale && <SaleForm v={d.sale} set={setPart('sale')} />}
        {d.ops.repair && <RepairForm v={d.repair} set={setPart('repair')} />}
        {d.ops.ep && <EPForm v={d.ep} set={setPart('ep')} />}
      </div>

      <div className="save-bar">
        <div className="save-sum">
          <small>Total</small>
          <b>{fmt(saleTotal + (d.ops.repair ? num(d.repair.charges) : 0))}</b>
        </div>
        <button className="btn primary big grow" onClick={save}><Save size={22} /> Save customer</button>
      </div>
    </div>
  );
}

/* ------------------------------- operation forms ------------------------------ */

export function SaleForm({ v, set, title = true }) {
  const { db } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const total = v.items.reduce((a, i) => a + num(i.qty) * num(i.price), 0);
  const products = db.products
    .filter((p) => !cat || p.category === cat)
    .filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  const add = (p) => {
    const ex = v.items.find((i) => i.productId === p.id);
    if (ex) set({ items: v.items.map((i) => (i.productId === p.id ? { ...i, qty: Math.min(p.stock, num(i.qty) + 1) } : i)) });
    else if (p.stock > 0) set({ items: [...v.items, { productId: p.id, qty: 1, price: p.price }] });
  };
  const upd = (pid, patch) => set({ items: v.items.map((i) => (i.productId === pid ? { ...i, ...patch } : i)) });
  const del = (pid) => set({ items: v.items.filter((i) => i.productId !== pid) });

  return (
    <Card className="op-card op-sale">
      {title && <div className="op-card-head"><ShoppingBag size={22} /><Bi en="Accessories sale" ur="سامان کی فروخت" /></div>}
      <SearchBox value={q} onChange={setQ} placeholder="Find product…" />
      <div className="chips scroll">
        <button className={`chip ${!cat ? 'on' : ''}`} onClick={() => setCat('')}>All</button>
        {db.settings.productCategories.map((c) => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
      </div>
      <div className="product-grid">
        {products.slice(0, 12).map((p) => {
          const inCart = v.items.find((i) => i.productId === p.id);
          return (
            <button key={p.id} type="button" className={`pg-item ${inCart ? 'on' : ''}`} disabled={p.stock <= 0} onClick={() => add(p)}>
              <b>{p.name}</b>
              <span>{fmt(p.price)}</span>
              <small className={p.stock <= p.minStock ? 'red-t' : ''}>{p.stock > 0 ? `${p.stock} left` : 'Out of stock'}</small>
              {inCart && <em>{inCart.qty}</em>}
            </button>
          );
        })}
      </div>
      {v.items.length > 0 && (
        <div className="cart">
          {v.items.map((i) => {
            const p = db.products.find((x) => x.id === i.productId);
            return (
              <div key={i.productId} className="cart-row">
                <div className="cart-name"><b>{p?.name}</b><button className="icon-btn sm" onClick={() => del(i.productId)} aria-label="Remove"><Trash2 size={18} /></button></div>
                <div className="row gap center-v">
                  <Stepper value={i.qty} onChange={(q2) => upd(i.productId, { qty: Math.min(p?.stock ?? 999, num(q2)) })} min={1} max={p?.stock} />
                  <span className="muted">×</span>
                  <MoneyInput value={i.price} onChange={(x) => upd(i.productId, { price: x })} />
                </div>
                <div className="cart-line">= {fmt(num(i.qty) * num(i.price))}</div>
              </div>
            );
          })}
          <div className="total-row"><span>Sale total</span><b>{fmt(total)}</b></div>
          <div className="grid2">
            <Field label="Paid now" ur="ابھی ادا">
              <MoneyInput value={v.paidTouched ? v.paid : String(total)} onChange={(x) => set({ paid: x, paidTouched: true })} />
            </Field>
            <Field label="Paid by"><Select value={v.method} onChange={(m) => set({ method: m })} options={[{ value: 'cash', label: 'Cash' }, { value: 'easypaisa', label: 'EasyPaisa' }, { value: 'bank', label: 'Bank' }]} /></Field>
          </div>
          {v.paidTouched && num(v.paid) < total && <div className="alert warn">Remaining {fmt(total - num(v.paid))} will show as due (baqaya).</div>}
        </div>
      )}
    </Card>
  );
}

export function RepairForm({ v, set, title = true }) {
  const { db } = useStore();
  const techs = db.users.filter((u) => u.active);
  return (
    <Card className="op-card op-repair">
      {title && <div className="op-card-head"><Wrench size={22} /><Bi en="Mobile repair" ur="موبائل مرمت" /></div>}
      <Field label="Mobile model" ur="ماڈل"><Input value={v.model} onChange={(e) => set({ model: e.target.value })} placeholder="e.g. Samsung A12" /></Field>
      <Field label="Problem" ur="خرابی"><Input value={v.problem} onChange={(e) => set({ problem: e.target.value })} placeholder="What is wrong?" /></Field>
      <Chips options={db.settings.repairProblems} active={v.problem} onPick={(p) => set({ problem: p })} />
      <div className="grid2">
        <Field label="Repair charges" ur="فیس"><MoneyInput value={v.charges} onChange={(x) => set({ charges: x })} /></Field>
        <Field label="Advance" ur="ایڈوانس" hint="Optional"><MoneyInput value={v.advance} onChange={(x) => set({ advance: x })} /></Field>
      </div>
      <Field label="Technician" ur="مستری">
        <Select value={v.technicianId} onChange={(x) => set({ technicianId: x })} placeholder="Not assigned yet" options={techs.map((u) => ({ value: u.id, label: `${u.name}${u.title ? ' · ' + u.title : ''}` }))} />
      </Field>
      {num(v.advance) > 0 && <Field label="Advance paid by"><AccountPicker value={v.method} onChange={(m) => set({ method: m })} /></Field>}
    </Card>
  );
}

export function EPForm({ v, set, title = true }) {
  const { db } = useStore();
  const auto = epFee(db.settings, v.amount);
  const charge = v.chargeTouched ? num(v.charge) : auto;
  const amt = num(v.amount);
  return (
    <Card className="op-card op-ep">
      {title && <div className="op-card-head"><Wallet size={22} /><Bi en="EasyPaisa" ur="ایزی پیسہ" /></div>}
      <Seg value={v.type} onChange={(t) => set({ type: t })} options={[{ value: 'deposit', label: 'Deposit (bhejna)', icon: ArrowUpRight }, { value: 'withdraw', label: 'Withdraw (nikalna)', icon: ArrowDownLeft }]} />
      <Field label="Customer account / phone no." ur="اکاؤنٹ نمبر"><Input inputMode="tel" value={v.account} onChange={(e) => set({ account: e.target.value })} placeholder="03xx xxxxxxx" /></Field>
      <div className="grid2">
        <Field label="Amount" ur="رقم"><MoneyInput value={v.amount} onChange={(x) => set({ amount: x })} /></Field>
        <Field label="Service charge" ur="فیس" hint={v.chargeTouched ? '' : 'Auto from rate list'}><MoneyInput value={v.chargeTouched ? v.charge : String(auto)} onChange={(x) => set({ charge: x, chargeTouched: true })} /></Field>
      </div>
      {amt > 0 && (
        <div className="ep-calc">
          {v.type === 'deposit' ? (
            <>
              <div><span>Take cash from customer</span><b className="green-t">+ {fmt(amt + charge)}</b></div>
              <div><span>Goes out of shop EasyPaisa</span><b className="red-t">− {fmt(amt)}</b></div>
            </>
          ) : (
            <>
              <div><span>Give cash to customer</span><b className="red-t">− {fmt(amt - charge)}</b></div>
              <div><span>Comes into shop EasyPaisa</span><b className="green-t">+ {fmt(amt)}</b></div>
            </>
          )}
          <div><span>Shop earns</span><b>{fmt(charge)}</b></div>
        </div>
      )}
    </Card>
  );
}

/* =============================== customer detail ============================== */

export function CustomerPage({ id }) {
  const { db, me, act } = useStore();
  const { back } = useNav();
  const { notify, confirm, attempt } = useUI();
  const [sheet, setSheet] = useState(null);
  const c = db.customers.find((x) => x.id === id);
  if (!c || c.deleted) return <div className="page"><Header title="Customer" onBack={back} /><Empty icon={Users} text="This customer was deleted" /></div>;

  const m = customerMoney(db, id);
  const st = customerStatus(db, id);
  const sales = db.sales.filter((s) => s.customerId === id);
  const repairs = db.repairs.filter((r) => r.customerId === id);
  const eps = db.ep.filter((t) => t.customerId === id);
  const pays = db.payments.filter((p) => p.customerId === id);
  const owner = me.role === 'owner';

  const del = async () => {
    if (await confirm({ title: 'Delete this customer?', message: 'Money history is kept for reports, but the customer will be hidden.', danger: true, okText: 'Delete' })) {
      if (attempt(() => act('deleteCustomer', id), 'Customer deleted')) back();
    }
  };
  const cancel = async (kind, txId, what) => {
    const ok = await confirm({ title: `Cancel this ${what}?`, message: 'Money and stock will be reversed. The record stays in history as "Cancelled".', danger: true, okText: 'Cancel it' });
    if (ok) attempt(() => act('cancel', kind, txId, 'Wrong entry'), `${what} cancelled`);
  };

  return (
    <div className="page">
      <Header title={custName(c)} sub={`#${c.no} · ${fmtDT(c.at)}`} onBack={back}
        right={<button className="icon-btn" onClick={() => setSheet('edit')} aria-label="Edit"><Pencil size={20} /></button>} />
      <div className="pad-x stack">
        <Card className="cust-head">
          <div className="row between">
            <div>
              <Badge tone={STATUS[st].tone}>{STATUS[st].en}</Badge>
              {c.requirement && <p className="req">“{c.requirement}”</p>}
              <small className="muted">Added by {userName(db, c.by)}</small>
            </div>
            {c.phone && <a className="icon-btn filled" href={`tel:${c.phone}`} aria-label="Call"><Phone size={20} /></a>}
          </div>
          <div className="money3">
            <div><small>Bill</small><b>{fmt(m.billed)}</b></div>
            <div><small>Paid</small><b className="green-t">{fmt(m.paid)}</b></div>
            <div><small>Due</small><b className={m.due > 0 ? 'red-t' : ''}>{fmt(m.due)}</b></div>
          </div>
          {m.due > 0 && <button className="btn primary block" onClick={() => setSheet('pay')}><Wallet size={20} /> Receive payment</button>}
        </Card>

        <div className="action-row">
          <button className="act op-sale" onClick={() => setSheet('sale')}><ShoppingBag size={22} /><span>+ Sale</span></button>
          <button className="act op-repair" onClick={() => setSheet('repair')}><Wrench size={22} /><span>+ Repair</span></button>
          <button className="act op-ep" onClick={() => setSheet('ep')}><Wallet size={22} /><span>+ EasyPaisa</span></button>
          <button className="act" onClick={() => setSheet('bill')}><Receipt size={22} /><span>Bill</span></button>
        </div>

        {repairs.length > 0 && (
          <Section title="Repairs" ur="مرمت">
            {repairs.map((r) => <RepairCard key={r.id} r={r} c={c} onCancel={owner && !r.cancelled ? () => cancel('repair', r.id, 'Repair') : null} />)}
          </Section>
        )}
        {sales.length > 0 && (
          <Section title="Accessories" ur="سامان">
            {sales.map((s) => (
              <Card key={s.id} className={s.cancelled ? 'cancelled' : ''}>
                <div className="row between"><small className="muted">{fmtDT(s.at)} · {userName(db, s.by)}</small>{s.cancelled ? <Badge tone="red">Cancelled</Badge> : owner && <button className="link red-t" onClick={() => cancel('sale', s.id, 'Sale')}><Ban size={14} /> Cancel</button>}</div>
                {s.items.map((i, k) => <div key={k} className="row between line"><span>{i.qty} × {i.name}</span><span>{fmt(i.qty * i.price)}</span></div>)}
                <div className="row between total-row sm"><span>Total</span><b>{fmt(s.total)}</b></div>
              </Card>
            ))}
          </Section>
        )}
        {eps.length > 0 && (
          <Section title="EasyPaisa" ur="ایزی پیسہ">
            {eps.map((t) => (
              <Card key={t.id} className={t.cancelled ? 'cancelled' : ''}>
                <div className="row between">
                  <div><b className={t.type === 'deposit' ? 'blue-t' : 'ep-t'}>{t.type === 'deposit' ? '↑ Deposit' : '↓ Withdraw'} {fmt(t.amount)}</b><small className="block muted">{t.account} · fee {fmt(t.charge)} · {fmtDT(t.at)}</small></div>
                  {t.cancelled ? <Badge tone="red">Cancelled</Badge> : owner && <button className="link red-t" onClick={() => cancel('ep', t.id, 'EasyPaisa entry')}><Ban size={14} /></button>}
                </div>
              </Card>
            ))}
          </Section>
        )}
        {pays.length > 0 && (
          <Section title="Payments received" ur="وصولی">
            <div className="list">
              {pays.map((p) => (
                <div key={p.id} className={`list-item static ${p.cancelled ? 'cancelled' : ''}`}>
                  <span className="li-icon green"><ArrowDownLeft size={18} /></span>
                  <span className="li-main"><b>{fmt(p.amount)}</b><small>{p.note} · {accName(p.method)} · {fmtDT(p.at)}</small></span>
                  {p.cancelled ? <Badge tone="red">Cancelled</Badge> : owner && !p.ref && <button className="link red-t" onClick={() => cancel('payment', p.id, 'Payment')}><Ban size={14} /></button>}
                </div>
              ))}
            </div>
          </Section>
        )}
        {owner && <button className="btn ghost danger-t block" onClick={del}><Trash2 size={20} /> Delete customer</button>}
      </div>

      <AddOpSheet kind={sheet} c={c} onClose={() => setSheet(null)} />
      <PaySheet open={sheet === 'pay'} c={c} due={m.due} onClose={() => setSheet(null)} />
      <EditSheet open={sheet === 'edit'} c={c} onClose={() => setSheet(null)} />
      <BillSheet open={sheet === 'bill'} c={c} onClose={() => setSheet(null)} />
    </div>
  );
}

function RepairCard({ r, c, onCancel }) {
  const { db, act } = useStore();
  const { attempt, confirm } = useUI();
  const [partOpen, setPartOpen] = useState(false);
  const idx = REPAIR_STEPS.findIndex((s) => s.id === r.status);
  const next = REPAIR_STEPS[idx + 1];
  const partsCost = r.parts.reduce((a, p) => a + p.cost, 0);
  const notifyMsg = `Assalam o Alaikum${c.name ? ' ' + c.name : ''}! Your mobile (${r.model}) is repaired and ready for pickup at ${db.settings.shopName}. Charges: ${fmt(r.charges)}. Shukriya!`;

  const advance = async () => {
    if (next.id === 'delivered') {
      const { due } = customerMoney(db, c.id);
      if (due > 0 && !(await confirm({ title: 'Payment still due', message: `Customer still owes ${fmt(due)}. Deliver anyway?`, okText: 'Deliver' }))) return;
    }
    attempt(() => act('setRepair', r.id, { status: next.id }), `Marked as ${next.en}`);
  };

  return (
    <Card className={`repair-card ${r.cancelled ? 'cancelled' : ''}`}>
      <div className="row between">
        <div><b>{r.model}</b><small className="block muted">{r.problem}</small></div>
        <div className="li-end"><b>{fmt(r.charges)}</b>{r.cancelled ? <Badge tone="red">Cancelled</Badge> : onCancel && <button className="link red-t" onClick={onCancel}><Ban size={14} /> Cancel</button>}</div>
      </div>
      <div className="steps">
        {REPAIR_STEPS.map((s, i) => (
          <div key={s.id} className={`step ${i <= idx ? 'done' : ''}`}>
            <span className="dot">{i <= idx ? <Check size={12} strokeWidth={3} /> : i + 1}</span>
            <small>{s.en}</small>
            {r.times[s.id] && <em>{fmtDate(r.times[s.id]).replace(/ \d{4}$/, '')}</em>}
          </div>
        ))}
      </div>
      <div className="row gap wrap">
        <span className="muted sm-t">Technician:</span>
        <select className="mini-select" value={r.technicianId} disabled={!!r.cancelled} onChange={(e) => attempt(() => act('setRepair', r.id, { technicianId: e.target.value }), 'Technician assigned')}>
          <option value="">Not assigned</option>
          {db.users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </div>
      {r.parts.length > 0 && <div className="parts">{r.parts.map((p) => <span key={p.id} className="chip static">{p.name} · {fmt(p.cost)}</span>)}<small className="muted">Parts cost {fmt(partsCost)}</small></div>}
      {!r.cancelled && (
        <div className="row gap wrap">
          {next && <button className="btn primary grow" onClick={advance}>Mark “{next.en}”</button>}
          {r.status !== 'delivered' && <button className="btn ghost" onClick={() => setPartOpen(true)}><PackagePlus size={18} /> Part</button>}
          {r.status === 'repaired' && c.phone && (
            <a className="btn ghost wa" href={`https://wa.me/${c.phone.replace(/\D/g, '').replace(/^0/, '92')}?text=${encodeURIComponent(notifyMsg)}`} target="_blank" rel="noreferrer"><MessageCircle size={18} /> Tell customer</a>
          )}
        </div>
      )}
      <PartSheet open={partOpen} r={r} onClose={() => setPartOpen(false)} />
    </Card>
  );
}

function PartSheet({ open, r, onClose }) {
  const { db, act } = useStore();
  const { attempt } = useUI();
  const [pid, setPid] = useState('');
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const save = () => { if (attempt(() => act('addRepairPart', r.id, pid ? { productId: pid } : { name, cost }), 'Part added')) { setPid(''); setName(''); setCost(''); onClose(); } };
  return (
    <Sheet open={open} onClose={onClose} title="Part used in repair" footer={<button className="btn primary big block" disabled={!pid && !(name && cost)} onClick={save}>Add part</button>}>
      <Field label="From stock" hint="Stock will reduce by 1">
        <Select value={pid} onChange={setPid} placeholder="— Pick from inventory —" options={db.products.filter((p) => p.stock > 0).map((p) => ({ value: p.id, label: `${p.name} (${p.stock} left, cost ${fmt(p.cost)})` }))} />
      </Field>
      {!pid && (<><div className="or">or bought from outside</div>
        <div className="grid2"><Field label="Part name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field><Field label="Cost"><MoneyInput value={cost} onChange={setCost} /></Field></div></>)}
    </Sheet>
  );
}

function AddOpSheet({ kind, c, onClose }) {
  const { db, act } = useStore();
  const { attempt } = useUI();
  const [sale, setSale] = useState({ items: [], paid: '', paidTouched: false, method: 'cash' });
  const [rep, setRep] = useState({ model: '', problem: '', charges: '', advance: '', technicianId: '', method: 'cash' });
  const [ep, setEp] = useState({ type: 'deposit', account: c.phone || '', amount: '', charge: '', chargeTouched: false });
  const open = ['sale', 'repair', 'ep'].includes(kind);
  const titles = { sale: 'Add accessories sale', repair: 'Add repair job', ep: 'Add EasyPaisa entry' };
  const save = () => {
    let ok;
    if (kind === 'sale') { const total = sale.items.reduce((a, i) => a + num(i.qty) * num(i.price), 0); ok = attempt(() => act('addSale', c.id, { ...sale, paid: sale.paidTouched ? num(sale.paid) : total }), 'Sale saved'); if (ok) setSale({ items: [], paid: '', paidTouched: false, method: 'cash' }); }
    if (kind === 'repair') { if (!rep.model) return attempt(() => { throw new Error('Enter mobile model'); }); ok = attempt(() => act('addRepair', c.id, rep), 'Repair saved'); if (ok) setRep({ model: '', problem: '', charges: '', advance: '', technicianId: '', method: 'cash' }); }
    if (kind === 'ep') { ok = attempt(() => act('addEP', c.id, { ...ep, charge: ep.chargeTouched ? num(ep.charge) : epFee(db.settings, ep.amount) }), 'EasyPaisa saved'); if (ok) setEp({ type: 'deposit', account: c.phone || '', amount: '', charge: '', chargeTouched: false }); }
    if (ok) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={titles[kind]} footer={<button className="btn primary big block" onClick={save}><Save size={20} /> Save</button>}>
      {kind === 'sale' && <SaleForm v={sale} set={(p) => setSale((s) => ({ ...s, ...p }))} title={false} />}
      {kind === 'repair' && <RepairForm v={rep} set={(p) => setRep((s) => ({ ...s, ...p }))} title={false} />}
      {kind === 'ep' && <EPForm v={ep} set={(p) => setEp((s) => ({ ...s, ...p }))} title={false} />}
    </Sheet>
  );
}

function PaySheet({ open, c, due, onClose }) {
  const { act } = useStore();
  const { attempt } = useUI();
  const [amt, setAmt] = useState('');
  const [method, setMethod] = useState('cash');
  useEffect(() => { if (open) setAmt(String(due)); }, [open, due]);
  const save = () => { if (num(amt) <= 0) return; if (attempt(() => act('addPayment', c.id, num(amt), method, 'Payment received'), 'Payment received ✓')) onClose(); };
  return (
    <Sheet open={open} onClose={onClose} title="Receive payment" footer={<button className="btn primary big block" onClick={save}>Receive {fmt(amt)}</button>}>
      <p className="muted">Due: <b className="red-t">{fmt(due)}</b></p>
      <Field label="Amount" ur="رقم"><MoneyInput value={amt} onChange={setAmt} autoFocus /></Field>
      <Field label="Received in"><AccountPicker value={method} onChange={setMethod} /></Field>
    </Sheet>
  );
}

function EditSheet({ open, c, onClose }) {
  const { act } = useStore();
  const { attempt } = useUI();
  const [f, setF] = useState({ name: c.name, phone: c.phone, requirement: c.requirement });
  useEffect(() => { if (open) setF({ name: c.name, phone: c.phone, requirement: c.requirement }); }, [open]); // eslint-disable-line
  const save = () => { if (attempt(() => act('editCustomer', c.id, f), 'Customer updated')) onClose(); };
  return (
    <Sheet open={open} onClose={onClose} title="Edit customer" footer={<button className="btn primary big block" onClick={save}>Save changes</button>}>
      <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Phone"><Input inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
      <Field label="Requirement"><Input value={f.requirement} onChange={(e) => setF({ ...f, requirement: e.target.value })} /></Field>
    </Sheet>
  );
}

function BillSheet({ open, c, onClose }) {
  const { db } = useStore();
  if (!open) return null;
  const m = customerMoney(db, c.id);
  const sales = db.sales.filter((s) => s.customerId === c.id && !s.cancelled);
  const repairs = db.repairs.filter((r) => r.customerId === c.id && !r.cancelled);
  const eps = db.ep.filter((t) => t.customerId === c.id && !t.cancelled);
  const lines = [
    ...sales.flatMap((s) => s.items.map((i) => [`${i.qty} × ${i.name}`, i.qty * i.price])),
    ...repairs.map((r) => [`Repair: ${r.model}${r.problem ? ` (${r.problem})` : ''}`, r.charges]),
  ];
  const text = [
    db.settings.shopName, db.settings.address + ' · ' + db.settings.phone, `Receipt #${c.no} · ${fmtDate(Date.now())}`, custName(c), '---',
    ...lines.map(([a, b]) => `${a}  ${fmt(b)}`),
    ...eps.map((t) => `EasyPaisa ${t.type} ${fmt(t.amount)} (fee ${fmt(t.charge)})`),
    '---', `Total ${fmt(m.billed)}`, `Paid ${fmt(m.paid)}`, `Due ${fmt(m.due)}`, 'Shukriya! Thank you!',
  ].join('\n');
  const { notify } = useUI();
  const wa = `https://wa.me/${(c.phone || '').replace(/\D/g, '').replace(/^0/, '92')}?text=${encodeURIComponent(text)}`;
  const share = async (e) => {
    if (navigator.share) { e.preventDefault(); try { await navigator.share({ title: 'Receipt', text }); return; } catch { window.open(wa, '_blank'); } }
  };
  const print = () => { try { window.print(); } catch { notify('Printing is not allowed in this preview', 'err'); } };
  const copy = async () => { try { await navigator.clipboard.writeText(text); notify('Receipt copied'); } catch { notify('Could not copy', 'err'); } };
  return (
    <Sheet open={open} onClose={onClose} title="Bill / Receipt" footer={<div className="row gap"><button className="btn ghost grow" onClick={print}><Printer size={20} /> Print</button><button className="btn ghost grow" onClick={copy}>Copy</button><a className="btn primary grow" href={wa} target="_blank" rel="noreferrer" onClick={share}><Share2 size={20} /> WhatsApp</a></div>}>
      <div className="receipt" id="receipt">
        <h3>{db.settings.shopName}</h3>
        <small>{db.settings.address} · {db.settings.phone}</small>
        <div className="row between r-meta"><span>Receipt #{c.no}</span><span>{fmtDate(Date.now())}</span></div>
        <div className="r-cust">{custName(c)}{c.phone && c.name ? ` · ${c.phone}` : ''}</div>
        {lines.map(([a, b], i) => <div key={i} className="row between"><span>{a}</span><span>{fmt(b)}</span></div>)}
        {eps.map((t) => <div key={t.id} className="row between"><span>EasyPaisa {t.type} {fmt(t.amount)}</span><span>fee {fmt(t.charge)}</span></div>)}
        <div className="r-tot row between"><b>Total</b><b>{fmt(m.billed)}</b></div>
        <div className="row between"><span>Paid</span><span>{fmt(m.paid)}</span></div>
        <div className="row between"><span>Due</span><b>{fmt(m.due)}</b></div>
        <p className="r-thanks">Shukriya! Thank you for visiting.</p>
      </div>
    </Sheet>
  );
}
