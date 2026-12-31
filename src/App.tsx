import { useEffect, useState } from 'react';
import {
  Boxes,
  BarChart3,
  CalendarDays,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  Wrench,
  Scissors,
  Settings2,
  ShoppingBag,
  Shirt,
  UsersRound,
  WalletCards,
  X,
} from 'lucide-react';
import { LoginPage } from './components/LoginPage';
import { LoufieLogo } from './components/LoufieLogo';
import { CuttingView } from './components/views/CuttingView';
import { DashboardView } from './components/views/DashboardView';
import { InventoryView } from './components/views/InventoryView';
import { MasterDataView } from './components/views/MasterDataView';
import { ProductionView } from './components/views/ProductionView';
import { ProcessingView } from './components/views/ProcessingView';
import { RetailSalesView } from './components/views/RetailSalesView';
import { ReportsView, reportPaths } from './components/views/ReportsView';
import { TailorFinanceView } from './components/views/TailorFinanceView';
import { api } from './lib/api';
import type { User } from './types/api';

type ViewKey =
  | 'dashboard'
  | 'master'
  | 'inventory'
  | 'cutting'
  | 'processing'
  | 'production'
  | 'finance'
  | 'sales'
  | 'reports';

const navigation: Array<{
  group: string;
  items: Array<{ key: ViewKey; label: string; shortLabel: string; icon: typeof LayoutDashboard }>;
}> = [
  {
    group: 'Ringkasan',
    items: [{ key: 'dashboard', label: 'Dashboard', shortLabel: 'Ringkasan', icon: LayoutDashboard }],
  },
  {
    group: 'Alur produksi',
    items: [
      { key: 'inventory', label: 'Persediaan', shortLabel: 'Stok', icon: Boxes },
      { key: 'cutting', label: 'Cutting bahan', shortLabel: 'Cutting', icon: Scissors },
      { key: 'processing', label: 'Obras / laser', shortLabel: 'Pengolahan', icon: Wrench },
      { key: 'production', label: 'Target penjahit', shortLabel: 'Target', icon: PackageCheck },
    ],
  },
  {
    group: 'Uang & barang jadi',
    items: [
      { key: 'finance', label: 'Kasbon & upah', shortLabel: 'Upah', icon: WalletCards },
      { key: 'sales', label: 'Penjualan ecer', shortLabel: 'Penjualan', icon: ShoppingBag },
    ],
  },
  {
    group: 'Analisis',
    items: [{ key: 'reports', label: 'Laporan', shortLabel: 'Laporan', icon: BarChart3 }],
  },
  {
    group: 'Pengaturan',
    items: [{ key: 'master', label: 'Data master', shortLabel: 'Master', icon: Settings2 }],
  },
];

const workflow: Array<{ id: string; key: ViewKey; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'material', key: 'inventory', label: 'Bahan', icon: Boxes },
  { id: 'cut-pieces', key: 'cutting', label: 'Cuttingan', icon: Scissors },
  { id: 'processing', key: 'processing', label: 'Pengolahan bila wajib', icon: Wrench },
  { id: 'tailor', key: 'production', label: 'Ke penjahit', icon: UsersRound },
  { id: 'receipt', key: 'production', label: 'Terima barang jadi', icon: PackageCheck },
  { id: 'finished-stock', key: 'sales', label: 'Stok jadi & jual', icon: Shirt },
];
const navigationItems = navigation.flatMap((group) => group.items);
const viewPaths: Record<ViewKey, string> = {
  dashboard: '/dashboard',
  inventory: '/persediaan',
  cutting: '/cutting',
  processing: '/pengolahan',
  production: '/target-penjahit',
  finance: '/kasbon-upah',
  sales: '/penjualan-ecer',
  reports: reportPaths.sales,
  master: '/data-master',
};

function viewFromPath(pathname: string): ViewKey {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/laporan' || Object.values(reportPaths).includes(path)) return 'reports';
  return (Object.keys(viewPaths) as ViewKey[]).find((key) => viewPaths[key] === path) || 'dashboard';
}

