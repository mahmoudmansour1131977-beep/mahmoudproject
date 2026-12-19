import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Database,
  Package,
  Search,
  Volume2,
  Warehouse as WarehouseIcon,
  XCircle,
} from 'lucide-react';
import { playLowStockAlertSound, unlockAudioContext } from '../lib/audioAlerts';
import { seedDemoWorkspace, setWarehouseInventoryQuantity } from '../lib/inventoryService';
import type {
  Branch,
  Employee,
  InventoryBalance,
  LowStockAlertItem,
  Product,
  Sale,
  Warehouse,
} from '../types/inventory';

interface OverviewAndSearchViewProps {
  ownerId: string;
  branches: Branch[];
  warehouses: Warehouse[];
  products: Product[];
  inventory: InventoryBalance[];
  employees: Employee[];
  sales: Sale[];
  branchMap: Map<string, Branch>;
  warehouseMap: Map<string, Warehouse>;
  productMap: Map<string, Product>;
  lowStockAlerts: LowStockAlertItem[];
  soundEnabled: boolean;
  voiceSpeakEnabled: boolean;
  onNavigate: (tab: 'pos' | 'products' | 'inventory' | 'branches' | 'employees') => void;
}

export function OverviewAndSearchView({
  ownerId,
  branches,
  warehouses,
  products,
  inventory,
  employees,
  sales,
  branchMap,
  warehouseMap,
  productMap,
  lowStockAlerts,
  soundEnabled,
  voiceSpeakEnabled,
  onNavigate,
}: OverviewAndSearchViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'available'>('all');
  const [seeding, setSeeding] = useState(false);
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);
  const [editingQty, setEditingQty] = useState<string>('');
  const [savingQty, setSavingQty] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const inventoryIndex = useMemo(() => {
    const map = new Map<string, InventoryBalance>();
    for (const item of inventory) {
      map.set(`${item.warehouseId}_${item.productId}`, item);
    }
    return map;
  }, [inventory]);

  // Build searchable matrix of products across warehouses (or selected warehouse)
  const searchRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const targetWarehouses =
      selectedWarehouseId === 'all'
        ? warehouses
        : warehouses.filter((w) => w.id === selectedWarehouseId);

    const rows: Array<{
      key: string;
      product: Product;
      warehouse: Warehouse;
      branchName: string;
      quantity: number;
      isLow: boolean;
      isOut: boolean;
    }> = [];

    for (const product of products) {
      if (
        q &&
        !product.name.toLowerCase().includes(q) &&
        !product.sku.toLowerCase().includes(q) &&
        !product.category.toLowerCase().includes(q)
      ) {
        continue;
      }

      for (const warehouse of targetWarehouses) {
        const inv = inventoryIndex.get(`${warehouse.id}_${product.id}`);
        const quantity = inv ? inv.quantity : 0;
        const isOut = quantity <= 0;
        const isLow = quantity <= product.minStock;

        if (stockFilter === 'low' && !isLow) continue;
        if (stockFilter === 'available' && isOut) continue;

        const branchName = branchMap.get(warehouse.branchId)?.name || 'غير محدد';
        rows.push({
          key: `${warehouse.id}_${product.id}`,
          product,
          warehouse,
          branchName,
          quantity,
          isLow,
          isOut,
        });
      }
    }

    return rows;
  }, [products, warehouses, selectedWarehouseId, searchQuery, stockFilter, inventoryIndex, branchMap]);

  const completedSales = useMemo(
    () => sales.filter((s) => s.status === 'completed'),
    [sales],
  );
  const totalRevenue = useMemo(
    () => completedSales.reduce((acc, s) => acc + s.totalAmount, 0),
    [completedSales],
  );
  const totalUnitsInStock = useMemo(
    () => inventory.reduce((acc, item) => acc + item.quantity, 0),
    [inventory],
  );

  const handleSeedDemo = async () => {
    unlockAudioContext();
    setSeeding(true);
    setFeedback(null);
    try {
      await seedDemoWorkspace(ownerId);
      setFeedback('تم تحميل البيانات النموذجية بنجاح (فروع، مخازن، موظفين، منتجات وأرصدة).');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveInlineQty = async (warehouseId: string, product: Product) => {
    unlockAudioContext();
    const qty = Number(editingQty);
    if (!Number.isFinite(qty) || qty < 0) return;

    setSavingQty(true);
    try {
      await setWarehouseInventoryQuantity(ownerId, warehouseId, product.id, qty);
      setEditingRowKey(null);
      if (qty <= product.minStock && soundEnabled) {
        const whName = warehouseMap.get(warehouseId)?.name || 'المخزن';
        playLowStockAlertSound({
          urgent: qty <= 0,
          speak: voiceSpeakEnabled,
          spokenMessage: `تنبيه مخزون: رصيد ${product.name} في ${whName} أصبح ${qty} ${product.unit}`,
        });
      }
    } finally {
      setSavingQty(false);
    }
  };

  const triggerManualAudioSummary = () => {
    unlockAudioContext();
    if (lowStockAlerts.length === 0) {
      playLowStockAlertSound({
        urgent: false,
        speak: voiceSpeakEnabled,
        spokenMessage: 'جميع أرصدة المنتجات في المخازن ضمن الحد الآمن حالياً.',
      });
      return;
    }
    const first = lowStockAlerts[0];
    playLowStockAlertSound({
      urgent: first.isOutOfStock,
      speak: voiceSpeakEnabled,
      spokenMessage: `يوجد ${lowStockAlerts.length} منتجات منخفضة المخزون. أبرزها ${first.productName} في ${first.warehouseName} برصيد ${first.quantity} ${first.unit}`,
    });
  };

  const isEmptyWorkspace = branches.length === 0 && warehouses.length === 0 && products.length === 0;

  return (
    <div className="space-y-6">
      {isEmptyWorkspace && (
        <div className="gold-card rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-1">
              مرحباً بك في برنامج المبيعات ومراقبة المخزون
            </h2>
            <p className="text-sm text-slate-600">
              ابدأ بإضافة الفروع والمخازن والمنتجات يدوياً، أو قم بتحميل بيانات نموذجية للتجربة الفورية.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleSeedDemo}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 btn-royal disabled:opacity-60 text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'جاري التحميل...' : 'تحميل بيانات نموذجية'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('branches')}
              className="inline-flex items-center gap-2 px-4 py-2 btn-gold text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>إضافة فرع ومخزن</span>
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm text-emerald-800 flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="gold-card rounded-xl p-5">
          <div className="text-xs font-semibold text-slate-500 mb-2">إجمالي المبيعات المكتملة</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج.م
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {completedSales.length} فاتورة مكتملة
          </div>
        </div>

        <div className="gold-card rounded-xl p-5">
          <div className="text-xs font-semibold text-slate-500 mb-2">المنتجات والأرصدة</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {totalUnitsInStock.toLocaleString('en-US')} وحدة
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {products.length} منتج مسجل
          </div>
        </div>

        <div className="gold-card rounded-xl p-5">
          <div className="text-xs font-semibold text-slate-500 mb-2">الهيكل التشغيلي</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {warehouses.length} مخازن
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {branches.length} فروع · {employees.length} موظف
          </div>
        </div>

        <div className="gold-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">تنبيهات انخفاض المخزون</span>
            <button
              type="button"
              onClick={triggerManualAudioSummary}
              title="تشغيل التنبيه الصوتي"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#7c1d24] hover:text-[#4e1015] cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>سماع</span>
            </button>
          </div>
          <div
            className={`text-2xl font-bold tabular-nums ${
              lowStockAlerts.length > 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {lowStockAlerts.length} منتج
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {lowStockAlerts.length > 0 ? (
              <button
                type="button"
                onClick={() => setStockFilter('low')}
                className="text-red-600 font-semibold hover:underline cursor-pointer"
              >
                عرض الأصناف المنخفضة
              </button>
            ) : (
              <span>جميع الأرصدة آمنة</span>
            )}
          </div>
        </div>
      </div>

      {/* Low Stock Alert Strip (when active) */}
      {lowStockAlerts.length > 0 && (
        <div className="gold-card border-[#b45309] rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  تنبيهات انخفاض الرصيد عن الحد الأدنى ({lowStockAlerts.length})
                </h3>
                <p className="text-xs text-slate-500">
                  يصدر النظام إشعاراً صوتياً تلقائياً عند انخفاض رصيد أي منتج في أي مخزن.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={triggerManualAudioSummary}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-900 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>تشغيل الإشعار الصوتي الآن</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100 mt-2">
            {lowStockAlerts.slice(0, 6).map((alert) => (
              <div
                key={alert.inventoryId}
                className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {alert.isOutOfStock ? (
                    <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <span className="font-semibold text-slate-900 truncate">{alert.productName}</span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs font-mono text-slate-500">{alert.sku}</span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs text-slate-600">{alert.warehouseName}</span>
                </div>
                <div className="flex items-center gap-4 text-xs tabular-nums">
                  <span className={alert.isOutOfStock ? 'font-bold text-red-600' : 'font-bold text-amber-700'}>
                    الرصيد الحالي: {alert.quantity} {alert.unit}
                  </span>
                  <span className="text-slate-500">حد التنبيه: {alert.minStock}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Primary Focal Anchor: Live Product Balance Search inside Warehouses */}
      <section className="gold-card rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              البحث الفوري عن رصيد المنتجات داخل المخازن والأسعار
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ابحث بالاسم أو رمز SKU واختر المخزن لمراجعة الرصيد المتاح والأسعار الثلاثة وتعديل الكمية مباشرة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="px-3.5 py-2 btn-royal text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              إصدار فاتورة بيع
            </button>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="px-3.5 py-2 btn-gold text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              إضافة منتجات وأسعار
            </button>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المنتج أو الكود (SKU) أو التصنيف..."
              className="w-full pr-9 pl-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
            />
          </div>

          <div className="md:col-span-4 relative">
            <WarehouseIcon className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedWarehouseId}
              onChange={(e) => setSelectedWarehouseId(e.target.value)}
              className="w-full pr-9 pl-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
            >
              <option value="all">جميع المخازن ({warehouses.length})</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} — {branchMap.get(w.branchId)?.name || ''}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center gap-1 p-1 bg-[#e1bc55] border border-[#b5861b] rounded-lg">
            <button
              type="button"
              onClick={() => setStockFilter('all')}
              className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                stockFilter === 'all' ? 'bg-[#6b161c] text-[#fde68a]' : 'text-[#4a191e] hover:bg-[#f2d67c]'
              }`}
            >
              الكل
            </button>
            <button
              type="button"
              onClick={() => setStockFilter('available')}
              className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                stockFilter === 'available' ? 'bg-[#6b161c] text-[#fde68a]' : 'text-[#4a191e] hover:bg-[#f2d67c]'
              }`}
            >
              متوفر
            </button>
            <button
              type="button"
              onClick={() => setStockFilter('low')}
              className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                stockFilter === 'low' ? 'bg-[#991b1b] text-[#fde68a]' : 'text-[#4a191e] hover:bg-[#f2d67c]'
              }`}
            >
              منخفض
            </button>
          </div>
        </div>

        {/* Data Grid */}
        {products.length === 0 || warehouses.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-700 mb-1">
              لا توجد منتجات أو مخازن لعرض أرصدتها بعد
            </p>
            <p className="text-xs text-slate-500">
              أضف فرعاً ومخزناً ومنتجاً واحداً على الأقل لبدء البحث اللحظي عن الأرصدة.
            </p>
          </div>
        ) : searchRows.length === 0 ? (
          <div className="p-10 text-center">
            <Search className="w-7 h-7 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">لا توجد نتائج مطابقة لبحثك</p>
            <p className="text-xs text-slate-500 mt-1">جرب تغيير اسم المنتج أو اختيار مخزن آخر.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">المنتج والكود</th>
                  <th className="py-3 px-4 whitespace-nowrap">المخزن والفرع</th>
                  <th className="py-3 px-4 whitespace-nowrap">سعر القطاعي</th>
                  <th className="py-3 px-4 whitespace-nowrap">سعر الجملة / خاص</th>
                  <th className="py-3 px-4 whitespace-nowrap">الرصيد بالمخزن</th>
                  <th className="py-3 px-4 whitespace-nowrap">الحالة</th>
                  <th className="py-3 px-4 whitespace-nowrap">تعديل سريع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {searchRows.map((row) => {
                  const isEditing = editingRowKey === row.key;
                  return (
                    <tr key={row.key} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{row.product.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono">{row.product.sku}</span>
                          <span aria-hidden="true">·</span>
                          <span>{row.product.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{row.product.unit}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{row.warehouse.name}</div>
                        <div className="text-xs text-slate-500">{row.branchName}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {row.product.retailPrice.toLocaleString('en-US')} ج.م
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        جملة: {row.product.wholesalePrice.toLocaleString('en-US')} · خاص: {row.product.vipPrice.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={editingQty}
                              onChange={(e) => setEditingQty(e.target.value)}
                              className="w-20 px-2 py-1 border border-sky-500 rounded text-sm text-slate-900 tabular-nums"
                              autoFocus
                            />
                            <button
                              type="button"
                              disabled={savingQty}
                              onClick={() => handleSaveInlineQty(row.warehouse.id, row.product)}
                              className="px-2 py-1 btn-royal text-xs font-bold rounded cursor-pointer"
                            >
                              حفظ
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRowKey(null)}
                              className="px-2 py-1 bg-slate-100 text-slate-600 text-xs font-semibold rounded hover:bg-slate-200 cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <div>
                            <span
                              className={`font-bold text-base ${
                                row.isOut
                                  ? 'text-red-600'
                                  : row.isLow
                                  ? 'text-amber-700'
                                  : 'text-slate-900'
                              }`}
                            >
                              {row.quantity}
                            </span>{' '}
                            <span className="text-xs text-slate-500">{row.product.unit}</span>
                            <div className="text-[11px] text-slate-400">
                              حد التنبيه: {row.product.minStock}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {row.isOut ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                            <XCircle className="w-4 h-4 shrink-0" />
                            <span>نفد المخزون</span>
                          </span>
                        ) : row.isLow ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>رصيد منخفض</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>متوفر</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRowKey(row.key);
                            setEditingQty(String(row.quantity));
                          }}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#7c1d24] hover:text-[#4e1015] cursor-pointer"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5" />
                          <span>تعديل الرصيد</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
