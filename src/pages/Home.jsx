import React from 'react';
import { ShoppingBag, Wrench, Wallet, Receipt, Banknote, Landmark, Smartphone, AlertTriangle, ChevronRight, Lock, Users, Clock } from 'lucide-react';
import { useStore, balances, fmt, startOfDay, customerStatus, customerMoney, STATUS, fmtDT, REPAIR_STEPS } from '../store.jsx';
import { Bi, Card, Section, Badge } from '../ui.jsx';
import { useNav } from '../nav.js';

export function Balances({ onClick }) {
  const { db } = useStore();
  const b = balances(db);
  const items = [
    { id: 'cash', en: 'Cash', ur: 'نقد', icon: Banknote, tone: 'green' },
    { id: 'easypaisa', en: 'EasyPaisa', ur: 'ایزی پیسہ', icon: Smartphone, tone: 'ep' },
    { id: 'bank', en: 'Bank', ur: 'بینک', icon: Landmark, tone: 'blue' },
  ];
  return (
    <div className="bal-row" onClick={onClick}>
      {items.map((i) => (
        <div key={i.id} className={`bal ${i.tone}`}>
          <i.icon size={20} />
          <small><Bi en={i.en} ur={i.ur} inline /></small>
          <b>{fmt(b[i.id])}</b>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const { db, me } = useStore();
  const { go, tab } = useNav();
  const sod = startOfDay();
  const today = (list) => list.filter((x) => x.at >= sod && !x.cancelled);
  const custToday = db.customers.filter((c) => c.at >= sod && !c.deleted).length;
  const openRepairs = db.repairs.filter((r) => !r.cancelled && r.status !== 'delivered');
  const lowStock = db.products.filter((p) => p.stock <= p.minStock);
  const pending = db.customers
    .filter((c) => !c.deleted)
    .map((c) => ({ c, st: customerStatus(db, c.id), due: customerMoney(db, c.id).due }))
    .filter((x) => x.st !== 'completed')
    .sort((a, b) => b.c.at - a.c.at)
    .slice(0, 6);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const quick = [
    { en: 'Sale', ur: 'فروخت', icon: ShoppingBag, tone: 'sale', on: () => go('add', { preset: 'sale' }) },
    { en: 'Repair', ur: 'مرمت', icon: Wrench, tone: 'repair', on: () => go('add', { preset: 'repair' }) },
    { en: 'EasyPaisa', ur: 'ایزی پیسہ', icon: Wallet, tone: 'ep', on: () => go('add', { preset: 'ep' }) },
    { en: 'Expense', ur: 'خرچہ', icon: Receipt, tone: 'exp', on: () => go('expenses', { openAdd: true }) },
  ];

  return (
    <div className="page home">
      <div className="hero">
        <div className="hero-top">
          <div>
            <small>{greet},</small>
            <h1>{me.name.split(' ')[0]} 👋</h1>
          </div>
          <button className="avatar" onClick={() => go('profile')}>{me.name[0]}</button>
        </div>
        <p className="hero-shop">{db.settings.shopName} · {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
        <Balances onClick={() => go('cash')} />
      </div>

      <div className="quick">
        {quick.map((q) => (
          <button key={q.en} className={`quick-btn ${q.tone}`} onClick={q.on}>
            <span className="qi"><q.icon size={26} /></span>
            <Bi en={q.en} ur={q.ur} />
          </button>
        ))}
      </div>

      <Section title="Today" ur="آج">
        <div className="stats">
          <Stat icon={Users} label="Customers" value={custToday} onClick={() => tab('customers')} />
          <Stat icon={ShoppingBag} label="Sales" value={today(db.sales).length} onClick={() => go('sales')} />
          <Stat icon={Wrench} label="Open repairs" value={openRepairs.length} onClick={() => go('repairs')} />
          <Stat icon={Wallet} label="EasyPaisa" value={today(db.ep).length} onClick={() => go('easypaisa')} />
        </div>
      </Section>

      {lowStock.length > 0 && db.settings.lowStockAlert && (
        <Card className="alert-card" onClick={() => go('inventory', { filter: 'low' })}>
          <AlertTriangle size={24} />
          <div className="grow"><b>{lowStock.length} item{lowStock.length > 1 ? 's' : ''} running low</b><small>{lowStock.slice(0, 3).map((p) => p.name).join(', ')}{lowStock.length > 3 ? '…' : ''}</small></div>
          <ChevronRight size={20} />
        </Card>
      )}

      {me.role === 'owner' && (
        <Card className="report-card" onClick={() => go('reports')}>
          <span className="qi"><Lock size={22} /></span>
          <div className="grow"><b>Profit & Loss reports</b><small>Password protected · <span lang="ur">منافع / نقصان</span></small></div>
          <ChevronRight size={20} />
        </Card>
      )}

      <Section title="Pending work" ur="باقی کام" right={<button className="link" onClick={() => tab('customers')}>See all</button>}>
        {pending.length === 0 ? <p className="muted pad">All work is complete. Shabash! 🎉</p> : (
          <div className="list">
            {pending.map(({ c, st, due }) => {
              const r = db.repairs.find((x) => x.customerId === c.id && !x.cancelled && x.status !== 'delivered');
              return (
                <button key={c.id} className="list-item" onClick={() => go('customer', { id: c.id })}>
                  <span className={`li-icon ${r ? 'repair' : 'due'}`}>{r ? <Wrench size={20} /> : <Clock size={20} />}</span>
                  <span className="li-main">
                    <b>{c.name || c.phone || `Customer #${c.no}`}</b>
                    <small>{r ? `${r.model} · ${REPAIR_STEPS.find((s) => s.id === r.status)?.en}` : `Due ${fmt(due)}`} · {fmtDT(c.at)}</small>
                  </span>
                  <Badge tone={STATUS[st].tone}>{STATUS[st].en}</Badge>
                </button>
              );
            })}
          </div>
        )}
      </Section>
    </div>
  );
}

function Stat({ icon: Icon, label, value, onClick }) {
  return (
    <button className="stat" onClick={onClick}>
      <Icon size={20} />
      <b>{value}</b>
      <small>{label}</small>
    </button>
  );
}
