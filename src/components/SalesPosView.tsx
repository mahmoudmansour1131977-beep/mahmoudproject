import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import {
  cancelSaleWithStockRestore,
  createSaleWithStockDeduction,
} from '../lib/inventoryService';
import {
  playLowStockAlertSound,
  playSaleSuccessChime,
  unlockAudioContext,
} from '../lib/audioAlerts';
import type {
  Branch,
  Employee,
  InventoryBalance,
  PaymentMethod,
  PriceTier,
  Product,
  Sale,
  Warehouse,
} from '../types/inventory';

interface SalesPosViewProps {
  ownerId: string;
  branches: Branch[];
  warehouses: Warehouse[];
  products: Product[];
  inventory: InventoryBalance[];
  employees: Employee[];
  sales: Sale[];
  branchMap: Map<string, Branch>;
  warehouseMap: Map<string, Warehouse>;
  employeeMap: Map<string, Employee>;
  soundEnabled: boolean;
  voiceSpeakEnabled: boolean;
}

interface CartLine {
  lineKey: string;
  product: Product;
  warehouseId: string;
  warehouseName: string;
  priceTier: PriceTier;
  unitPrice: number;
  quantity: number;
}

const PRICE_TIER_LABELS: Record<PriceTier, string> = {
  retailPrice: 'سعر القطاعي',
  wholesalePrice: 'سعر الجملة',
  vipPrice: 'سعر خاص (VIP)',
};

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقدي',
  card: 'بطاقة بنكية',
  transfer: 'تحويل بنكي',
};

