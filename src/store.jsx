import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { sha256 } from './sha256.js';

/*
  Frontend-only data layer. Everything is kept in localStorage so every page works
  without a backend. Each function in `actions` mirrors a future API endpoint.
*/

const KEY = 'sjmm_db_v1';
const SESSION = 'sjmm_session_v1';
const BACKUPS = 'sjmm_backups_v1';
export const DAY = 864e5;

export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
export const newSalt = () => Math.random().toString(36).slice(2, 12);
export const hashPw = (pw, salt) => sha256(salt + ':' + pw);

let clock = null; // used only while generating demo data
const ts = () => clock ?? Date.now();

export const ACCOUNTS = [
  { id: 'cash', en: 'Cash', ur: 'نقد' },
  { id: 'easypaisa', en: 'EasyPaisa', ur: 'ایزی پیسہ' },
  { id: 'bank', en: 'Bank', ur: 'بینک' },
];
export const accName = (id) => ACCOUNTS.find((a) => a.id === id)?.en || id;

export const REPAIR_STEPS = [
  { id: 'received', en: 'Received', ur: 'وصول' },
  { id: 'in_progress', en: 'Working', ur: 'کام جاری' },
  { id: 'repaired', en: 'Ready', ur: 'تیار' },
  { id: 'delivered', en: 'Delivered', ur: 'واپس' },
];

/* ---------------------------------- helpers --------------------------------- */

export const fmt = (n) => 'Rs ' + Math.round(Number(n) || 0).toLocaleString('en-PK');
export const num = (v) => { const n = parseFloat(String(v).replace(/,/g, '')); return isNaN(n) ? 0 : n; };
export const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const fmtDate = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtTime = (t) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const fmtDT = (t) => {
  const sod = startOfDay();
  if (t >= sod) return 'Today, ' + fmtTime(t);
  if (t >= sod - DAY) return 'Yesterday, ' + fmtTime(t);
  return fmtDate(t) + ', ' + fmtTime(t);
};

export function epFee(settings, amount) {
  const a = num(amount);
  if (!a) return 0;
  const r = [...settings.epRates].sort((x, y) => x.upto - y.upto).find((x) => a <= x.upto);
  return r ? r.fee : Math.round(a * 0.01);
}

export function balances(d) {
  const b = { ...d.settings.opening };
  for (const l of d.ledger) b[l.account] = (b[l.account] || 0) + l.amount;
  return b;
}

const live = (x) => !x.cancelled;

export function customerMoney(d, cid) {
  const sales = d.sales.filter((s) => s.customerId === cid && live(s));
  const repairs = d.repairs.filter((r) => r.customerId === cid && live(r));
  const pays = d.payments.filter((p) => p.customerId === cid && live(p));
  const billed = sales.reduce((a, s) => a + s.total, 0) + repairs.reduce((a, r) => a + r.charges, 0);
  const paid = pays.reduce((a, p) => a + p.amount, 0);
  return { billed, paid, due: Math.max(0, billed - paid) };
}

export function customerStatus(d, cid) {
  const reps = d.repairs.filter((r) => r.customerId === cid && live(r));
  if (reps.some((r) => r.status === 'received')) return 'pending';
  if (reps.some((r) => r.status === 'in_progress')) return 'in_progress';
  if (reps.some((r) => r.status === 'repaired')) return 'ready';
  const { due } = customerMoney(d, cid);
  if (due > 0) return 'due';
  return 'completed';
}

export const STATUS = {
  pending: { en: 'Pending', ur: 'باقی', tone: 'amber' },
  in_progress: { en: 'In progress', ur: 'کام جاری', tone: 'blue' },
  ready: { en: 'Ready', ur: 'تیار', tone: 'teal' },
  due: { en: 'Payment due', ur: 'بقایا', tone: 'red' },
  completed: { en: 'Completed', ur: 'مکمل', tone: 'green' },
};

