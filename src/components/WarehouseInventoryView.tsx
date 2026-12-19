import { useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, AlertTriangle, XCircle, PlusCircle } from 'lucide-react';
import {
  setWarehouseInventoryQuantity,
  transferWarehouseStock,
} from '../lib/inventoryService';
import { playLowStockAlertSound, unlockAudioContext } from '../lib/audioAlerts';
import type { Branch, InventoryBalance, Product, Warehouse } from '../types/inventory';

interface WarehouseInventoryViewProps {
  ownerId: string;
  branches: Branch[];
  warehouses: Warehouse[];
  products: Product[];
  inventory: InventoryBalance[];
  branchMap: Map<string, Branch>;
  warehouseMap: Map<string, Warehouse>;
  productMap: Map<string, Product>;
  soundEnabled: boolean;
  voiceSpeakEnabled: boolean;
}

export function WarehouseInventoryView({
  ownerId,
  warehouses,
  products,
  inventory,
  branchMap,
  warehouseMap,
  productMap,
  soundEnabled,
  voiceSpeakEnabled,
}: WarehouseInventoryViewProps) {
  const [assignWarehouseId, setAssignWarehouseId] = useState<string>(warehouses[0]?.id || '');
  const [assignProductId, setAssignProductId] = useState<string>(products[0]?.id || '');
  const [assignQuantity, setAssignQuantity] = useState<string>('10');
  const [savingAssign, setSavingAssign] = useState(false);

  const [fromWhId, setFromWhId] = useState<string>(warehouses[0]?.id || '');
  const [toWhId, setToWhId] = useState<string>(warehouses[1]?.id || warehouses[0]?.id || '');
  const [transferProductId, setTransferProductId] = useState<string>(products[0]?.id || '');
  const [transferQty, setTransferQty] = useState<string>('1');
  const [savingTransfer, setSavingTransfer] = useState(false);

  const [filterWarehouseId, setFilterWarehouseId] = useState<string>('all');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activeAssignWh = assignWarehouseId || warehouses[0]?.id || '';
  const activeAssignPrd = assignProductId || products[0]?.id || '';
  const activeFromWh = fromWhId || warehouses[0]?.id || '';
  const activeToWh = toWhId || warehouses[1]?.id || warehouses[0]?.id || '';
  const activeTransferPrd = transferProductId || products[0]?.id || '';

  const filteredInventory = useMemo(() => {
    return inventory
      .filter((inv) => filterWarehouseId === 'all' || inv.warehouseId === filterWarehouseId)
      .map((inv) => {
        const product = productMap.get(inv.productId);
        const warehouse = warehouseMap.get(inv.warehouseId);
        const branch = warehouse ? branchMap.get(warehouse.branchId) : undefined;
        return { inv, product, warehouse, branch };
      })
      .filter((row) => row.product && row.warehouse);
  }, [inventory, filterWarehouseId, productMap, warehouseMap, branchMap]);

  const handleAssignStock = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudioContext();
    setFeedback(null);
    if (!activeAssignWh || !activeAssignPrd) {
      setFeedback({ type: 'err', text: 'يرجى إضافة مخزن ومنتج أولاً.' });
      return;
    }

    const qty = Number(assignQuantity);
    if (!Number.isFinite(qty) || qty < 0) {
      setFeedback({ type: 'err', text: 'يرجى إدخال كمية صالحة.' });
      return;
    }

    setSavingAssign(true);
    try {
      await setWarehouseInventoryQuantity(ownerId, activeAssignWh, activeAssignPrd, qty);
      const prd = productMap.get(activeAssignPrd);
      const wh = warehouseMap.get(activeAssignWh);
      setFeedback({
        type: 'ok',
        text: `تم تحديث رصيد "${prd?.name || ''}" في "${wh?.name || ''}" إلى ${qty} ${prd?.unit || ''}.`,
      });
      if (prd && qty <= prd.minStock && soundEnabled) {
        playLowStockAlertSound({
          urgent: qty <= 0,
          speak: voiceSpeakEnabled,
          spokenMessage: `تنبيه مخزون: رصيد ${prd.name} في ${wh?.name || 'المخزن'} أصبح ${qty} ${prd.unit}`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تحديث الرصيد.',
      });
    } finally {
      setSavingAssign(false);
    }
  };

  const handleTransferStock = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudioContext();
    setFeedback(null);

    const qty = Number(transferQty);
    if (!activeFromWh || !activeToWh || !activeTransferPrd) {
      setFeedback({ type: 'err', text: 'يرجى اختيار المخزن المصدر والوجهة والمنتج.' });
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setFeedback({ type: 'err', text: 'يرجى إدخال كمية صالحة أكبر من صفر.' });
      return;
    }

    setSavingTransfer(true);
    try {
      await transferWarehouseStock(
        ownerId,
        activeFromWh,
        activeToWh,
        activeTransferPrd,
        qty,
      );
      const prd = productMap.get(activeTransferPrd);
      const fromName = warehouseMap.get(activeFromWh)?.name || '';
      const toName = warehouseMap.get(activeToWh)?.name || '';
      setFeedback({
        type: 'ok',
        text: `تم تحويل ${qty} ${prd?.unit || ''} من "${prd?.name || ''}" من ${fromName} إلى ${toName}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تنفيذ التحويل.',
      });
    } finally {
      setSavingTransfer(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-sm flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold hover:underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Set / Adjust Stock Form */}
        <section className="gold-card rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <PlusCircle className="w-5 h-5 text-[#7c1d24] shrink-0" />
            <h2 className="text-base font-bold text-slate-900">
              تعيين أو تحديث رصيد منتج داخل مخزن
            </h2>
          </div>

          <form onSubmit={handleAssignStock} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                المخزن
              </label>
              <select
                value={activeAssignWh}
                onChange={(e) => setAssignWarehouseId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                {warehouses.length === 0 && <option value="">لا توجد مخازن مضافة</option>}
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({branchMap.get(w.branchId)?.name || ''})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  المنتج
                </label>
                <select
                  value={activeAssignPrd}
                  onChange={(e) => setAssignProductId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {products.length === 0 && <option value="">لا توجد منتجات مضافة</option>}
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  الرصيد الجديد
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  required
                  value={assignQuantity}
                  onChange={(e) => setAssignQuantity(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingAssign || warehouses.length === 0 || products.length === 0}
              className="px-4 py-2 btn-royal disabled:opacity-50 text-sm font-bold rounded-lg transition-colors cursor-pointer"
            >
              {savingAssign ? 'جاري التحديث...' : 'حفظ رصيد المخزن'}
            </button>
          </form>
        </section>

        {/* Transfer Stock Form */}
        <section className="gold-card rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <ArrowLeftRight className="w-5 h-5 text-[#7c1d24] shrink-0" />
            <h2 className="text-base font-bold text-slate-900">
              تحويل مخزون بين المخازن
            </h2>
          </div>

          <form onSubmit={handleTransferStock} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  من مخزن (المصدر)
                </label>
                <select
                  value={activeFromWh}
                  onChange={(e) => setFromWhId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  إلى مخزن (الوجهة)
                </label>
                <select
                  value={activeToWh}
                  onChange={(e) => setToWhId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  المنتج المحول
                </label>
                <select
                  value={activeTransferPrd}
                  onChange={(e) => setTransferProductId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  الكمية المحولة
                </label>
                <input
                  type="number"
                  min={0.01}
                  step="any"
                  required
                  value={transferQty}
                  onChange={(e) => setTransferQty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingTransfer || warehouses.length < 2 || products.length === 0}
              className="px-4 py-2 btn-gold disabled:opacity-50 text-sm font-bold rounded-lg transition-colors cursor-pointer"
            >
              {savingTransfer ? 'جاري التحويل...' : 'تنفيذ التحويل المخزني'}
            </button>
          </form>
        </section>
      </div>

      {/* Recorded Warehouse Balances Table */}
      <section className="gold-card rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="text-base font-bold text-slate-900">
            سجل أرصدة المخازن المسجلة ({filteredInventory.length})
          </h2>
          <select
            value={filterWarehouseId}
            onChange={(e) => setFilterWarehouseId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-slate-50"
          >
            <option value="all">كل المخازن</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>

        {filteredInventory.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            لا توجد أرصدة مخزنية مسجلة في هذا العرض بعد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">المخزن والفرع</th>
                  <th className="py-3 px-4">المنتج</th>
                  <th className="py-3 px-4">الرصيد الحالي</th>
                  <th className="py-3 px-4">حد التنبيه</th>
                  <th className="py-3 px-4">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredInventory.map(({ inv, product, warehouse, branch }) => {
                  if (!product || !warehouse) return null;
                  const isOut = inv.quantity <= 0;
                  const isLow = inv.quantity <= product.minStock;
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{warehouse.name}</div>
                        <div className="text-xs text-slate-500">{branch?.name || ''}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="text-xs font-mono text-slate-500">{product.sku}</div>
                      </td>
                      <td className="py-3 px-4 font-bold tabular-nums text-slate-900">
                        {inv.quantity} {product.unit}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-600">
                        {product.minStock} {product.unit}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isOut ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                            <XCircle className="w-4 h-4" />
                            <span>نفد</span>
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <AlertTriangle className="w-4 h-4" />
                            <span>منخفض</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>آمن</span>
                          </span>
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