function canonicalPath(pathname: string): string {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/laporan') return reportPaths.sales;
  if (Object.values(reportPaths).includes(path)) return path;
  return viewPaths[viewFromPath(path)];
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [path, setPath] = useState(() => canonicalPath(window.location.pathname));
  const view = viewFromPath(path);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    api<{ user: User }>('/auth/me')
      .then((result) => setUser(result.user))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    const unauthorized = () => setUser(null);
    window.addEventListener('loufie:unauthorized', unauthorized);
    return () => window.removeEventListener('loufie:unauthorized', unauthorized);
  }, []);

  useEffect(() => {
    const currentPath = canonicalPath(window.location.pathname);
    if (window.location.pathname !== currentPath) {
      window.history.replaceState(null, '', currentPath);
    }
    const syncPath = () => {
      setPath(canonicalPath(window.location.pathname));
      setMenuOpen(false);
    };
    window.addEventListener('popstate', syncPath);
    return () => window.removeEventListener('popstate', syncPath);
  }, []);

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      selectView('dashboard', true);
    }
  }

  function selectView(key: ViewKey, replace = false) {
    navigatePath(viewPaths[key], replace);
  }

  function navigatePath(nextPath: string, replace = false) {
    if (window.location.pathname !== nextPath) {
      if (replace) window.history.replaceState(null, '', nextPath);
      else window.history.pushState(null, '', nextPath);
    }
    setPath(nextPath);
    setMenuOpen(false);
  }

  function followLink(event: React.MouseEvent<HTMLAnchorElement>, key: ViewKey) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectView(key);
  }

  if (checking) {
    return (
      <div className="app-canvas flex min-h-screen flex-col items-center justify-center gap-3">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#d5d4cf] border-t-[#722f3e]" />
        <p className="text-sm text-[#6f6d67]">Menyiapkan ruang kerja…</p>
      </div>
    );
  }

  if (!user) return <LoginPage onLogin={setUser} />;

  const content = {
    dashboard: <DashboardView onNavigate={selectView} />,
    master: <MasterDataView />,
    inventory: <InventoryView />,
    cutting: <CuttingView />,
    processing: <ProcessingView />,
    production: <ProductionView />,
    finance: <TailorFinanceView />,
    sales: <RetailSalesView />,
    reports: <ReportsView path={path} onNavigate={navigatePath} />,
  }[view];
  const currentPage = navigationItems.find((item) => item.key === view);
  const currentDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="app-canvas min-h-screen text-[#252421]">
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#ddddd8] bg-white px-4 lg:hidden">
        <LoufieLogo compact />
        <button aria-label="Buka navigasi" onClick={() => setMenuOpen((open) => !open)} className="rounded-md border border-[#d5d4cf] bg-white p-2 text-[#45433f] hover:bg-[#f3f3f0]">
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </header>

      {menuOpen && <button aria-label="Tutup menu" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-30 bg-black/35 lg:hidden" />}

      <aside className={`no-print fixed inset-y-0 left-0 z-40 flex w-[15.5rem] flex-col overflow-y-auto border-r border-[#ddddd8] bg-white px-3 py-4 transition-transform duration-200 lg:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-6 px-2">
          <LoufieLogo compact />
          <p className="mt-3 border-t border-[#ecece8] pt-3 text-xs leading-5 text-[#77746e]">Operasional konveksi</p>
        </div>
        <nav className="space-y-4">
          {navigation.map((group) => (
            <div key={group.group}>
              <p className="mb-1.5 px-2 text-[11px] font-medium text-[#96938c]">{group.group}</p>
              <div className="space-y-0.5">
                {group.items.map(({ key, label, icon: Icon }) => (
                  <a key={key} href={viewPaths[key]} onClick={(event) => followLink(event, key)} aria-current={view === key ? 'page' : undefined} className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${view === key ? 'bg-[#f3e8eb] font-semibold text-[#622a37]' : 'text-[#55534e] hover:bg-[#f4f4f1] hover:text-[#252421]'}`}>
                    <Icon size={16} className={view === key ? 'text-[#722f3e]' : 'text-[#85827b]'} />
                    <span className="flex-1">{label}</span>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto border-t border-[#e5e5e0] pt-3">
          <div className="px-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#eeeeda] text-xs font-semibold uppercase text-[#55534e]">{user.username.slice(0, 2)}</div>
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{user.username}</div><div className="text-xs text-[#96938c]">{user.role}</div></div>
            </div>
            <button onClick={logout} className="mt-3 flex w-full items-center gap-2 rounded-md py-1.5 text-xs font-medium text-[#6f6d67] hover:text-red-700">
              <LogOut size={14} /> Keluar
            </button>
          </div>
        </div>
      </aside>

      <main className="print-main min-h-screen px-4 pb-10 pt-5 sm:px-6 lg:ml-[15.5rem] lg:px-8 lg:pt-0">
        <div className="mx-auto max-w-[82rem]">
          <div className="no-print hidden h-14 items-center justify-between border-b border-[#ddddd8] lg:flex">
            <div className="flex items-center gap-2 text-xs text-[#77746e]"><span>Loufie Collection</span><ChevronRight size={13} /><span className="font-medium text-[#34332f]">{currentPage?.label}</span></div>
            <div className="flex items-center gap-2 text-xs capitalize text-[#77746e]"><CalendarDays size={14} />{currentDate}</div>
          </div>

          <div className="no-print flow-rail -mx-4 mb-6 overflow-x-auto border-b border-[#ddddd8] px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
            <div className="flex min-w-max items-center">
              <span className="mr-4 py-3 text-[11px] font-medium text-[#96938c]">Alur barang</span>
              {workflow.map((item, index) => {
                const active = view === item.key;
                return (
                  <div key={item.id} className="flex items-center">
                    <a href={viewPaths[item.key]} onClick={(event) => followLink(event, item.key)} aria-current={active ? 'page' : undefined} className={`border-b-2 px-2.5 py-3 text-xs transition-colors ${active ? 'border-[#722f3e] font-semibold text-[#722f3e]' : 'border-transparent text-[#77746e] hover:text-[#252421]'}`}>
                      <span className="mr-1.5 text-[#aaa7a0]">{index + 1}.</span>{item.label}
                    </a>
                    {index < workflow.length - 1 && <ChevronRight size={12} className="text-[#c4c2bc]" />}
                  </div>
                );
              })}
            </div>
          </div>

          <div key={view} className="app-content">{content}</div>
        </div>
      </main>
    </div>
  );
}

export default App;