export function supplierBalance(d, sid) {
  const pur = d.purchases.filter((p) => p.supplierId === sid && live(p));
  const pays = d.supplierPayments.filter((p) => p.supplierId === sid && live(p));
  const total = pur.reduce((a, p) => a + p.total, 0);
  const paid = pur.reduce((a, p) => a + p.paid, 0) + pays.reduce((a, p) => a + p.amount, 0);
  return { total, paid, due: total - paid };
}

export const userName = (d, id) => d.users.find((u) => u.id === id)?.name || '—';

/* --------------------------------- actions ---------------------------------- */
// Every action receives a mutable draft copy `d` and the logged-in user `me`.

function log(d, me, text) {
  d.activity.unshift({ id: uid(), userId: me?.id, text, at: ts() });
  if (d.activity.length > 800) d.activity.length = 800;
}
function ledger(d, me, account, amount, type, ref, note) {
  if (!amount) return;
  d.ledger.push({ id: uid(), account, amount, type, ref, note, at: ts(), by: me?.id });
}
function stockMove(d, me, productId, qty, reason, note, ref) {
  const p = d.products.find((x) => x.id === productId);
  if (!p) return;
  p.stock += qty;
  d.stockMoves.push({ id: uid(), productId, qty, reason, note, ref, at: ts(), by: me?.id });
}
function custLabel(c) { return c?.name || c?.phone || 'Walk-in customer'; }

