import { useMemo, useState } from 'react';
import { Edit3, Trash2, UserPlus, Users } from 'lucide-react';
import {
  createEmployee,
  deleteEmployee,
  updateEmployee,
} from '../lib/inventoryService';
import type { Branch, Employee, EmployeeRole, Sale } from '../types/inventory';

interface EmployeesViewProps {
  ownerId: string;
  branches: Branch[];
  employees: Employee[];
  sales: Sale[];
  branchMap: Map<string, Branch>;
}

const ROLE_LABELS: Record<EmployeeRole, string> = {
  manager: 'مدير فرع',
  cashier: 'كاشير / أمين صندوق',
  warehouse_keeper: 'أمين مخزن',
  sales_rep: 'مندوب مبيعات',
};

export function EmployeesView({
  ownerId,
  branches,
  employees,
  sales,
  branchMap,
}: EmployeesViewProps) {
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState<EmployeeRole>('cashier');
  const [branchId, setBranchId] = useState(branches[0]?.id || '');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeBranchId = branchId || branches[0]?.id || '';

  const salesByEmployee = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const s of sales) {
      if (s.status !== 'completed') continue;
      const cur = map.get(s.employeeId) || { count: 0, total: 0 };
      map.set(s.employeeId, {
        count: cur.count + 1,
        total: cur.total + s.totalAmount,
      });
    }
    return map;
  }, [sales]);

  const resetForm = () => {
    setEditId(null);
    setName('');
    setRole('cashier');
    setBranchId(branches[0]?.id || '');
    setPhone('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !activeBranchId) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        role,
        branchId: activeBranchId,
        phone: phone.trim(),
        isActive: true,
      };
      if (editId) {
        await updateEmployee(editId, payload);
        setFeedback('تم تحديث بيانات الموظف بنجاح.');
      } else {
        await createEmployee(ownerId, payload);
        setFeedback('تمت إضافة الموظف الجديد بنجاح.');
      }
      resetForm();
    } finally {
      setSaving(false);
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

      {/* Add / Edit Employee Form */}
      <section className="gold-card rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <UserPlus className="w-5 h-5 text-slate-800" />
          <h2 className="text-base font-bold text-slate-900">
            {editId ? 'تعديل بيانات موظف' : 'إضافة موظف جديد'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              اسم الموظف
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="الاسم الكامل"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              الدور الوظيفي
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as EmployeeRole)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="manager">مدير فرع</option>
              <option value="cashier">كاشير / أمين صندوق</option>
              <option value="warehouse_keeper">أمين مخزن</option>
              <option value="sales_rep">مندوب مبيعات</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              الفرع التابع له
            </label>
            <select
              required
              value={activeBranchId}
              onChange={(e) => setBranchId(e.target.value)}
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
              رقم الهاتف
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01000000000"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving || branches.length === 0}
              className="flex-1 px-4 py-2 btn-royal disabled:opacity-50 text-sm font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {saving ? 'جاري الحفظ...' : editId ? 'حفظ' : 'إضافة موظف'}
            </button>
            {editId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Employees Table */}
      <section className="gold-card rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center gap-2">
          <Users className="w-5 h-5 text-slate-700" />
          <h2 className="text-base font-bold text-slate-900">
            قائمة الموظفين ({employees.length})
          </h2>
        </div>

        {employees.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            لا يوجد موظفون مسجلون بعد. أضف فرعاً ثم سجل الموظفين لربطهم بالمبيعات.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">الموظف</th>
                  <th className="py-3 px-4">الدور الوظيفي</th>
                  <th className="py-3 px-4">الفرع</th>
                  <th className="py-3 px-4">الهاتف</th>
                  <th className="py-3 px-4">المبيعات المحققة</th>
                  <th className="py-3 px-4">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {employees.map((emp) => {
                  const stats = salesByEmployee.get(emp.id) || { count: 0, total: 0 };
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900">{emp.name}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {ROLE_LABELS[emp.role]}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {branchMap.get(emp.branchId)?.name || 'غير محدد'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">
                        {emp.phone || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums">
                        <span className="font-bold text-slate-900">
                          {stats.total.toLocaleString('en-US')} ج.م
                        </span>
                        <span className="text-slate-400 mx-1">·</span>
                        <span className="text-slate-500">{stats.count} فواتير</span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditId(emp.id);
                              setName(emp.name);
                              setRole(emp.role);
                              setBranchId(emp.branchId);
                              setPhone(emp.phone || '');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#7c1d24] hover:text-[#4e1015] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteEmployee(emp.id)}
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
