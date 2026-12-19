import { useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  Users,
  Volume2,
  VolumeX,
  Warehouse,
  X,
} from 'lucide-react';
import { auth } from './lib/firebase';
import { playLowStockAlertSound, unlockAudioContext } from './lib/audioAlerts';
import { useInventoryWorkspace } from './hooks/useInventoryWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { OverviewAndSearchView } from './components/OverviewAndSearchView';
import { SalesPosView } from './components/SalesPosView';
import { ProductsAndPricingView } from './components/ProductsAndPricingView';
import { WarehouseInventoryView } from './components/WarehouseInventoryView';
import { BranchesAndWarehousesView } from './components/BranchesAndWarehousesView';
import { EmployeesView } from './components/EmployeesView';
import { AppBrandLogo, GoldMBackgroundWatermark } from './components/GoldMLogo';

type TabKey = 'overview' | 'pos' | 'products' | 'inventory' | 'branches' | 'employees';

const NAV_ITEMS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', label: 'المتابعة والبحث بالمخازن', icon: LayoutDashboard },
  { key: 'pos', label: 'المبيعات ونقطة البيع', icon: ShoppingCart },
  { key: 'products', label: 'المنتجات والأسعار المتعددة', icon: Package },
  { key: 'inventory', label: 'أرصدة المخازن والتحويلات', icon: Warehouse },
  { key: 'branches', label: 'الفروع والمخازن', icon: Building2 },
  { key: 'employees', label: 'الموظفون', icon: Users },
];