export const actions = {
  addCustomer(d, me, f) {
    const c = { id: uid(), no: (d.customers.reduce((m, x) => Math.max(m, x.no || 0), 0) || 1000) + 1, name: f.name?.trim() || '', phone: f.phone?.trim() || '', requirement: f.requirement?.trim() || '', ops: { ...f.ops }, at: ts(), by: me.id };
    d.customers.push(c);
    log(d, me, `Added customer #${c.no} ${custLabel(c)}`);
    if (f.ops.sale && f.sale.items.length) actions.addSale(d, me, c.id, f.sale);
    if (f.ops.repair && (f.repair.model || f.repair.problem)) actions.addRepair(d, me, c.id, f.repair);
    if (f.ops.ep && num(f.ep.amount) > 0) actions.addEP(d, me, c.id, f.ep);
    return c.id;
  },
  editCustomer(d, me, id, f) {
    const c = d.customers.find((x) => x.id === id);
    Object.assign(c, { name: f.name.trim(), phone: f.phone.trim(), requirement: f.requirement.trim() });
    log(d, me, `Edited customer #${c.no}`);
  },
  deleteCustomer(d, me, id) {
    if (me.role !== 'owner') throw new Error('Only the owner can delete customers');
    const c = d.customers.find((x) => x.id === id);
    c.deleted = true; c.deletedAt = ts(); c.deletedBy = me.id; // soft delete keeps money history
    log(d, me, `Deleted customer #${c.no} ${custLabel(c)}`);
  },
  addPayment(d, me, customerId, amount, method, note, ref) {
    amount = num(amount);
    if (amount <= 0) return;
    const p = { id: uid(), customerId, amount, method, note, ref, at: ts(), by: me.id };
    d.payments.push(p);
    ledger(d, me, method, amount, 'customer_payment', p.id, note || 'Customer payment');
    return p;
  },
  addSale(d, me, customerId, f) {
    const items = f.items.filter((i) => num(i.qty) > 0).map((i) => {
      const p = d.products.find((x) => x.id === i.productId);
      return { productId: i.productId, name: p?.name || i.name, qty: num(i.qty), price: num(i.price), cost: p?.cost || 0 };
    });
    if (!items.length) throw new Error('Select at least one product');
    for (const i of items) {
      const p = d.products.find((x) => x.id === i.productId);
      if (p && p.stock < i.qty) throw new Error(`Only ${p.stock} "${p.name}" in stock`);
    }
    const total = items.reduce((a, i) => a + i.qty * i.price, 0);
    const s = { id: uid(), customerId, items, total, at: ts(), by: me.id };
    d.sales.push(s);
    for (const i of items) stockMove(d, me, i.productId, -i.qty, 'sale', 'Sold', s.id);
    const paid = Math.min(num(f.paid ?? total), total);
    if (paid > 0) actions.addPayment(d, me, customerId, paid, f.method || 'cash', 'Accessories sale', s.id);
    log(d, me, `Sale ${fmt(total)} (${items.length} item${items.length > 1 ? 's' : ''})`);
    return s;
  },
  addRepair(d, me, customerId, f) {
    const r = { id: uid(), customerId, model: f.model?.trim() || '', problem: f.problem?.trim() || '', charges: num(f.charges), parts: [], technicianId: f.technicianId || '', status: 'received', times: { received: ts() }, note: f.note || '', at: ts(), by: me.id };
    d.repairs.push(r);
    if (num(f.advance) > 0) actions.addPayment(d, me, customerId, num(f.advance), f.method || 'cash', 'Repair advance', r.id);
    log(d, me, `Repair job: ${r.model} – ${r.problem}`);
    return r;
  },
  setRepair(d, me, id, patch) {
    const r = d.repairs.find((x) => x.id === id);
    if (patch.status && patch.status !== r.status) { r.times[patch.status] = ts(); log(d, me, `Repair ${r.model} → ${REPAIR_STEPS.find((s) => s.id === patch.status)?.en}`); }
    Object.assign(r, patch);
  },
  addRepairPart(d, me, id, part) {
    const r = d.repairs.find((x) => x.id === id);
    const p = part.productId && d.products.find((x) => x.id === part.productId);
    if (p && p.stock < 1) throw new Error(`"${p.name}" is out of stock`);
    const item = { id: uid(), productId: p?.id || '', name: p?.name || part.name, cost: p ? p.cost : num(part.cost) };
    r.parts.push(item);
    if (p) stockMove(d, me, p.id, -1, 'repair', 'Used in repair ' + r.model, r.id);
    log(d, me, `Part used: ${item.name} for ${r.model}`);
  },
  addEP(d, me, customerId, f) {
    const amount = num(f.amount), charge = num(f.charge);
    if (amount <= 0) throw new Error('Enter amount');
    const t = { id: uid(), customerId, type: f.type, account: f.account?.trim() || '', amount, charge, at: ts(), by: me.id };
    d.ep.push(t);
    if (t.type === 'deposit') {
      // customer gives cash, shop sends money from its EasyPaisa account
      ledger(d, me, 'cash', amount + charge, 'ep_deposit', t.id, 'EasyPaisa deposit (cash in)');
      ledger(d, me, 'easypaisa', -amount, 'ep_deposit', t.id, 'Sent to ' + t.account);
    } else {
      // customer receives cash, money comes to shop EasyPaisa account
      ledger(d, me, 'easypaisa', amount, 'ep_withdraw', t.id, 'Received from ' + t.account);
      ledger(d, me, 'cash', -amount + charge, 'ep_withdraw', t.id, 'EasyPaisa withdrawal (cash out)');
    }
    log(d, me, `EasyPaisa ${t.type} ${fmt(amount)} (fee ${fmt(charge)})`);
    return t;
  },
  cancel(d, me, kind, id, reason) {
    if (me.role !== 'owner') throw new Error('Only the owner can cancel');
    const list = { sale: d.sales, repair: d.repairs, ep: d.ep, payment: d.payments, expense: d.expenses, purchase: d.purchases, supplierPayment: d.supplierPayments }[kind];
    const x = list.find((i) => i.id === id);
    if (!x || x.cancelled) return;
    x.cancelled = { at: ts(), by: me.id, reason: reason || '' };
    // reverse money (history is never deleted)
    const refs = new Set([id]);
    if (kind === 'sale' || kind === 'repair') d.payments.filter((p) => p.ref === id && live(p)).forEach((p) => { p.cancelled = { ...x.cancelled }; refs.add(p.id); });
    for (const l of d.ledger.filter((l) => refs.has(l.ref) && !l.reversal)) {
      ledger(d, me, l.account, -l.amount, 'reversal', l.ref, 'Cancelled: ' + (l.note || l.type));
      d.ledger[d.ledger.length - 1].reversal = true;
    }
    // reverse stock
    for (const m of d.stockMoves.filter((m) => m.ref === id && !m.reversal)) {
      stockMove(d, me, m.productId, -m.qty, 'reversal', 'Cancelled ' + kind, id);
      d.stockMoves[d.stockMoves.length - 1].reversal = true;
    }
    log(d, me, `Cancelled ${kind}${reason ? ' – ' + reason : ''}`);
  },
  saveProduct(d, me, f) {
    const data = { name: f.name.trim(), category: f.category, cost: num(f.cost), price: num(f.price), minStock: num(f.minStock) };
    if (f.id) { Object.assign(d.products.find((p) => p.id === f.id), data); log(d, me, `Edited product ${data.name}`); return; }
    const p = { id: uid(), ...data, stock: 0, at: ts() };
    d.products.push(p);
    if (num(f.stock)) stockMove(d, me, p.id, num(f.stock), 'adjust', 'Opening stock');
    log(d, me, `Added product ${p.name}`);
  },
  adjustStock(d, me, productId, qty, note) {
    const p = d.products.find((x) => x.id === productId);
    if (p.stock + num(qty) < 0) throw new Error('Stock cannot go below 0');
    stockMove(d, me, productId, num(qty), 'adjust', note || 'Manual adjustment');
    log(d, me, `Stock ${num(qty) > 0 ? '+' : ''}${num(qty)} ${p.name} (${note || 'manual'})`);
  },
  saveSupplier(d, me, f) {
    const data = { name: f.name.trim(), phone: f.phone.trim(), address: f.address?.trim() || '', note: f.note?.trim() || '' };
    if (f.id) Object.assign(d.suppliers.find((s) => s.id === f.id), data);
    else d.suppliers.push({ id: uid(), ...data, at: ts() });
    log(d, me, `${f.id ? 'Edited' : 'Added'} supplier ${data.name}`);
  },
  addPurchase(d, me, supplierId, f) {
    const items = f.items.filter((i) => num(i.qty) > 0).map((i) => ({ productId: i.productId, name: d.products.find((p) => p.id === i.productId)?.name, qty: num(i.qty), cost: num(i.cost) }));
    if (!items.length) throw new Error('Add at least one product');
    const total = items.reduce((a, i) => a + i.qty * i.cost, 0);
    const paid = Math.min(num(f.paid), total);
    const p = { id: uid(), supplierId, items, total, paid, method: f.method, at: ts(), by: me.id };
    d.purchases.push(p);
    for (const i of items) {
      stockMove(d, me, i.productId, i.qty, 'purchase', 'Bought from supplier', p.id);
      d.products.find((x) => x.id === i.productId).cost = i.cost;
    }
    ledger(d, me, f.method, -paid, 'purchase', p.id, 'Paid to supplier ' + (d.suppliers.find((s) => s.id === supplierId)?.name || ''));
    log(d, me, `Purchase ${fmt(total)} from ${d.suppliers.find((s) => s.id === supplierId)?.name}`);
  },
  paySupplier(d, me, supplierId, amount, method, note) {
    const sp = { id: uid(), supplierId, amount: num(amount), method, note, at: ts(), by: me.id };
    d.supplierPayments.push(sp);
    ledger(d, me, method, -sp.amount, 'supplier_payment', sp.id, 'Supplier payment ' + (d.suppliers.find((s) => s.id === supplierId)?.name || ''));
    log(d, me, `Paid supplier ${fmt(sp.amount)}`);
  },
  addExpense(d, me, f) {
    const e = { id: uid(), title: f.title.trim() || f.category, category: f.category, amount: num(f.amount), method: f.method, note: f.note?.trim() || '', at: ts(), by: me.id };
    if (e.amount <= 0) throw new Error('Enter amount');
    d.expenses.push(e);
    ledger(d, me, e.method, -e.amount, 'expense', e.id, 'Expense: ' + e.title);
    log(d, me, `Expense ${e.title} ${fmt(e.amount)}`);
  },
  transfer(d, me, from, to, amount, note) {
    amount = num(amount);
    if (amount <= 0 || from === to) throw new Error('Check amount and accounts');
    const ref = uid();
    ledger(d, me, from, -amount, 'transfer', ref, note || `To ${accName(to)}`);
    ledger(d, me, to, amount, 'transfer', ref, note || `From ${accName(from)}`);
    log(d, me, `Moved ${fmt(amount)} ${accName(from)} → ${accName(to)}`);
  },
  manualEntry(d, me, account, amount, note) {
    if (me.role !== 'owner') throw new Error('Only the owner can do this');
    ledger(d, me, account, num(amount), num(amount) > 0 ? 'money_in' : 'money_out', uid(), note);
    log(d, me, `Manual ${num(amount) > 0 ? 'money in' : 'money out'} ${fmt(Math.abs(num(amount)))} (${accName(account)})`);
  },
  dailyClosing(d, me, actual, adjust) {
    const expected = balances(d);
    const diff = {};
    for (const a of ACCOUNTS) diff[a.id] = num(actual[a.id]) - (expected[a.id] || 0);
    d.closings.unshift({ id: uid(), at: ts(), by: me.id, expected, actual: Object.fromEntries(ACCOUNTS.map((a) => [a.id, num(actual[a.id])])), diff, adjusted: !!adjust });
    if (adjust) for (const a of ACCOUNTS) if (diff[a.id]) ledger(d, me, a.id, diff[a.id], 'closing_adjust', d.closings[0].id, 'Closing difference');
    log(d, me, 'Daily closing done');
  },
  saveUser(d, me, f) {
    if (me.role !== 'owner') throw new Error('Only the owner can manage employees');
    const uname = f.username.trim().toLowerCase();
    if (d.users.some((u) => u.username === uname && u.id !== f.id)) throw new Error('This login ID is already used');
    if (f.id) {
      const u = d.users.find((x) => x.id === f.id);
      Object.assign(u, { name: f.name.trim(), phone: f.phone.trim(), username: uname, role: u.role === 'owner' ? 'owner' : f.role || 'worker', title: f.title || '' });
      if (f.password) { u.salt = newSalt(); u.hash = hashPw(f.password, u.salt); }
    } else {
      if (!f.password || f.password.length < 4) throw new Error('Password must be at least 4 characters');
      const salt = newSalt();
      d.users.push({ id: uid(), name: f.name.trim(), phone: f.phone.trim(), username: uname, role: 'worker', title: f.title || '', salt, hash: hashPw(f.password, salt), active: true, at: ts() });
    }
    log(d, me, `${f.id ? 'Updated' : 'Created'} employee ${f.name}`);
  },
  toggleUser(d, me, id) {
    const u = d.users.find((x) => x.id === id);
    if (u.role === 'owner') throw new Error('Owner account cannot be blocked');
    u.active = !u.active;
    log(d, me, `${u.active ? 'Activated' : 'Blocked'} employee ${u.name}`);
  },
  updateProfile(d, me, f) {
    const u = d.users.find((x) => x.id === me.id);
    u.name = f.name.trim(); u.phone = f.phone.trim();
    log(d, me, 'Updated own profile');
  },
  changePassword(d, me, current, next) {
    const u = d.users.find((x) => x.id === me.id);
    if (hashPw(current, u.salt) !== u.hash) throw new Error('Current password is wrong');
    if (!next || next.length < 4) throw new Error('New password must be at least 4 characters');
    u.salt = newSalt(); u.hash = hashPw(next, u.salt);
    log(d, me, 'Changed own password');
  },
  saveSettings(d, me, patch) {
    if (me.role !== 'owner') throw new Error('Only the owner can change settings');
    Object.assign(d.settings, patch);
    log(d, me, 'Updated settings');
  },
};

