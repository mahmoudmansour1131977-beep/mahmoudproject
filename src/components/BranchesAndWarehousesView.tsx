import { useState } from 'react';
import { Building2, Edit3, Trash2, Warehouse as WarehouseIcon } from 'lucide-react';
import {
  createBranch,
  createWarehouse,
  deleteBranch,
  deleteWarehouse,
  updateBranch,
  updateWarehouse,
} from '../lib/inventoryService';
import type { Branch, Warehouse } from '../types/inventory';

interface BranchesAndWarehousesViewProps {
  ownerId: string;
  branches: Branch[];
  warehouses: Warehouse[];
  branchMap: Map<string, Branch>;
}

export function BranchesAndWarehousesView({
  ownerId,
  branches,
  warehouses,
  branchMap,
}: BranchesAndWarehousesViewProps) {
  // Branch state
  const [branchEditId, setBranchEditId] = useState<string | null>(null);
  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [branchCity, setBranchCity] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchPhone, setBranchPhone] = useState('');
  const [savingBranch, setSavingBranch] = useState(false);

  // Warehouse state
  const [whEditId, setWhEditId] = useState<string | null>(null);
  const [whName, setWhName] = useState('');
  const [whCode, setWhCode] = useState('');
  const [whBranchId, setWhBranchId] = useState(branches[0]?.id || '');
  const [whLocation, setWhLocation] = useState('');
  const [whManager, setWhManager] = useState('');
  const [savingWh, setSavingWh] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);

  const activeWhBranchId = whBranchId || branches[0]?.id || '';

  const resetBranchForm = () => {
    setBranchEditId(null);
    setBranchName('');
    setBranchCode('');
    setBranchCity('');
    setBranchAddress('');
    setBranchPhone('');
  };

  const resetWhForm = () => {
    setWhEditId(null);
    setWhName('');
    setWhCode('');
    setWhBranchId(branches[0]?.id || '');
    setWhLocation('');
    setWhManager('');
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim() || !branchCode.trim()) return;
    setSavingBranch(true);
    try {
      const payload = {
        name: branchName.trim(),
        code: branchCode.trim(),
        city: branchCity.trim(),
        address: branchAddress.trim(),
        phone: branchPhone.trim(),
        isActive: true,
      };
      if (branchEditId) {
        await updateBranch(branchEditId, payload);
        setFeedback('تم تحديث بيانات الفرع بنجاح.');
      } else {
        const newId = await createBranch(ownerId, payload);
        if (!whBranchId) setWhBranchId(newId);
        setFeedback('تمت إضافة الفرع الجديد بنجاح.');
      }
      resetBranchForm();
    } finally {
      setSavingBranch(false);
    }
  };

  const handleSaveWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whName.trim() || !whCode.trim() || !activeWhBranchId) return;
    setSavingWh(true);
    try {
      const payload = {
        name: whName.trim(),
        code: whCode.trim(),
        branchId: activeWhBranchId,
        location: whLocation.trim(),
        managerName: whManager.trim(),
        isActive: true,
      };
      if (whEditId) {
        await updateWarehouse(whEditId, payload);
        setFeedback('تم تحديث بيانات المخزن بنجاح.');
      } else {
        await createWarehouse(ownerId, payload);
        setFeedback('تمت إضافة المخزن الجديد بنجاح.');
      }
      resetWhForm();
    } finally {
      setSavingWh(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800 flex items-center justify-between">
          <span>{feedback}</span>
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
        {/* Add / Edit Branch */}
        <section className="gold-card rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="w-5 h-5 text-slate-800" />
            <h2 className="text-base font-bold text-slate-900">
              {branchEditId ? 'تعديل فرع' : 'إضافة فرع جديد'}
            </h2>
          </div>

          <form onSubmit={handleSaveBranch} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  اسم الفرع
                </label>
                <input
                  type="text"
                  required
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="مثال: فرع المعادي"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  كود الفرع
                </label>
                <input
                  type="text"
                  required
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value)}
                  placeholder="BR-03"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  المدينة / المحافظة
                </label>
                <input
                  type="text"
                  value={branchCity}
                  onChange={(e) => setBranchCity(e.target.value)}
                  placeholder="القاهرة"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  رقم الهاتف
                </label>
                <input
                  type="text"
                  value={branchPhone}
                  onChange={(e) => setBranchPhone(e.target.value)}
                  placeholder="01000000000"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                العنوان التفصيلي
              </label>
              <input
                type="text"
                value={branchAddress}
                onChange={(e) => setBranchAddress(e.target.value)}
                placeholder="العنوان..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={savingBranch}
                className="px-4 py-2 btn-royal text-sm font-bold rounded-lg transition-colors cursor-pointer"
              >
                {savingBranch ? 'جاري الحفظ...' : branchEditId ? 'حفظ التعديلات' : 'إضافة الفرع'}
              </button>
              {branchEditId && (
                <button
                  type="button"
                  onClick={resetBranchForm}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Add / Edit Warehouse */}
        <section className="gold-card rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <WarehouseIcon className="w-5 h-5 text-[#7c1d24]" />
            <h2 className="text-base font-bold text-slate-900">
              {whEditId ? 'تعديل مخزن' : 'إضافة مخزن جديد'}
            </h2>
          </div>

          <form onSubmit={handleSaveWarehouse} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  اسم المخزن
                </label>
                <input
                  type="text"
                  required
                  value={whName}
                  onChange={(e) => setWhName(e.target.value)}
                  placeholder="مثال: مخزن العبور المركزي"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  كود المخزن
                </label>
                <input
                  type="text"
                  required
                  value={whCode}
                  onChange={(e) => setWhCode(e.target.value)}
                  placeholder="WH-03"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  الفرع التابع له
                </label>
                <select
                  required
                  value={activeWhBranchId}
                  onChange={(e) => setWhBranchId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  أمين المخزن
                </label>
                <input
                  type="text"
                  value={whManager}
                  onChange={(e) => setWhManager(e.target.value)}
                  placeholder="اسم المسؤول"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                موقع المخزن
              </label>
              <input
                type="text"
                value={whLocation}
                onChange={(e) => setWhLocation(e.target.value)}
                placeholder="المنطقة / العنوان..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={savingWh || branches.length === 0}
                className="px-4 py-2 btn-royal disabled:opacity-50 text-sm font-bold rounded-lg transition-colors cursor-pointer"
              >
                {savingWh ? 'جاري الحفظ...' : whEditId ? 'حفظ التعديلات' : 'إضافة المخزن'}
              </button>
              {whEditId && (
                <button
                  type="button"
                  onClick={resetWhForm}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>
        </section>
      </div>

      {/* Tables for Branches and Warehouses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="gold-card rounded-xl overflow-hidden">
          <div className="p-4 px-5 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">الفروع المسجلة ({branches.length})</h3>
          </div>
          {branches.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">لا توجد فروع مسجلة بعد.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {branches.map((b) => (
                <div key={b.id} className="p-4 px-5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm text-slate-900">{b.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono">{b.code}</span>
                      {b.city && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{b.city}</span>
                        </>
                      )}
                      {b.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{b.phone}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setBranchEditId(b.id);
                        setBranchName(b.name);
                        setBranchCode(b.code);
                        setBranchCity(b.city || '');
                        setBranchAddress(b.address || '');
                        setBranchPhone(b.phone || '');
                      }}
                      className="text-xs font-semibold text-[#7c1d24] hover:text-[#4e1015] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteBranch(b.id)}
                      className="text-xs font-semibold text-red-600 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="gold-card rounded-xl overflow-hidden">
          <div className="p-4 px-5 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">المخازن المسجلة ({warehouses.length})</h3>
          </div>
          {warehouses.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">لا توجد مخازن مسجلة بعد.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {warehouses.map((w) => (
                <div key={w.id} className="p-4 px-5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm text-slate-900">{w.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono">{w.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{branchMap.get(w.branchId)?.name || 'فرع غير محدد'}</span>
                      {w.managerName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>أمين المخزن: {w.managerName}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setWhEditId(w.id);
                        setWhName(w.name);
                        setWhCode(w.code);
                        setWhBranchId(w.branchId);
                        setWhLocation(w.location || '');
                        setWhManager(w.managerName || '');
                      }}
                      className="text-xs font-semibold text-[#7c1d24] hover:text-[#4e1015] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteWarehouse(w.id)}
                      className="text-xs font-semibold text-red-600 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
