import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavCtx } from './nav.js';
import { Home as HomeIcon, Users, Plus, Package, LayoutGrid, Lock, Smartphone, User, KeyRound, Eye, EyeOff } from 'lucide-react';
import { useStore } from './store.jsx';
import { useUI, Bi } from './ui.jsx';
import Home from './pages/Home.jsx';
import { CustomersPage, AddCustomerPage, CustomerPage } from './pages/Customers.jsx';
import { SalesPage, RepairsPage, EasyPaisaPage } from './pages/Work.jsx';
import { InventoryPage, ProductPage, SuppliersPage, SupplierPage } from './pages/Stock.jsx';
import { ExpensesPage, CashPage } from './pages/Money.jsx';
import { MorePage, EmployeesPage, ReportsPage, ProfilePage, SettingsPage, ActivityPage } from './pages/Admin.jsx';


const SCREENS = {
  home: Home, customers: CustomersPage, add: AddCustomerPage, customer: CustomerPage,
  sales: SalesPage, repairs: RepairsPage, easypaisa: EasyPaisaPage,
  inventory: InventoryPage, product: ProductPage, suppliers: SuppliersPage, supplier: SupplierPage,
  expenses: ExpensesPage, cash: CashPage,
  more: MorePage, employees: EmployeesPage, reports: ReportsPage, profile: ProfilePage, settings: SettingsPage, activity: ActivityPage,
};
const OWNER_ONLY = new Set(['employees', 'reports', 'settings', 'suppliers', 'supplier', 'activity']);
const TABS = ['home', 'customers', 'inventory', 'more'];

export default function App() {
  const { me } = useStore();
  return <div className="phone">{me ? <Shell key={me.id} /> : <Login />}</div>;
}

function Shell() {
  const { me } = useStore();
  const [stack, setStack] = useState([{ name: 'home' }]);
  const hist = useRef(true);
  const scroller = useRef();

  useEffect(() => {
    const onPop = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = useCallback((name, params = {}) => {
    try { window.history.pushState({ n: name }, ''); hist.current = true; } catch { hist.current = false; }
    setStack((s) => [...s, { name, params }]);
  }, []);
  const back = useCallback(() => {
    if (hist.current) { try { window.history.back(); return; } catch { /* fall through */ } }
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }, []);
  const tab = useCallback((name) => setStack([{ name }]), []);
  const replace = useCallback((name, params = {}) => setStack((s) => [...s.slice(0, -1), { name, params }]), []);

  const cur = stack[stack.length - 1];
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [cur]);

  let Screen = SCREENS[cur.name] || Home;
  const blocked = OWNER_ONLY.has(cur.name) && me.role !== 'owner';
  const rootTab = TABS.includes(stack[0].name) ? stack[0].name : 'home';
  const hideNav = cur.name === 'add';

  return (
    <NavCtx.Provider value={{ go, back, tab, replace, canBack: stack.length > 1 }}>
      <main className={`screen ${hideNav ? 'no-nav' : ''}`} ref={scroller}>
        {blocked ? <NoAccess onBack={back} /> : <Screen {...cur.params} />}
      </main>
      {!hideNav && (
        <nav className="bottom-nav">
          <NavBtn icon={HomeIcon} en="Home" ur="ہوم" on={rootTab === 'home' && stack.length === 1} onClick={() => tab('home')} />
          <NavBtn icon={Users} en="Customers" ur="گاہک" on={rootTab === 'customers' && stack.length === 1} onClick={() => tab('customers')} />
          <div className="fab-slot">
            <button className="fab" onClick={() => go('add')} aria-label="Add new customer"><Plus size={32} strokeWidth={2.6} /></button>
          </div>
          <NavBtn icon={Package} en="Stock" ur="اسٹاک" on={rootTab === 'inventory' && stack.length === 1} onClick={() => tab('inventory')} />
          <NavBtn icon={LayoutGrid} en="More" ur="مزید" on={rootTab === 'more' && stack.length === 1} onClick={() => tab('more')} />
        </nav>
      )}
    </NavCtx.Provider>
  );
}

function NavBtn({ icon: Icon, en, ur, on, onClick }) {
  return (
    <button className={`nav-btn ${on ? 'on' : ''}`} onClick={onClick}>
      <Icon size={24} strokeWidth={on ? 2.4 : 2} />
      <Bi en={en} ur={ur} />
    </button>
  );
}

function NoAccess({ onBack }) {
  return (
    <div className="center-screen">
      <div className="lock-circle"><Lock size={36} /></div>
      <h2>Owner only</h2>
      <p className="muted">Yeh hissa sirf maalik (owner) ke liye hai.</p>
      <button className="btn primary" onClick={onBack}>Go back</button>
    </div>
  );
}

function Login() {
  const { login, db } = useStore();
  const { notify } = useUI();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');

  const submit = (e, user = u, pass = p) => {
    e?.preventDefault();
    try { login(user, pass); notify('Welcome! Khush aamdeed'); } catch (ex) { setErr(ex.message); }
  };

  return (
    <div className="login">
      <div className="login-hero">
        <div className="logo"><Smartphone size={40} /></div>
        <h1>{db.settings.shopName}</h1>
        <p>Mobile shop manager · <span lang="ur">موبائل شاپ</span></p>
      </div>
      <form className="login-card" onSubmit={submit}>
        <h2>Login <span className="ur-inline">· لاگ ان</span></h2>
        <label className="field">
          <span className="field-label">Login ID</span>
          <div className="input-icon"><User size={20} /><input className="input" autoCapitalize="none" autoComplete="username" value={u} onChange={(e) => { setU(e.target.value); setErr(''); }} placeholder="e.g. ali" /></div>
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <div className="input-icon"><KeyRound size={20} /><input className="input" type={show ? 'text' : 'password'} autoComplete="current-password" value={p} onChange={(e) => { setP(e.target.value); setErr(''); }} placeholder="••••" />
            <button type="button" className="eye" onClick={() => setShow(!show)} aria-label="Show password">{show ? <EyeOff size={20} /> : <Eye size={20} />}</button></div>
        </label>
        {err && <div className="alert err">{err}</div>}
        <button className="btn primary big block" type="submit" disabled={!u || !p}>Login</button>
        <div className="demo">
          <span>Try the demo · <span lang="ur">ڈیمو</span></span>
          <div className="row gap">
            <button type="button" className="btn ghost grow" onClick={() => submit(null, 'owner', '1234')}>Owner<small>owner / 1234</small></button>
            <button type="button" className="btn ghost grow" onClick={() => submit(null, 'ali', '1111')}>Worker<small>ali / 1111</small></button>
          </div>
        </div>
      </form>
    </div>
  );
}