function WorkspaceShell() {
  const {
    authReady,
    user,
    loadingData,
    branches,
    warehouses,
    products,
    inventory,
    employees,
    sales,
    branchMap,
    warehouseMap,
    productMap,
    employeeMap,
    lowStockAlerts,
    soundEnabled,
    setSoundEnabled,
    voiceSpeakEnabled,
    setVoiceSpeakEnabled,
  } = useInventoryWorkspace();

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen light-red-canvas flex items-center justify-center p-6" dir="rtl">
        <div className="gold-card rounded-xl px-6 py-4 text-sm font-bold text-[#3a1216]">
          جاري تهيئة النظام...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const activeNav = NAV_ITEMS.find((item) => item.key === activeTab) || NAV_ITEMS[0];

  const handleTestSound = () => {
    unlockAudioContext();
    const firstAlert = lowStockAlerts[0];
    const spokenMessage = firstAlert
      ? `تنبيه تجريبي: رصيد ${firstAlert.productName} في ${firstAlert.warehouseName} هو ${firstAlert.quantity} ${firstAlert.unit}`
      : 'تم تفعيل نظام التنبيهات الصوتية لانخفاض المخزون بنجاح.';
    playLowStockAlertSound({
      urgent: Boolean(firstAlert?.isOutOfStock),
      speak: voiceSpeakEnabled,
      spokenMessage,
    });
  };

  return (
    <div
      className="app-gold-theme relative min-h-screen light-red-canvas text-[#3a1216] flex"
      dir="rtl"
    >
      <GoldMBackgroundWatermark />

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-[#3a1216]/45 z-30 lg:hidden backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Right Sidebar Navigation (RTL top-right brand logo placement) */}
      <aside
        className={`fixed inset-y-0 right-0 z-40 w-[268px] gold-surface border-l border-[#c49622] shadow-[-4px_0_24px_rgba(91,17,22,0.1)] flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div>
          {/* Top-right refined logo header */}
          <div className="px-4 py-4 border-b border-[#c49622]/70 flex items-center justify-between gap-2.5 bg-gradient-to-b from-[#faeab1] to-[#efd174]">
            <div className="flex items-center gap-3 min-w-0">
              <AppBrandLogo size="md" />
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[#3a1216] leading-snug">
                  برنامج المبيعات
                </div>
                <div className="text-[11px] font-semibold text-[#6b161c] truncate">
                  ومراقبة المخزون
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-[#5b2427] hover:text-[#3a1216] cursor-pointer shrink-0"
              aria-label="إغلاق القائمة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    unlockAudioContext();
                    setActiveTab(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'btn-royal'
                      : 'text-[#4a191e] hover:bg-[#efd06e]/70 hover:text-[#3a1216]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#c49622]/70 space-y-3 bg-[#edd073]/55">
          <div className="text-xs font-semibold text-[#5b2427] truncate">
            {user.displayName || user.email}
          </div>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 btn-gold text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Top Bar (3-zone contract) */}
        <header className="h-[72px] gold-surface border-b border-[#c49622] px-4 sm:px-6 flex items-center justify-between gap-6 shadow-[0_2px_14px_rgba(91,17,22,0.08)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-[#4a191e] hover:text-[#3a1216] cursor-pointer"
              aria-label="فتح القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="lg:hidden shrink-0">
              <AppBrandLogo size="sm" />
            </div>
            <h1 className="text-base sm:text-lg font-bold text-[#3a1216] truncate whitespace-nowrap">
              {activeNav.label}
            </h1>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs font-bold text-[#5b2427]">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="hover:text-[#7c1d24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              بحث المخازن
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className="hover:text-[#7c1d24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              الأسعار والمنتجات
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('branches')}
              className="hover:text-[#7c1d24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              الفروع والمخازن
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('employees')}
              className="hover:text-[#7c1d24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              الموظفون
            </button>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                unlockAudioContext();
                setActiveTab('pos');
              }}
              className="px-4 py-2 btn-royal text-xs font-bold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              فاتورة بيع جديدة
            </button>
          </div>
        </header>

        {/* Workspace Toolbar: Audio Notification Controls */}
        <div className="bg-[#f2d67c]/88 backdrop-blur-[2px] border-b border-[#c49622]/80 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-[#4a191e]">
            <button
              type="button"
              onClick={() => {
                unlockAudioContext();
                setSoundEnabled((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 font-bold text-[#3a1216] hover:text-[#7c1d24] cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#7c1d24]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#774038]" />
              )}
              <span>
                {soundEnabled ? 'التنبيه الصوتي لانخفاض المخزون: مفعّل' : 'التنبيه الصوتي: مكتوم'}
              </span>
            </button>

            <span aria-hidden="true" className="text-[#b5861b]">|</span>

            <label className="inline-flex items-center gap-2 cursor-pointer select-none font-semibold">
              <input
                type="checkbox"
                checked={voiceSpeakEnabled}
                onChange={(e) => {
                  unlockAudioContext();
                  setVoiceSpeakEnabled(e.target.checked);
                }}
                className="rounded border-[#a97e18] accent-[#7c1d24] focus:ring-[#b88a1e]"
              />
              <span>نطق اسم المنتج المنخفض بالصوت العربي</span>
            </label>
          </div>

          <div className="flex items-center gap-4">
            <span
              className={`font-bold tabular-nums ${
                lowStockAlerts.length > 0 ? 'text-[#991b1b]' : 'text-[#14532d]'
              }`}
            >
              {lowStockAlerts.length > 0
                ? `${lowStockAlerts.length} أصناف تحت حد التنبيه`
                : 'المخزون ضمن الحد الآمن'}
            </span>
            <button
              type="button"
              onClick={handleTestSound}
              className="px-3 py-1.5 btn-gold font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              اختبار الصوت الآن
            </button>
          </div>
        </div>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {loadingData ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-28 gold-card rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-80 gold-card rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewAndSearchView
                  ownerId={user.uid}
                  branches={branches}
                  warehouses={warehouses}
                  products={products}
                  inventory={inventory}
                  employees={employees}
                  sales={sales}
                  branchMap={branchMap}
                  warehouseMap={warehouseMap}
                  productMap={productMap}
                  lowStockAlerts={lowStockAlerts}
                  soundEnabled={soundEnabled}
                  voiceSpeakEnabled={voiceSpeakEnabled}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === 'pos' && (
                <SalesPosView
                  ownerId={user.uid}
                  branches={branches}
                  warehouses={warehouses}
                  products={products}
                  inventory={inventory}
                  employees={employees}
                  sales={sales}
                  branchMap={branchMap}
                  warehouseMap={warehouseMap}
                  employeeMap={employeeMap}
                  soundEnabled={soundEnabled}
                  voiceSpeakEnabled={voiceSpeakEnabled}
                />
              )}

              {activeTab === 'products' && (
                <ProductsAndPricingView
                  ownerId={user.uid}
                  products={products}
                  warehouses={warehouses}
                  inventory={inventory}
                />
              )}

              {activeTab === 'inventory' && (
                <WarehouseInventoryView
                  ownerId={user.uid}
                  branches={branches}
                  warehouses={warehouses}
                  products={products}
                  inventory={inventory}
                  branchMap={branchMap}
                  warehouseMap={warehouseMap}
                  productMap={productMap}
                  soundEnabled={soundEnabled}
                  voiceSpeakEnabled={voiceSpeakEnabled}
                />
              )}

              {activeTab === 'branches' && (
                <BranchesAndWarehousesView
                  ownerId={user.uid}
                  branches={branches}
                  warehouses={warehouses}
                  branchMap={branchMap}
                />
              )}

              {activeTab === 'employees' && (
                <EmployeesView
                  ownerId={user.uid}
                  branches={branches}
                  employees={employees}
                  sales={sales}
                  branchMap={branchMap}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceShell />
    </ErrorBoundary>
  );
}