export function SalesPosView({
  ownerId,
  branches,
  warehouses,
  products,
  inventory,
  employees,
  sales,
  branchMap,
  warehouseMap,
  employeeMap,
  soundEnabled,
  voiceSpeakEnabled,
}: SalesPosViewProps) {
  const [branchId, setBranchId] = useState<string>(branches[0]?.id || '');
  const [warehouseId, setWarehouseId] = useState<string>(warehouses[0]?.id || '');
  const [employeeId, setEmployeeId] = useState<string>(employees[0]?.id || '');
  const [defaultTier, setDefaultTier] = useState<PriceTier>('retailPrice');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [customerName, setCustomerName] = useState<string>('');
  const [productQuery, setProductQuery] = useState<string>('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);

  const activeBranchId = branchId || branches[0]?.id || '';
  const activeWarehouseId = warehouseId || warehouses[0]?.id || '';
  const activeEmployeeId = employeeId || employees[0]?.id || '';

  const allInventoryMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of inventory) {
      map.set(`${inv.warehouseId}_${inv.productId}`, inv.quantity);
    }
    return map;
  }, [inventory]);

  const inventoryQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of inventory) {
      if (inv.warehouseId === activeWarehouseId) {
        map.set(inv.productId, inv.quantity);
      }
    }
    return map;
  }, [inventory, activeWarehouseId]);

  const uniqueCartWarehousesCount = useMemo(() => {
    return new Set(cart.map((line) => line.warehouseId)).size;
  }, [cart]);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter(
      (p) =>
        p.isActive &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)),
    );
  }, [products, productQuery]);

  const handleBranchChange = (newBranchId: string) => {
    setBranchId(newBranchId);
    const branchWarehouse = warehouses.find((w) => w.branchId === newBranchId);
    if (branchWarehouse) {
      setWarehouseId(branchWarehouse.id);
    }
    const branchEmployee = employees.find((e) => e.branchId === newBranchId);
    if (branchEmployee) {
      setEmployeeId(branchEmployee.id);
    }
  };

  const addToCart = (product: Product, targetWarehouseId?: string) => {
    unlockAudioContext();
    setStatusMessage(null);
    const whId = targetWarehouseId || activeWarehouseId;
    if (!whId) {
      setStatusMessage({
        type: 'err',
        text: 'يرجى اختيار مخزن أولاً قبل إضافة المنتج.',
      });
      return;
    }
    const whName = warehouseMap.get(whId)?.name || 'مخزن غير محدد';
    const available = allInventoryMap.get(`${whId}_${product.id}`) || 0;
    if (available <= 0) {
      setStatusMessage({
        type: 'err',
        text: `المنتج "${product.name}" غير متوفر حالياً في ${whName} (الرصيد 0).`,
      });
      return;
    }

    const lineKey = `${whId}_${product.id}`;
    setCart((prev) => {
      const existing = prev.find((line) => line.lineKey === lineKey);
      if (existing) {
        if (existing.quantity + 1 > available) {
          setStatusMessage({
            type: 'warn',
            text: `لا يمكن تجاوز الرصيد المتاح (${available} ${product.unit}) للمنتج "${product.name}" في ${whName}.`,
          });
          return prev;
        }
        return prev.map((line) =>
          line.lineKey === lineKey
            ? { ...line, quantity: line.quantity + 1 }
            : line,
        );
      }
      return [
        ...prev,
        {
          lineKey,
          product,
          warehouseId: whId,
          warehouseName: whName,
          priceTier: defaultTier,
          unitPrice: product[defaultTier],
          quantity: 1,
        },
      ];
    });
  };

  const updateCartItem = (
    lineKey: string,
    patch: Partial<Pick<CartLine, 'priceTier' | 'unitPrice' | 'quantity' | 'warehouseId'>>,
  ) => {
    setStatusMessage(null);
    setCart((prev) => {
      const target = prev.find((l) => l.lineKey === lineKey);
      if (!target) return prev;

      const nextWarehouseId = patch.warehouseId ?? target.warehouseId;
      const nextWarehouseName = warehouseMap.get(nextWarehouseId)?.name || target.warehouseName;
      const nextLineKey = `${nextWarehouseId}_${target.product.id}`;

      if (nextLineKey !== lineKey && prev.some((l) => l.lineKey === nextLineKey)) {
        setStatusMessage({
          type: 'warn',
          text: `المنتج "${target.product.name}" من ${nextWarehouseName} موجود بالفعل في الفاتورة، يمكنك تعديل كميته مباشرة.`,
        });
        return prev;
      }

      const availableInNextWh = allInventoryMap.get(nextLineKey) || 0;
      const nextTier = patch.priceTier ?? target.priceTier;
      const nextPrice =
        patch.priceTier !== undefined
          ? target.product[patch.priceTier]
          : patch.unitPrice ?? target.unitPrice;
      const requestedQty =
        patch.quantity !== undefined ? Math.max(0.01, patch.quantity) : target.quantity;

      const clampedQty =
        patch.warehouseId !== undefined && availableInNextWh > 0 && requestedQty > availableInNextWh
          ? availableInNextWh
          : requestedQty;

      return prev.map((line) => {
        if (line.lineKey !== lineKey) return line;
        return {
          ...line,
          lineKey: nextLineKey,
          warehouseId: nextWarehouseId,
          warehouseName: nextWarehouseName,
          priceTier: nextTier,
          unitPrice: Math.max(0, nextPrice),
          quantity: clampedQty,
        };
      });
    });
  };

  const removeFromCart = (lineKey: string) => {
    setCart((prev) => prev.filter((line) => line.lineKey !== lineKey));
  };

  const cartTotal = useMemo(
    () =>
      cart.reduce((sum, item) => sum + Math.round(item.unitPrice * item.quantity * 100) / 100, 0),
    [cart],
  );

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudioContext();
    setStatusMessage(null);

    if (!activeBranchId || !activeWarehouseId || !activeEmployeeId) {
      setStatusMessage({
        type: 'err',
        text: 'يرجى التأكد من اختيار الفرع والمخزن والموظف أولاً.',
      });
      return;
    }
    if (cart.length === 0) {
      setStatusMessage({
        type: 'err',
        text: 'أضف منتجاً واحداً على الأقل إلى سلة البيع.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await createSaleWithStockDeduction(ownerId, {
        branchId: activeBranchId,
        warehouseId: cart[0].warehouseId || activeWarehouseId,
        employeeId: activeEmployeeId,
        customerName: customerName.trim() || 'عميل نقدي',
        paymentMethod,
        items: cart.map((line) => ({
          product: line.product,
          warehouseId: line.warehouseId,
          warehouseName: line.warehouseName,
          priceTier: line.priceTier,
          unitPrice: line.unitPrice,
          quantity: line.quantity,
        })),
      });

      const warehousesCount = new Set(cart.map((l) => l.warehouseId)).size;
      setCart([]);
      setCustomerName('');

      if (result.triggeredAlerts.length > 0) {
        const alertNames = result.triggeredAlerts
          .map((a) => `${a.productName} في ${a.warehouseName} (${a.newQuantity})`)
          .join('، ');
        setStatusMessage({
          type: 'warn',
          text: `تم إصدار الفاتورة ${result.invoiceNumber} من ${warehousesCount} ${warehousesCount === 1 ? 'مخزن' : 'مخازن'}. تنبيه: انخفض مخزون ${alertNames} عن الحد الأدنى!`,
        });
        if (soundEnabled) {
          const first = result.triggeredAlerts[0];
          playLowStockAlertSound({
            urgent: first.newQuantity <= 0,
            speak: voiceSpeakEnabled,
            spokenMessage: `تم البيع. تنبيه مخزون: انخفض رصيد ${first.productName} في ${first.warehouseName} إلى ${first.newQuantity}`,
          });
        }
      } else {
        setStatusMessage({
          type: 'ok',
          text: `تم إصدار الفاتورة ${result.invoiceNumber} بنجاح وخصم الكميات من ${warehousesCount} ${warehousesCount === 1 ? 'مخزن' : 'مخازن'}.`,
        });
        if (soundEnabled) {
          playSaleSuccessChime();
        }
      }
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر إتمام عملية البيع.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center justify-between gap-3 ${
            statusMessage.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : statusMessage.type === 'warn'
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'warn' && <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-semibold hover:underline cursor-pointer shrink-0"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* POS Setup + Cart Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Right (RTL): Product Catalog for Selected Warehouse */}
        <section className="xl:col-span-7 gold-card rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  نقطة البيع وربط المخزن بالأسعار
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  بدّل المخزن بحرية لإضافة عدة منتجات من أكثر من مخزن لنفس فاتورة العميل دون مسح السلة.
                </p>
              </div>
              <div className="text-xs text-slate-600">
                المخزن النشط:{' '}
                <span className="font-bold text-slate-900">
                  {warehouseMap.get(activeWarehouseId)?.name || 'غير محدد'}
                </span>
              </div>
            </div>

            {/* Branch / Warehouse / Employee / Default Price Tier */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  الفرع
                </label>
                <select
                  value={activeBranchId}
                  onChange={(e) => handleBranchChange(e.target.value)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  {branches.length === 0 && <option value="">أضف فرعاً أولاً</option>}
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  اختر مخزن للإضافة منه
                </label>
                <select
                  value={activeWarehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  {warehouses.length === 0 && <option value="">أضف مخزناً أولاً</option>}
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  الموظف المسؤول
                </label>
                <select
                  value={activeEmployeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  {employees.length === 0 && <option value="">أضف موظفاً أولاً</option>}
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  شريحة السعر الافتراضية
                </label>
                <select
                  value={defaultTier}
                  onChange={(e) => setDefaultTier(e.target.value as PriceTier)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  <option value="retailPrice">قطاعي</option>
                  <option value="wholesalePrice">جملة</option>
                  <option value="vipPrice">خاص (VIP)</option>
                </select>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="ابحث لإضافة منتج إلى الفاتورة (الاسم أو SKU)..."
                className="w-full pr-9 pl-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
            {filteredProducts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                لا توجد منتجات مطابقة للعرض.
              </div>
            ) : (
              filteredProducts.map((product) => {
                const available = inventoryQtyMap.get(product.id) || 0;
                const price = product[defaultTier];
                return (
                  <div
                    key={product.id}
                    className="p-3.5 px-5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-slate-900 truncate">
                        {product.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5 tabular-nums">
                        <span className="font-mono">{product.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            available <= 0
                              ? 'text-red-600 font-semibold'
                              : available <= product.minStock
                              ? 'text-amber-700 font-semibold'
                              : 'text-emerald-700 font-semibold'
                          }
                        >
                          المتاح بالمخزن: {available} {product.unit}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-left tabular-nums">
                        <div className="text-sm font-bold text-slate-900">
                          {price.toLocaleString('en-US')} ج.م
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {PRICE_TIER_LABELS[defaultTier]}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={available <= 0}
                        onClick={() => addToCart(product)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 btn-royal disabled:opacity-45 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Left (RTL): Invoice Cart & Checkout */}
        <section className="xl:col-span-5 gold-card rounded-xl p-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-slate-800" />
              <h3 className="text-base font-bold text-slate-900">فاتورة البيع الحالية</h3>
            </div>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {cart.length} أصناف · {uniqueCartWarehousesCount} مخازن
            </span>
          </div>

          <form onSubmit={handleCheckout} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  اسم العميل (اختياري)
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="عميل نقدي"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  طريقة الدفع
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="cash">نقدي</option>
                  <option value="card">بطاقة بنكية</option>
                  <option value="transfer">تحويل بنكي</option>
                </select>
              </div>
            </div>

            {cart.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
                اختر منتجات من مخزن واحد أو أكثر لإضافتها إلى نفس فاتورة العميل.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
                {cart.map((line) => {
                  const available = allInventoryMap.get(line.lineKey) || 0;
                  const lineTotal = Math.round(line.unitPrice * line.quantity * 100) / 100;
                  return (
                    <div key={line.lineKey} className="py-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {line.product.name}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span>المخزن: {line.warehouseName}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                available < line.quantity
                                  ? 'text-red-600 font-semibold'
                                  : 'text-emerald-700 font-semibold'
                              }
                            >
                              المتاح: {available} {line.product.unit}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(line.lineKey)}
                          className="text-slate-400 hover:text-red-600 p-1 cursor-pointer shrink-0"
                          title="إزالة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Source warehouse selector per line item */}
                      <div>
                        <label className="sr-only">مخزن الصرف لهذا المنتج</label>
                        <select
                          value={line.warehouseId}
                          onChange={(e) =>
                            updateCartItem(line.lineKey, {
                              warehouseId: e.target.value,
                            })
                          }
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-slate-50 text-slate-800"
                          title="تغيير مخزن الصرف لهذا المنتج"
                        >
                          {warehouses.map((w) => {
                            const whQty = allInventoryMap.get(`${w.id}_${line.product.id}`) || 0;
                            return (
                              <option key={w.id} value={w.id}>
                                صرف من: {w.name} (المتاح: {whQty} {line.product.unit})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="grid grid-cols-3 gap-2 items-center">
                        <select
                          value={line.priceTier}
                          onChange={(e) =>
                            updateCartItem(line.lineKey, {
                              priceTier: e.target.value as PriceTier,
                            })
                          }
                          className="px-2 py-1.5 border border-slate-300 rounded text-xs bg-white"
                        >
                          <option value="retailPrice">قطاعي</option>
                          <option value="wholesalePrice">جملة</option>
                          <option value="vipPrice">خاص</option>
                        </select>

                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={line.unitPrice}
                          onChange={(e) =>
                            updateCartItem(line.lineKey, {
                              unitPrice: Number(e.target.value),
                            })
                          }
                          className="px-2 py-1.5 border border-slate-300 rounded text-xs tabular-nums"
                          title="سعر الوحدة"
                        />

                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, available)}
                          step="any"
                          value={line.quantity}
                          onChange={(e) =>
                            updateCartItem(line.lineKey, {
                              quantity: Number(e.target.value),
                            })
                          }
                          className="px-2 py-1.5 border border-slate-300 rounded text-xs tabular-nums"
                          title="الكمية"
                        />
                      </div>

                      <div className="text-left text-xs font-bold text-slate-800 tabular-nums">
                        الإجمالي: {lineTotal.toLocaleString('en-US')} ج.م
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2 flex items-center justify-between text-base font-bold text-slate-900">
              <span>إجمالي الفاتورة</span>
              <span className="text-xl tabular-nums">
                {cartTotal.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                ج.م
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="w-full py-3 btn-royal disabled:opacity-50 text-sm font-bold rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'جاري التنفيذ وخصم المخزون...' : 'إصدار الفاتورة وخصم المخزون'}
            </button>
          </form>
        </section>
      </div>

      {/* Sales History */}
      <section className="gold-card rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center gap-2">
          <Receipt className="w-5 h-5 text-slate-700" />
          <h2 className="text-base font-bold text-slate-900">سجل المبيعات والفواتير ({sales.length})</h2>
        </div>

        {sales.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            لم يتم تسجيل أي فواتير بيع بعد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">رقم الفاتورة</th>
                  <th className="py-3 px-4">الفرع / المخازن / الموظف</th>
                  <th className="py-3 px-4">العميل والدفع</th>
                  <th className="py-3 px-4">الأصناف والمخزن المصدر</th>
                  <th className="py-3 px-4">الإجمالي</th>
                  <th className="py-3 px-4">الحالة</th>
                  <th className="py-3 px-4">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {sales.map((sale) => {
                  const branchName = branchMap.get(sale.branchId)?.name || '—';
                  const employeeName = employeeMap.get(sale.employeeId)?.name || '—';
                  const saleWarehouseNames = Array.from(
                    new Set(
                      sale.items
                        .map((it) => it.warehouseName || warehouseMap.get(it.warehouseId || sale.warehouseId)?.name)
                        .filter((n): n is string => Boolean(n)),
                    ),
                  );
                  const warehousesSummary =
                    saleWarehouseNames.length > 0
                      ? saleWarehouseNames.join('، ')
                      : warehouseMap.get(sale.warehouseId)?.name || '—';
                  const isMultiWarehouse = saleWarehouseNames.length > 1;
                  return (
                    <tr key={sale.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {sale.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        <div className="font-semibold text-slate-900">{branchName}</div>
                        <div className="text-slate-500 mt-0.5">
                          {warehousesSummary} · {employeeName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        <div>{sale.customerName || 'عميل نقدي'}</div>
                        <div className="text-slate-500">{PAYMENT_LABELS[sale.paymentMethod]}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {sale.items
                          .map((it) => {
                            const whName =
                              it.warehouseName ||
                              warehouseMap.get(it.warehouseId || sale.warehouseId)?.name ||
                              '';
                            return isMultiWarehouse && whName
                              ? `${it.productName} (${it.quantity} · ${whName})`
                              : `${it.productName} (${it.quantity})`;
                          })
                          .join('، ')}
                      </td>
                      <td className="py-3 px-4 font-bold tabular-nums text-slate-900 whitespace-nowrap">
                        {sale.totalAmount.toLocaleString('en-US')} ج.م
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                        {sale.status === 'completed' ? (
                          <span className="text-emerald-700">مكتملة</span>
                        ) : (
                          <span className="text-red-600">ملغاة</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {sale.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() => void cancelSaleWithStockRestore(sale)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-800 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>إلغاء واسترجاع</span>
                          </button>
                        )}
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
