import { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import {
  createMultipleProducts,
  deleteProduct,
  updateProduct,
  type ProductInput,
} from '../lib/inventoryService';
import { unlockAudioContext } from '../lib/audioAlerts';
import type { InventoryBalance, Product, Warehouse } from '../types/inventory';

interface ProductsAndPricingViewProps {
  ownerId: string;
  products: Product[];
  warehouses: Warehouse[];
  inventory: InventoryBalance[];
}

interface BatchProductRow {
  tempId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  costPrice: string;
  retailPrice: string;
  wholesalePrice: string;
  vipPrice: string;
  minStock: string;
  initialWarehouseId: string;
  initialQuantity: string;
}

function createEmptyBatchRow(defaultWarehouseId: string): BatchProductRow {
  return {
    tempId: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    sku: '',
    name: '',
    category: 'عام',
    unit: 'قطعة',
    costPrice: '',
    retailPrice: '',
    wholesalePrice: '',
    vipPrice: '',
    minStock: '5',
    initialWarehouseId: defaultWarehouseId,
    initialQuantity: '0',
  };
}

export function ProductsAndPricingView({
  ownerId,
  products,
  warehouses,
  inventory,
}: ProductsAndPricingViewProps) {
  const defaultWarehouseId = warehouses[0]?.id || '';
  const [batchRows, setBatchRows] = useState<BatchProductRow[]>([
    createEmptyBatchRow(defaultWarehouseId),
  ]);
  const [savingBatch, setSavingBatch] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchSuccess, setBatchSuccess] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Omit<ProductInput, 'initialWarehouseId' | 'initialQuantity'> | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const totalStockByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of inventory) {
      map.set(inv.productId, (map.get(inv.productId) || 0) + inv.quantity);
    }
    return map;
  }, [inventory]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [products, searchTerm]);

  const updateBatchField = (
    tempId: string,
    field: keyof BatchProductRow,
    value: string,
  ) => {
    setBatchRows((prev) =>
      prev.map((row) => (row.tempId === tempId ? { ...row, [field]: value } : row)),
    );
  };

  const addBatchRow = () => {
    setBatchRows((prev) => [...prev, createEmptyBatchRow(defaultWarehouseId)]);
  };

  const removeBatchRow = (tempId: string) => {
    setBatchRows((prev) => (prev.length > 1 ? prev.filter((r) => r.tempId !== tempId) : prev));
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudioContext();
    setBatchError(null);
    setBatchSuccess(null);

    const validInputs: ProductInput[] = [];
    for (let i = 0; i < batchRows.length; i += 1) {
      const r = batchRows[i];
      if (!r.name.trim() || !r.sku.trim()) {
        setBatchError(`يرجى إدخال الاسم ورمز SKU في الصف رقم ${i + 1}.`);
        return;
      }
      const retail = Number(r.retailPrice);
      if (!Number.isFinite(retail) || retail < 0) {
        setBatchError(`يرجى إدخال سعر بيع صحيح في الصف رقم ${i + 1}.`);
        return;
      }
      const cost = Number(r.costPrice || 0);
      const wholesale = Number(r.wholesalePrice || retail);
      const vip = Number(r.vipPrice || retail);
      const minStock = Number(r.minStock || 5);
      const initQty = Number(r.initialQuantity || 0);

      validInputs.push({
        sku: r.sku.trim(),
        name: r.name.trim(),
        category: r.category.trim() || 'عام',
        unit: r.unit.trim() || 'قطعة',
        costPrice: cost >= 0 ? cost : 0,
        retailPrice: retail,
        wholesalePrice: wholesale >= 0 ? wholesale : retail,
        vipPrice: vip >= 0 ? vip : retail,
        minStock: minStock >= 0 ? minStock : 0,
        isActive: true,
        initialWarehouseId: r.initialWarehouseId || undefined,
        initialQuantity: r.initialWarehouseId ? Math.max(0, initQty) : undefined,
      });
    }

    setSavingBatch(true);
    try {
      await createMultipleProducts(ownerId, validInputs);
      setBatchRows([createEmptyBatchRow(defaultWarehouseId)]);
      setBatchSuccess(`تم حفظ ${validInputs.length} منتج بنجاح مع الأسعار والأرصدة الابتدائية.`);
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'تعذر حفظ المنتجات.');
    } finally {
      setSavingBatch(false);
    }
  };

  const startEdit = (product: Product) => {
    setEditingId(product.id);
    setEditForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      unit: product.unit,
      costPrice: product.costPrice,
      retailPrice: product.retailPrice,
      wholesalePrice: product.wholesalePrice,
      vipPrice: product.vipPrice,
      minStock: product.minStock,
      isActive: product.isActive,
    });
  };

  const saveEdit = async () => {
    if (!editingId || !editForm) return;
    setSavingEdit(true);
    try {
      await updateProduct(editingId, editForm);
      setEditingId(null);
      setEditForm(null);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Multi-Product & Multi-Price Batch Entry */}
      <section className="gold-card rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              إضافة منتج أو منتجات متعددة مع التسعير المتعدد
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              يمكنك إضافة صفوف متعددة لحفظ أكثر من منتج دفعة واحدة وتحديد سعر التكلفة والقطاعي والجملة وسعر VIP وحد التنبيه الصوتي.
            </p>
          </div>
          <button
            type="button"
            onClick={addBatchRow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 btn-gold text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة صف منتج آخر</span>
          </button>
        </div>

        <form onSubmit={handleSaveBatch} className="p-5 space-y-4">
          {batchError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {batchError}
            </div>
          )}
          {batchSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
              {batchSuccess}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[980px]">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="pb-2.5 px-2">الكود (SKU)</th>
                  <th className="pb-2.5 px-2">اسم المنتج</th>
                  <th className="pb-2.5 px-2">التصنيف</th>
                  <th className="pb-2.5 px-2">الوحدة</th>
                  <th className="pb-2.5 px-2">سعر التكلفة</th>
                  <th className="pb-2.5 px-2">سعر القطاعي</th>
                  <th className="pb-2.5 px-2">سعر الجملة</th>
                  <th className="pb-2.5 px-2">سعر خاص</th>
                  <th className="pb-2.5 px-2">حد التنبيه</th>
                  <th className="pb-2.5 px-2">المخزن الافتتاحي</th>
                  <th className="pb-2.5 px-2">الكمية</th>
                  <th className="pb-2.5 px-1"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batchRows.map((row) => (
                  <tr key={row.tempId}>
                    <td className="py-2 px-1.5">
                      <input
                        type="text"
                        required
                        value={row.sku}
                        onChange={(e) => updateBatchField(row.tempId, 'sku', e.target.value)}
                        placeholder="SKU-101"
                        className="w-24 px-2 py-1.5 border border-slate-300 rounded-md text-xs font-mono"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="text"
                        required
                        value={row.name}
                        onChange={(e) => updateBatchField(row.tempId, 'name', e.target.value)}
                        placeholder="اسم المنتج"
                        className="w-40 px-2 py-1.5 border border-slate-300 rounded-md text-xs"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="text"
                        value={row.category}
                        onChange={(e) => updateBatchField(row.tempId, 'category', e.target.value)}
                        className="w-24 px-2 py-1.5 border border-slate-300 rounded-md text-xs"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="text"
                        value={row.unit}
                        onChange={(e) => updateBatchField(row.tempId, 'unit', e.target.value)}
                        className="w-20 px-2 py-1.5 border border-slate-300 rounded-md text-xs"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={row.costPrice}
                        onChange={(e) => updateBatchField(row.tempId, 'costPrice', e.target.value)}
                        placeholder="0"
                        className="w-20 px-2 py-1.5 border border-slate-300 rounded-md text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="number"
                        required
                        min={0}
                        step="any"
                        value={row.retailPrice}
                        onChange={(e) => updateBatchField(row.tempId, 'retailPrice', e.target.value)}
                        placeholder="0"
                        className="w-20 px-2 py-1.5 border border-slate-300 rounded-md text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={row.wholesalePrice}
                        onChange={(e) => updateBatchField(row.tempId, 'wholesalePrice', e.target.value)}
                        placeholder="تلقائي"
                        className="w-20 px-2 py-1.5 border border-slate-300 rounded-md text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={row.vipPrice}
                        onChange={(e) => updateBatchField(row.tempId, 'vipPrice', e.target.value)}
                        placeholder="تلقائي"
                        className="w-20 px-2 py-1.5 border border-slate-300 rounded-md text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={row.minStock}
                        onChange={(e) => updateBatchField(row.tempId, 'minStock', e.target.value)}
                        className="w-16 px-2 py-1.5 border border-slate-300 rounded-md text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <select
                        value={row.initialWarehouseId}
                        onChange={(e) =>
                          updateBatchField(row.tempId, 'initialWarehouseId', e.target.value)
                        }
                        className="w-36 px-2 py-1.5 border border-slate-300 rounded-md text-xs bg-white"
                      >
                        <option value="">بدون رصيد افتتاحي</option>
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        disabled={!row.initialWarehouseId}
                        value={row.initialQuantity}
                        onChange={(e) =>
                          updateBatchField(row.tempId, 'initialQuantity', e.target.value)
                        }
                        className="w-16 px-2 py-1.5 border border-slate-300 rounded-md text-xs tabular-nums disabled:bg-slate-100"
                      />
                    </td>
                    <td className="py-2 px-1">
                      {batchRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBatchRow(row.tempId)}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="حذف الصف"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500 tabular-nums">
              عدد المنتجات في هذه الدفعة: {batchRows.length}
            </span>
            <button
              type="submit"
              disabled={savingBatch}
              className="px-5 py-2.5 btn-royal disabled:opacity-60 text-sm font-bold rounded-lg transition-colors cursor-pointer"
            >
              {savingBatch
                ? 'جاري الحفظ...'
                : batchRows.length > 1
                ? `حفظ جميع المنتجات (${batchRows.length})`
                : 'حفظ المنتج'}
            </button>
          </div>
        </form>
      </section>

      {/* Existing Products Catalog & Price Editor */}
      <section className="gold-card rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="text-base font-bold text-slate-900">
            قائمة المنتجات والأسعار ({products.length})
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث في المنتجات..."
              className="w-full pr-9 pl-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            لا توجد منتجات مضافة بعد. استخدم النموذج أعلاه لإضافة منتج أو عدة منتجات.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">المنتج</th>
                  <th className="py-3 px-4">التكلفة</th>
                  <th className="py-3 px-4">القطاعي</th>
                  <th className="py-3 px-4">الجملة</th>
                  <th className="py-3 px-4">خاص (VIP)</th>
                  <th className="py-3 px-4">حد التنبيه</th>
                  <th className="py-3 px-4">إجمالي المخزون</th>
                  <th className="py-3 px-4">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredProducts.map((product) => {
                  const isEditing = editingId === product.id && editForm !== null;
                  const totalStock = totalStockByProduct.get(product.id) || 0;

                  if (isEditing && editForm) {
                    return (
                      <tr key={product.id} className="bg-[#f7e193]">
                        <td className="py-3 px-4 space-y-1">
                          <input
                            type="text"
                            value={editForm.name}
                            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                          />
                          <div className="flex gap-1">
                            <input
                              type="text"
                              value={editForm.sku}
                              onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })}
                              className="w-24 px-2 py-1 border border-slate-300 rounded text-xs font-mono"
                            />
                            <input
                              type="text"
                              value={editForm.unit}
                              onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                              className="w-20 px-2 py-1 border border-slate-300 rounded text-xs"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={editForm.costPrice}
                            onChange={(e) =>
                              setEditForm({ ...editForm, costPrice: Number(e.target.value) })
                            }
                            className="w-20 px-2 py-1 border border-slate-300 rounded text-xs tabular-nums"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={editForm.retailPrice}
                            onChange={(e) =>
                              setEditForm({ ...editForm, retailPrice: Number(e.target.value) })
                            }
                            className="w-20 px-2 py-1 border border-slate-300 rounded text-xs tabular-nums"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={editForm.wholesalePrice}
                            onChange={(e) =>
                              setEditForm({ ...editForm, wholesalePrice: Number(e.target.value) })
                            }
                            className="w-20 px-2 py-1 border border-slate-300 rounded text-xs tabular-nums"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={editForm.vipPrice}
                            onChange={(e) =>
                              setEditForm({ ...editForm, vipPrice: Number(e.target.value) })
                            }
                            className="w-20 px-2 py-1 border border-slate-300 rounded text-xs tabular-nums"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={editForm.minStock}
                            onChange={(e) =>
                              setEditForm({ ...editForm, minStock: Number(e.target.value) })
                            }
                            className="w-16 px-2 py-1 border border-slate-300 rounded text-xs tabular-nums"
                          />
                        </td>
                        <td className="py-3 px-4 tabular-nums text-xs text-slate-600">
                          {totalStock} {product.unit}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={saveEdit}
                              className="inline-flex items-center gap-1 px-2.5 py-1 btn-royal text-xs font-bold rounded cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>حفظ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditForm(null);
                              }}
                              className="px-2 py-1 bg-slate-100 text-slate-600 text-xs font-semibold rounded hover:bg-slate-200 cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={product.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{product.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono">{product.sku}</span>
                          <span aria-hidden="true">·</span>
                          <span>{product.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{product.unit}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-600">
                        {product.costPrice.toLocaleString('en-US')} ج.م
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold text-slate-900">
                        {product.retailPrice.toLocaleString('en-US')} ج.م
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700">
                        {product.wholesalePrice.toLocaleString('en-US')} ج.م
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700">
                        {product.vipPrice.toLocaleString('en-US')} ج.م
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700">
                        {product.minStock} {product.unit}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold text-slate-900">
                        {totalStock} {product.unit}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => startEdit(product)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#7c1d24] hover:text-[#4e1015] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>تعديل الأسعار</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteProduct(product.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-800 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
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