/* --------------------------------- demo data -------------------------------- */

function emptyDB() {
  return {
    v: 1, users: [], customers: [], sales: [], repairs: [], ep: [], payments: [], products: [], stockMoves: [],
    suppliers: [], purchases: [], supplierPayments: [], expenses: [], ledger: [], closings: [], activity: [],
    settings: {
      shopName: 'SardarJi Mobile Master', phone: '0300-1234567', address: 'Main Bazaar', lang: 'both',
      opening: { cash: 25000, easypaisa: 60000, bank: 150000 },
      ops: { sale: true, repair: true, ep: true },
      productCategories: ['Chargers', 'Cables', 'Audio', 'Covers', 'Protection', 'Power Banks', 'Memory', 'Repair Parts', 'Other'],
      expenseCategories: ['Shop Rent', 'Electricity Bill', 'Salaries', 'Transport', 'Food', 'Misc'],
      repairProblems: ['Screen broken', 'Battery issue', 'Charging port', 'Not turning on', 'Water damage', 'Speaker / Mic', 'Software / Flash', 'Camera'],
      requirementChips: ['Charger', 'Cable', 'Glass protector', 'Cover', 'Handsfree', 'Screen change', 'Battery change', 'EasyPaisa'],
      epRates: [{ upto: 1000, fee: 20 }, { upto: 5000, fee: 50 }, { upto: 10000, fee: 100 }, { upto: 25000, fee: 200 }, { upto: 50000, fee: 400 }],
      lowStockAlert: true, autoBackup: true,
    },
  };
}

