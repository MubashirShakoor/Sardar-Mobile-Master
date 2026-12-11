import React, { useEffect, useMemo, useState } from 'react';
import { Package, Plus, Pencil, Truck, Phone, MapPin, Trash2, ArrowDownLeft, ArrowUpRight, SlidersHorizontal, ShoppingCart, Wallet } from 'lucide-react';
import { useStore, fmt, num, fmtDT, userName, supplierBalance, accName, startOfDay, DAY } from '../store.jsx';
import { Header, Card, Section, Badge, Empty, Field, Input, MoneyInput, Select, Seg, SearchBox, Sheet, Stepper, AccountPicker, useUI } from '../ui.jsx';
import { useNav } from '../nav.js';

/* ================================= inventory ================================= */

export function InventoryPage({ filter }) {
  const { db, me } = useStore();
  const { go, canBack, back } = useNav();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [low, setLow] = useState(filter === 'low');
  const [edit, setEdit] = useState(null);
  const owner = me.role === 'owner';
  const soldMonth = useMemo(() => {
    const m = {}; const from = startOfDay() - 29 * DAY;
    db.sales.filter((s) => !s.cancelled && s.at >= from).forEach((s) => s.items.forEach((i) => { m[i.productId] = (m[i.productId] || 0) + i.qty; }));
    return m;
  }, [db.sales]);
  const rows = db.products
    .filter((p) => (!cat || p.category === cat) && (!low || p.stock <= p.minStock) && (!q || p.name.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => a.name.localeCompare(b.name));
  const lowCount = db.products.filter((p) => p.stock <= p.minStock).length;
  const value = db.products.reduce((a, p) => a + p.stock * p.cost, 0);

  return (
    <div className="page">
      <Header title="Stock / Inventory" ur="اسٹاک" onBack={canBack ? back : null} sub={`${db.products.length} products${owner ? ' · worth ' + fmt(value) : ''}`}
        right={owner && <button className="icon-btn" onClick={() => setEdit({})} aria-label="Add product"><Plus size={22} /></button>} />
      <div className="sticky-tools">
        <SearchBox value={q} onChange={setQ} placeholder="Find product…" />
        <div className="chips scroll">
          <button className={`chip warn ${low ? 'on' : ''}`} onClick={() => setLow(!low)}>Low stock <em>{lowCount}</em></button>
          <button className={`chip ${!cat ? 'on' : ''}`} onClick={() => setCat('')}>All</button>
          {db.settings.productCategories.map((c) => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
        </div>
      </div>
      {owner && <div className="pad-x"><button className="btn ghost block" onClick={() => go('suppliers')}><Truck size={20} /> Suppliers & purchases</button></div>}
      {rows.length === 0 ? <Empty icon={Package} text="No products" /> : (
        <div className="list pad-x">
          {rows.map((p) => {
            const isLow = p.stock <= p.minStock;
            return (
              <button key={p.id} className="list-item" onClick={() => go('product', { id: p.id })}>
                <span className={`stock-pill ${p.stock === 0 ? 'out' : isLow ? 'low' : ''}`}><b>{p.stock}</b><small>left</small></span>
                <span className="li-main"><b>{p.name}</b><small>{p.category} · sold {soldMonth[p.id] || 0} in 30 days</small></span>
                <span className="li-end"><b>{fmt(p.price)}</b>{isLow && <Badge tone={p.stock === 0 ? 'red' : 'amber'}>{p.stock === 0 ? 'Out' : 'Low'}</Badge>}</span>
              </button>
            );
          })}
        </div>
      )}
      <ProductSheet p={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function ProductSheet({ p, onClose }) {
  const { db, act } = useStore();
  const { attempt } = useUI();
  const [f, setF] = useState({});
  useEffect(() => { if (p) setF({ category: db.settings.productCategories[0], minStock: 5, ...p }); }, [p]); // eslint-disable-line
  if (!p) return null;
  const save = () => {
    if (!f.name?.trim()) return attempt(() => { throw new Error('Enter product name'); });
    if (attempt(() => act('saveProduct', f), f.id ? 'Product updated' : 'Product added')) onClose();
  };
  const s = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  return (
    <Sheet open onClose={onClose} title={p.id ? 'Edit product' : 'New product'} footer={<button className="btn primary big block" onClick={save}>Save product</button>}>
      <Field label="Product name" ur="نام"><Input value={f.name || ''} onChange={s('name')} placeholder="e.g. Fast Charger 20W" /></Field>
      <Field label="Category"><Select value={f.category} onChange={s('category')} options={db.settings.productCategories} /></Field>
      <div className="grid2">
        <Field label="Purchase price" ur="خرید"><MoneyInput value={f.cost ?? ''} onChange={s('cost')} /></Field>
        <Field label="Selling price" ur="فروخت"><MoneyInput value={f.price ?? ''} onChange={s('price')} /></Field>
      </div>
      <div className="grid2">
        {!p.id && <Field label="Opening stock"><Stepper value={f.stock ?? 0} onChange={s('stock')} /></Field>}
        <Field label="Alert when below"><Stepper value={f.minStock ?? 0} onChange={s('minStock')} /></Field>
      </div>
      {num(f.price) > 0 && num(f.cost) > 0 && <p className="muted">Margin per item: <b>{fmt(num(f.price) - num(f.cost))}</b></p>}
    </Sheet>
  );
}

export function ProductPage({ id }) {
  const { db, me, act } = useStore();
  const { back } = useNav();
  const { attempt } = useUI();
  const [edit, setEdit] = useState(null);
  const [adj, setAdj] = useState(false);
  const [qty, setQty] = useState('');
  const [dir, setDir] = useState('add');
  const [note, setNote] = useState('');
  const p = db.products.find((x) => x.id === id);
  if (!p) return null;
  const owner = me.role === 'owner';
  const moves = db.stockMoves.filter((m) => m.productId === id).sort((a, b) => b.at - a.at);
  const sold = db.sales.filter((s) => !s.cancelled).reduce((a, s) => a + s.items.filter((i) => i.productId === id).reduce((x, i) => x + i.qty, 0), 0);
  const reasonL = { sale: 'Sold', purchase: 'Purchased', adjust: 'Adjustment', repair: 'Used in repair', reversal: 'Reversed' };
  const saveAdj = () => {
    const n = num(qty) * (dir === 'add' ? 1 : -1);
    if (!n) return;
    if (attempt(() => act('adjustStock', id, n, note || (dir === 'add' ? 'Added manually' : 'Removed (damaged / lost)')), 'Stock updated')) { setAdj(false); setQty(''); setNote(''); }
  };
  return (
    <div className="page">
      <Header title={p.name} sub={p.category} onBack={back} right={owner && <button className="icon-btn" onClick={() => setEdit(p)}><Pencil size={20} /></button>} />
      <div className="pad-x stack">
        <div className="stats">
          <div className={`stat static ${p.stock <= p.minStock ? 'warn' : ''}`}><b>{p.stock}</b><small>In stock</small></div>
          <div className="stat static"><b>{sold}</b><small>Total sold</small></div>
          <div className="stat static"><b>{fmt(p.price)}</b><small>Sell price</small></div>
          {owner && <div className="stat static"><b>{fmt(p.cost)}</b><small>Buy price</small></div>}
        </div>
        {p.stock <= p.minStock && <div className="alert warn">Low stock! Alert level is {p.minStock}. Order more from supplier.</div>}
        {owner && <button className="btn primary block" onClick={() => setAdj(true)}><SlidersHorizontal size={20} /> Adjust stock</button>}
        <Section title="Stock history" ur="ریکارڈ">
          <div className="list">
            {moves.slice(0, 60).map((m) => (
              <div key={m.id} className="list-item static">
                <span className={`li-icon ${m.qty > 0 ? 'green' : 'red'}`}>{m.qty > 0 ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}</span>
                <span className="li-main"><b>{reasonL[m.reason] || m.reason}</b><small>{m.note} · {userName(db, m.by)} · {fmtDT(m.at)}</small></span>
                <b className={m.qty > 0 ? 'green-t' : 'red-t'}>{m.qty > 0 ? '+' : ''}{m.qty}</b>
              </div>
            ))}
          </div>
        </Section>
      </div>
      <ProductSheet p={edit} onClose={() => setEdit(null)} />
      <Sheet open={adj} onClose={() => setAdj(false)} title="Adjust stock" footer={<button className="btn primary big block" onClick={saveAdj}>Save</button>}>
        <Seg value={dir} onChange={setDir} options={[{ value: 'add', label: '+ Add' }, { value: 'remove', label: '− Remove' }]} />
        <Field label="Quantity"><Stepper value={qty} onChange={setQty} /></Field>
        <Field label="Reason" hint="e.g. damaged, counted again, returned"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </Sheet>
    </div>
  );
}

/* ================================= suppliers ================================= */

export function SuppliersPage() {
  const { db } = useStore();
  const { back, go } = useNav();
  const [edit, setEdit] = useState(null);
  const totalDue = db.suppliers.reduce((a, s) => a + Math.max(0, supplierBalance(db, s.id).due), 0);
  return (
    <div className="page">
      <Header title="Suppliers" ur="سپلائر" onBack={back} right={<button className="icon-btn" onClick={() => setEdit({})}><Plus size={22} /></button>} />
      <div className="pad-x stack">
        <Card className="ep-hero amber"><small>Total you owe suppliers</small><b>{fmt(totalDue)}</b></Card>
        {db.suppliers.length === 0 ? <Empty icon={Truck} text="No suppliers yet" /> : (
          <div className="list">
            {db.suppliers.map((s) => {
              const b = supplierBalance(db, s.id);
              return (
                <button key={s.id} className="list-item" onClick={() => go('supplier', { id: s.id })}>
                  <span className="li-icon"><Truck size={20} /></span>
                  <span className="li-main"><b>{s.name}</b><small>{s.phone} · bought {fmt(b.total)}</small></span>
                  <span className="li-end">{b.due > 0 ? <><small>Owe</small><b className="red-t">{fmt(b.due)}</b></> : <Badge tone="green">Clear</Badge>}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <SupplierSheet s={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function SupplierSheet({ s, onClose }) {
  const { act } = useStore();
  const { attempt } = useUI();
  const [f, setF] = useState({});
  useEffect(() => { if (s) setF({ name: '', phone: '', address: '', note: '', ...s }); }, [s]);
  if (!s) return null;
  const save = () => { if (!f.name.trim()) return; if (attempt(() => act('saveSupplier', f), 'Supplier saved')) onClose(); };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Sheet open onClose={onClose} title={s.id ? 'Edit supplier' : 'New supplier'} footer={<button className="btn primary big block" onClick={save}>Save</button>}>
      <Field label="Supplier name"><Input value={f.name} onChange={set('name')} /></Field>
      <Field label="Phone"><Input inputMode="tel" value={f.phone} onChange={set('phone')} /></Field>
      <Field label="Address"><Input value={f.address} onChange={set('address')} /></Field>
      <Field label="Notes"><Input value={f.note} onChange={set('note')} placeholder="What they supply" /></Field>
    </Sheet>
  );
}

export function SupplierPage({ id }) {
  const { db, act } = useStore();
  const { back } = useNav();
  const { attempt, confirm } = useUI();
  const [edit, setEdit] = useState(null);
  const [buy, setBuy] = useState(false);
  const [pay, setPay] = useState(false);
  const s = db.suppliers.find((x) => x.id === id);
  if (!s) return null;
  const b = supplierBalance(db, id);
  const hist = [
    ...db.purchases.filter((p) => p.supplierId === id).map((p) => ({ ...p, kind: 'purchase' })),
    ...db.supplierPayments.filter((p) => p.supplierId === id).map((p) => ({ ...p, kind: 'supplierPayment' })),
  ].sort((a, b2) => b2.at - a.at);
  const cancel = async (x) => {
    if (await confirm({ title: 'Cancel this entry?', message: 'Stock and money will be reversed. It stays in history.', danger: true, okText: 'Cancel it' }))
      attempt(() => act('cancel', x.kind, x.id, 'Wrong entry'), 'Entry cancelled');
  };
  return (
    <div className="page">
      <Header title={s.name} sub={s.note} onBack={back} right={<button className="icon-btn" onClick={() => setEdit(s)}><Pencil size={20} /></button>} />
      <div className="pad-x stack">
        <Card>
          {s.phone && <a className="row gap center-v line" href={`tel:${s.phone}`}><Phone size={18} /> {s.phone}</a>}
          {s.address && <div className="row gap center-v line"><MapPin size={18} /> {s.address}</div>}
          <div className="money3">
            <div><small>Bought</small><b>{fmt(b.total)}</b></div>
            <div><small>Paid</small><b className="green-t">{fmt(b.paid)}</b></div>
            <div><small>You owe</small><b className={b.due > 0 ? 'red-t' : ''}>{fmt(b.due)}</b></div>
          </div>
        </Card>
        <div className="row gap">
          <button className="btn primary grow" onClick={() => setBuy(true)}><ShoppingCart size={20} /> New purchase</button>
          <button className="btn ghost grow" onClick={() => setPay(true)}><Wallet size={20} /> Pay</button>
        </div>
        <Section title="History" ur="ریکارڈ">
          {hist.length === 0 ? <p className="muted">No purchases yet.</p> : hist.map((x) => (
            <Card key={x.id} className={x.cancelled ? 'cancelled' : ''}>
              <div className="row between">
                <b>{x.kind === 'purchase' ? `Purchase ${fmt(x.total)}` : `Payment ${fmt(x.amount)}`}</b>
                {x.cancelled ? <Badge tone="red">Cancelled</Badge> : <button className="link red-t" onClick={() => cancel(x)}>Cancel</button>}
              </div>
              {x.kind === 'purchase' && <small className="block">{x.items.map((i) => `${i.qty}× ${i.name} @ ${fmt(i.cost)}`).join(', ')}</small>}
              <small className="muted">{fmtDT(x.at)} · {x.kind === 'purchase' ? `paid ${fmt(x.paid)} by ${accName(x.method)}` : accName(x.method)}</small>
            </Card>
          ))}
        </Section>
      </div>
      <SupplierSheet s={edit} onClose={() => setEdit(null)} />
      <PurchaseSheet open={buy} supplierId={id} onClose={() => setBuy(false)} />
      <PaySupplierSheet open={pay} supplierId={id} due={b.due} onClose={() => setPay(false)} />
    </div>
  );
}

function PurchaseSheet({ open, supplierId, onClose }) {
  const { db, act } = useStore();
  const { attempt } = useUI();
  const [items, setItems] = useState([]);
  const [pid, setPid] = useState('');
  const [paid, setPaid] = useState('');
  const [method, setMethod] = useState('cash');
  const total = items.reduce((a, i) => a + num(i.qty) * num(i.cost), 0);
  const addItem = (v) => { const p = db.products.find((x) => x.id === v); if (p && !items.some((i) => i.productId === v)) setItems([...items, { productId: v, qty: 1, cost: p.cost }]); setPid(''); };
  const upd = (k, patch) => setItems(items.map((i, j) => (j === k ? { ...i, ...patch } : i)));
  const save = () => { if (attempt(() => act('addPurchase', supplierId, { items, paid: paid === '' ? total : num(paid), method }), 'Purchase saved · stock added')) { setItems([]); setPaid(''); onClose(); } };
  return (
    <Sheet open={open} onClose={onClose} title="New purchase (stock in)" footer={<button className="btn primary big block" onClick={save} disabled={!items.length}>Save purchase {fmt(total)}</button>}>
      <Field label="Add product"><Select value={pid} onChange={addItem} placeholder="— Choose product —" options={db.products.map((p) => ({ value: p.id, label: `${p.name} (${p.stock} in stock)` }))} /></Field>
      {items.map((i, k) => (
        <div key={i.productId} className="cart-row">
          <div className="cart-name"><b>{db.products.find((p) => p.id === i.productId)?.name}</b><button className="icon-btn sm" onClick={() => setItems(items.filter((_, j) => j !== k))}><Trash2 size={18} /></button></div>
          <div className="row gap center-v"><Stepper value={i.qty} onChange={(q) => upd(k, { qty: q })} min={1} /><span className="muted">×</span><MoneyInput value={i.cost} onChange={(c) => upd(k, { cost: c })} /></div>
        </div>
      ))}
      {items.length > 0 && <>
        <div className="total-row"><span>Total</span><b>{fmt(total)}</b></div>
        <Field label="Paid now" hint="Leave as is if fully paid. Rest goes to supplier balance."><MoneyInput value={paid === '' ? String(total) : paid} onChange={setPaid} /></Field>
        <Field label="Paid from"><AccountPicker value={method} onChange={setMethod} /></Field>
      </>}
    </Sheet>
  );
}

function PaySupplierSheet({ open, supplierId, due, onClose }) {
  const { act } = useStore();
  const { attempt } = useUI();
  const [amt, setAmt] = useState('');
  const [method, setMethod] = useState('cash');
  useEffect(() => { if (open) setAmt(String(Math.max(0, due))); }, [open, due]);
  const save = () => { if (num(amt) <= 0) return; if (attempt(() => act('paySupplier', supplierId, amt, method, ''), 'Payment saved')) onClose(); };
  return (
    <Sheet open={open} onClose={onClose} title="Pay supplier" footer={<button className="btn primary big block" onClick={save}>Pay {fmt(amt)}</button>}>
      <p className="muted">You owe: <b className="red-t">{fmt(due)}</b></p>
      <Field label="Amount"><MoneyInput value={amt} onChange={setAmt} /></Field>
      <Field label="Paid from"><AccountPicker value={method} onChange={setMethod} /></Field>
    </Sheet>
  );
}