function demoDB() {
  const d = emptyDB();
  const mk = (name, username, pw, role, phone, title) => { const salt = newSalt(); const u = { id: uid(), name, username, role, phone, title, salt, hash: hashPw(pw, salt), active: true, at: Date.now() - 90 * DAY }; d.users.push(u); return u; };
  const owner = mk('Sardar Ji', 'owner', '1234', 'owner', '0300-1234567', 'Owner');
  const ali = mk('Ali Raza', 'ali', '1111', 'worker', '0311-2223334', 'Salesman');
  const bilal = mk('Bilal Ahmed', 'bilal', '2222', 'worker', '0322-5556667', 'Technician');
  let seedN = 7;
  const rnd = () => { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  clock = Date.now() - 45 * DAY;
  const P = (name, category, cost, price, stock, minStock) => { actions.saveProduct(d, owner, { name, category, cost, price, minStock, stock }); return d.products[d.products.length - 1]; };
  P('Fast Charger 20W', 'Chargers', 450, 800, 30, 5);
  P('Type-C Data Cable', 'Cables', 120, 300, 60, 10);
  P('iPhone Lightning Cable', 'Cables', 180, 450, 12, 5);
  P('Wireless Earbuds', 'Audio', 1400, 2500, 14, 3);
  P('Handsfree (Wired)', 'Audio', 150, 350, 40, 8);
  P('Tempered Glass', 'Protection', 40, 200, 150, 20);
  P('Back Cover', 'Covers', 100, 350, 60, 10);
  P('Power Bank 10000mAh', 'Power Banks', 2200, 3500, 8, 2);
  P('Memory Card 32GB', 'Memory', 600, 1000, 6, 4);
  const lcd = P('LCD Samsung A12', 'Repair Parts', 2800, 4500, 4, 2);
  const bat = P('Battery Infinix Hot', 'Repair Parts', 900, 1600, 6, 2);

  actions.saveSupplier(d, owner, { name: 'Hall Road Traders', phone: '0321-7778889', address: 'Hall Road, Lahore', note: 'Accessories wholesale' });
  actions.saveSupplier(d, owner, { name: 'Karachi Parts Center', phone: '0333-4445556', address: 'Saddar, Karachi', note: 'LCDs & batteries' });
  const [s1, s2] = d.suppliers;

  const names = ['Ahmed Khan', 'Usman', 'Farhan Ali', 'Sana', 'Imran', 'Hamza', 'Zeeshan', 'Ayesha', 'Kashif', 'Naveed', '', '', 'Shahid', 'Tariq', 'Rizwan', 'Fatima', 'Waqas', ''];
  const models = ['Samsung A12', 'Infinix Hot 30', 'Tecno Spark 10', 'Oppo A57', 'Vivo Y21', 'iPhone 11', 'Redmi Note 12', 'Realme C55'];
  const accs = d.products.filter((p) => p.category !== 'Repair Parts');

  for (let day = 40; day >= 0; day--) {
    const base = startOfDay(Date.now() - day * DAY) + 10 * 3600e3;
    if (day % 10 === 3) { clock = base; actions.addPurchase(d, owner, s1.id, { items: [{ productId: accs[0].id, qty: 10, cost: 450 }, { productId: accs[5].id, qty: 50, cost: 40 }, { productId: accs[1].id, qty: 20, cost: 120 }], paid: 8000, method: 'bank' }); }
    if (day === 25) { clock = base; actions.addPurchase(d, owner, s2.id, { items: [{ productId: lcd.id, qty: 3, cost: 2800 }, { productId: bat.id, qty: 5, cost: 900 }], paid: 5000, method: 'cash' }); }
    if (day === 12) { clock = base; actions.paySupplier(d, owner, s2.id, 3000, 'easypaisa', 'Part payment'); }
    if (day % 30 === 5) { clock = base; actions.addExpense(d, owner, { title: 'Shop rent', category: 'Shop Rent', amount: 25000, method: 'bank' }); }
    if (day % 30 === 8) { clock = base; actions.addExpense(d, owner, { title: 'LESCO bill', category: 'Electricity Bill', amount: 6800, method: 'cash' }); }
    if (day % 3 === 0) { clock = base + 5 * 3600e3; actions.addExpense(d, pick([ali, bilal]), { title: 'Lunch', category: 'Food', amount: 400 + Math.round(rnd() * 3) * 100, method: 'cash' }); }

    const n = day === 0 ? 4 : 2 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      clock = base + i * 1.5 * 3600e3 + rnd() * 3600e3;
      const who = pick([owner, ali, ali, bilal]);
      const ops = { sale: rnd() < 0.6, repair: rnd() < 0.35, ep: rnd() < 0.35 };
      if (!ops.sale && !ops.repair && !ops.ep) ops.sale = true;
      const items = [];
      if (ops.sale) {
        const k = 1 + Math.floor(rnd() * 2);
        for (let j = 0; j < k; j++) { const p = pick(accs); if (p.stock > 2 && !items.some((x) => x.productId === p.id)) items.push({ productId: p.id, qty: 1 + Math.floor(rnd() * 2), price: p.price }); }
        if (!items.length) ops.sale = false;
      }
      const total = items.reduce((a, x) => a + x.qty * x.price, 0);
      const charges = [1500, 2500, 3500, 5500, 800][Math.floor(rnd() * 5)];
      const amount = [2000, 5000, 3000, 10000, 1500, 20000][Math.floor(rnd() * 6)];
      const name = pick(names);
      const id = actions.addCustomer(d, who, {
        name, phone: rnd() < 0.7 ? '03' + Math.floor(100000000 + rnd() * 899999999) : '', requirement: ops.repair ? 'Repair' : ops.sale ? 'Accessories' : 'EasyPaisa', ops,
        sale: { items, paid: rnd() < 0.9 ? total : Math.round(total / 2), method: rnd() < 0.8 ? 'cash' : 'easypaisa' },
        repair: { model: pick(models), problem: pick(d.settings.repairProblems), charges, advance: rnd() < 0.6 ? 500 : 0, technicianId: bilal.id, method: 'cash' },
        ep: { type: rnd() < 0.5 ? 'deposit' : 'withdraw', account: '03' + Math.floor(100000000 + rnd() * 899999999), amount, charge: epFee(d.settings, amount) },
      });
      const r = d.repairs.find((x) => x.customerId === id);
      if (r) {
        const age = day;
        if (age >= 1) { clock += 3600e3; actions.setRepair(d, bilal, r.id, { status: 'in_progress' }); }
        if (age >= 2) { clock += DAY / 2; actions.setRepair(d, bilal, r.id, { status: 'repaired' }); if (r.problem === 'Battery issue' && bat.stock > 0) actions.addRepairPart(d, bilal, r.id, { productId: bat.id }); }
        if (age >= 3 && rnd() < 0.9) {
          clock += DAY / 3; actions.setRepair(d, ali, r.id, { status: 'delivered' });
          const { due } = customerMoney(d, id);
          if (due > 0) actions.addPayment(d, ali, id, due, 'cash', 'Repair payment');
        }
      }
    }
  }
  clock = null;
  d.activity = d.activity.slice(0, 200);
  return d;
}

/* ---------------------------------- context --------------------------------- */

const Ctx = createContext(null);

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch { /* ignore */ }
  return demoDB();
}

export function StoreProvider({ children }) {
  const [db, setDb] = useState(load);
  const [meId, setMeId] = useState(() => { try { return localStorage.getItem(SESSION) || null; } catch { return null; } });

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage full */ } }, [db]);
  useEffect(() => { try { meId ? localStorage.setItem(SESSION, meId) : localStorage.removeItem(SESSION); } catch { /* ignore */ } }, [meId]);

  // Automatic daily backup (keeps the last 7 days on this device)
  useEffect(() => {
    if (!db.settings.autoBackup) return;
    try {
      const list = JSON.parse(localStorage.getItem(BACKUPS) || '[]');
      const today = startOfDay();
      if (!list.length || list[0].at < today) {
        list.unshift({ at: Date.now(), data: db });
        localStorage.setItem(BACKUPS, JSON.stringify(list.slice(0, 7)));
      }
    } catch { /* ignore */ }
  }, [db.settings.autoBackup]); // eslint-disable-line

  const me = db.users.find((u) => u.id === meId && u.active) || null;

  const run = useCallback((name, ...args) => {
    let result;
    setDb((prev) => {
      const draft = structuredClone(prev);
      const user = draft.users.find((u) => u.id === meId);
      result = actions[name](draft, user, ...args);
      return draft;
    });
    return result;
  }, [meId]);

  // run synchronously so errors can be shown to the user
  const act = useCallback((name, ...args) => {
    const draft = structuredClone(db);
    const user = draft.users.find((u) => u.id === meId);
    const result = actions[name](draft, user, ...args); // throws on validation error
    setDb(draft);
    return result;
  }, [db, meId]);

  const login = (username, pw) => {
    const u = db.users.find((x) => x.username === username.trim().toLowerCase());
    if (!u || hashPw(pw, u.salt) !== u.hash) throw new Error('Wrong login ID or password');
    if (!u.active) throw new Error('This account is blocked. Ask the owner.');
    const d = structuredClone(db);
    log(d, u, 'Logged in');
    setDb(d);
    setMeId(u.id);
  };
  const logout = () => setMeId(null);
  const verifyOwner = (pw) => { const o = db.users.find((u) => u.id === meId); return o?.role === 'owner' && hashPw(pw, o.salt) === o.hash; };

  const backups = () => { try { return JSON.parse(localStorage.getItem(BACKUPS) || '[]'); } catch { return []; } };
  const backupNow = () => { const list = backups(); list.unshift({ at: Date.now(), data: db }); localStorage.setItem(BACKUPS, JSON.stringify(list.slice(0, 7))); };
  const restore = (data) => { if (!data?.users || !data?.settings) throw new Error('This is not a valid backup file'); setDb(data); };
  const resetDemo = () => { setDb(demoDB()); };

  const value = useMemo(() => ({ db, me, act, run, login, logout, verifyOwner, backups, backupNow, restore, resetDemo }), [db, me, act, run]); // eslint-disable-line
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
