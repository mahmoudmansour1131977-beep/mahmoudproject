import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  FIELD_LIMITS,
  generateSafeId,
  parseNonNegNumber,
  sanitizeString,
} from './validation';
import type {
  EmployeeRole,
  PaymentMethod,
  PriceTier,
  Product,
  Sale,
  SaleItem,
} from '../types/inventory';

export interface BranchInput {
  name: string;
  code: string;
  city?: string;
  address?: string;
  phone?: string;
  isActive?: boolean;
}

export interface WarehouseInput {
  name: string;
  code: string;
  branchId: string;
  location?: string;
  managerName?: string;
  isActive?: boolean;
}

export interface ProductInput {
  sku: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  retailPrice: number;
  wholesalePrice: number;
  vipPrice: number;
  minStock: number;
  isActive?: boolean;
  initialWarehouseId?: string;
  initialQuantity?: number;
}

export interface EmployeeInput {
  name: string;
  role: EmployeeRole;
  branchId: string;
  phone?: string;
  isActive?: boolean;
}

export interface SaleCheckoutInput {
  branchId: string;
  warehouseId: string;
  employeeId: string;
  customerName?: string;
  paymentMethod: PaymentMethod;
  items: Array<{
    product: Product;
    warehouseId?: string;
    warehouseName?: string;
    priceTier: PriceTier;
    unitPrice: number;
    quantity: number;
  }>;
}

export async function createBranch(ownerId: string, input: BranchInput): Promise<string> {
  const id = generateSafeId('br');
  const path = `branches/${id}`;
  try {
    await setDoc(doc(db, 'branches', id), {
      ownerId,
      name: sanitizeString(input.name, FIELD_LIMITS.branchName.max),
      code: sanitizeString(input.code, FIELD_LIMITS.branchCode.max),
      city: sanitizeString(input.city || '', FIELD_LIMITS.branchCity.max),
      address: sanitizeString(input.address || '', FIELD_LIMITS.branchAddress.max),
      phone: sanitizeString(input.phone || '', FIELD_LIMITS.phone.max),
      isActive: input.isActive ?? true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBranch(
  branchId: string,
  input: BranchInput,
): Promise<void> {
  const path = `branches/${branchId}`;
  try {
    await updateDoc(doc(db, 'branches', branchId), {
      name: sanitizeString(input.name, FIELD_LIMITS.branchName.max),
      code: sanitizeString(input.code, FIELD_LIMITS.branchCode.max),
      city: sanitizeString(input.city || '', FIELD_LIMITS.branchCity.max),
      address: sanitizeString(input.address || '', FIELD_LIMITS.branchAddress.max),
      phone: sanitizeString(input.phone || '', FIELD_LIMITS.phone.max),
      isActive: input.isActive ?? true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBranch(branchId: string): Promise<void> {
  const path = `branches/${branchId}`;
  try {
    await deleteDoc(doc(db, 'branches', branchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createWarehouse(
  ownerId: string,
  input: WarehouseInput,
): Promise<string> {
  const id = generateSafeId('wh');
  const path = `warehouses/${id}`;
  try {
    await setDoc(doc(db, 'warehouses', id), {
      ownerId,
      name: sanitizeString(input.name, FIELD_LIMITS.warehouseName.max),
      code: sanitizeString(input.code, FIELD_LIMITS.warehouseCode.max),
      branchId: input.branchId,
      location: sanitizeString(input.location || '', FIELD_LIMITS.warehouseLocation.max),
      managerName: sanitizeString(input.managerName || '', FIELD_LIMITS.managerName.max),
      isActive: input.isActive ?? true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWarehouse(
  warehouseId: string,
  input: WarehouseInput,
): Promise<void> {
  const path = `warehouses/${warehouseId}`;
  try {
    await updateDoc(doc(db, 'warehouses', warehouseId), {
      name: sanitizeString(input.name, FIELD_LIMITS.warehouseName.max),
      code: sanitizeString(input.code, FIELD_LIMITS.warehouseCode.max),
      branchId: input.branchId,
      location: sanitizeString(input.location || '', FIELD_LIMITS.warehouseLocation.max),
      managerName: sanitizeString(input.managerName || '', FIELD_LIMITS.managerName.max),
      isActive: input.isActive ?? true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWarehouse(warehouseId: string): Promise<void> {
  const path = `warehouses/${warehouseId}`;
  try {
    await deleteDoc(doc(db, 'warehouses', warehouseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createMultipleProducts(
  ownerId: string,
  productsInput: ProductInput[],
): Promise<string[]> {
  const batch = writeBatch(db);
  const createdIds: string[] = [];

  for (const item of productsInput) {
    const productId = generateSafeId('prd');
    createdIds.push(productId);
    batch.set(doc(db, 'products', productId), {
      ownerId,
      sku: sanitizeString(item.sku, FIELD_LIMITS.productSku.max),
      name: sanitizeString(item.name, FIELD_LIMITS.productName.max),
      category: sanitizeString(item.category || 'عام', FIELD_LIMITS.productCategory.max),
      unit: sanitizeString(item.unit || 'قطعة', FIELD_LIMITS.productUnit.max),
      costPrice: parseNonNegNumber(item.costPrice),
      retailPrice: parseNonNegNumber(item.retailPrice),
      wholesalePrice: parseNonNegNumber(item.wholesalePrice),
      vipPrice: parseNonNegNumber(item.vipPrice),
      minStock: parseNonNegNumber(item.minStock),
      isActive: item.isActive ?? true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (item.initialWarehouseId && item.initialQuantity !== undefined) {
      const invId = `${item.initialWarehouseId}_${productId}`;
      batch.set(doc(db, 'inventory', invId), {
        ownerId,
        warehouseId: item.initialWarehouseId,
        productId,
        quantity: parseNonNegNumber(item.initialQuantity),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return createdIds;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function updateProduct(
  productId: string,
  input: Omit<ProductInput, 'initialWarehouseId' | 'initialQuantity'>,
): Promise<void> {
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      sku: sanitizeString(input.sku, FIELD_LIMITS.productSku.max),
      name: sanitizeString(input.name, FIELD_LIMITS.productName.max),
      category: sanitizeString(input.category || 'عام', FIELD_LIMITS.productCategory.max),
      unit: sanitizeString(input.unit || 'قطعة', FIELD_LIMITS.productUnit.max),
      costPrice: parseNonNegNumber(input.costPrice),
      retailPrice: parseNonNegNumber(input.retailPrice),
      wholesalePrice: parseNonNegNumber(input.wholesalePrice),
      vipPrice: parseNonNegNumber(input.vipPrice),
      minStock: parseNonNegNumber(input.minStock),
      isActive: input.isActive ?? true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setWarehouseInventoryQuantity(
  ownerId: string,
  warehouseId: string,
  productId: string,
  quantity: number,
): Promise<void> {
  const invId = `${warehouseId}_${productId}`;
  const path = `inventory/${invId}`;
  const cleanQty = parseNonNegNumber(quantity);

  try {
    await runTransaction(db, async (tx) => {
      const invRef = doc(db, 'inventory', invId);
      const snap = await tx.get(invRef);
      if (snap.exists()) {
        tx.update(invRef, {
          quantity: cleanQty,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(invRef, {
          ownerId,
          warehouseId,
          productId,
          quantity: cleanQty,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function transferWarehouseStock(
  ownerId: string,
  fromWarehouseId: string,
  toWarehouseId: string,
  productId: string,
  quantity: number,
): Promise<void> {
  const cleanQty = parseNonNegNumber(quantity);
  if (cleanQty <= 0) {
    throw new Error('يجب أن تكون الكمية المحولة أكبر من صفر.');
  }
  if (fromWarehouseId === toWarehouseId) {
    throw new Error('يرجى اختيار مخزن مختلف للتحويل إليه.');
  }

  const fromId = `${fromWarehouseId}_${productId}`;
  const toId = `${toWarehouseId}_${productId}`;

  try {
    await runTransaction(db, async (tx) => {
      const fromRef = doc(db, 'inventory', fromId);
      const toRef = doc(db, 'inventory', toId);
      const [fromSnap, toSnap] = await Promise.all([tx.get(fromRef), tx.get(toRef)]);

      const currentFrom = fromSnap.exists() ? Number(fromSnap.data().quantity || 0) : 0;
      if (currentFrom < cleanQty) {
        throw new Error(`الرصيد المتاح في المخزن المصدر (${currentFrom}) أقل من الكمية المطلوب تحويلها (${cleanQty}).`);
      }

      tx.update(fromRef, {
        quantity: Math.round((currentFrom - cleanQty) * 100) / 100,
        updatedAt: serverTimestamp(),
      });

      const currentTo = toSnap.exists() ? Number(toSnap.data().quantity || 0) : 0;
      if (toSnap.exists()) {
        tx.update(toRef, {
          quantity: Math.round((currentTo + cleanQty) * 100) / 100,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(toRef, {
          ownerId,
          warehouseId: toWarehouseId,
          productId,
          quantity: cleanQty,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('الرصيد المتاح') || error.message.includes('مخزن مختلف'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `inventory/${fromId}`);
  }
}

export async function createEmployee(
  ownerId: string,
  input: EmployeeInput,
): Promise<string> {
  const id = generateSafeId('emp');
  const path = `employees/${id}`;
  try {
    await setDoc(doc(db, 'employees', id), {
      ownerId,
      name: sanitizeString(input.name, FIELD_LIMITS.employeeName.max),
      role: input.role,
      branchId: input.branchId,
      phone: sanitizeString(input.phone || '', FIELD_LIMITS.phone.max),
      isActive: input.isActive ?? true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEmployee(
  employeeId: string,
  input: EmployeeInput,
): Promise<void> {
  const path = `employees/${employeeId}`;
  try {
    await updateDoc(doc(db, 'employees', employeeId), {
      name: sanitizeString(input.name, FIELD_LIMITS.employeeName.max),
      role: input.role,
      branchId: input.branchId,
      phone: sanitizeString(input.phone || '', FIELD_LIMITS.phone.max),
      isActive: input.isActive ?? true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEmployee(employeeId: string): Promise<void> {
  const path = `employees/${employeeId}`;
  try {
    await deleteDoc(doc(db, 'employees', employeeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface LowStockTriggeredProduct {
  productId: string;
  productName: string;
  warehouseId: string;
  warehouseName: string;
  newQuantity: number;
  minStock: number;
}

export async function createSaleWithStockDeduction(
  ownerId: string,
  input: SaleCheckoutInput,
): Promise<{ saleId: string; invoiceNumber: string; triggeredAlerts: LowStockTriggeredProduct[] }> {
  if (input.items.length === 0 || input.items.length > FIELD_LIMITS.saleItemsMax) {
    throw new Error('يجب أن تحتوي الفاتورة على منتج واحد على الأقل وبحد أقصى 25 منتجاً.');
  }

  const saleId = generateSafeId('sal');
  const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;
  const triggeredAlerts: LowStockTriggeredProduct[] = [];
  const primaryWarehouseId = input.items[0].warehouseId || input.warehouseId;

  try {
    await runTransaction(db, async (tx) => {
      // Group deductions by unique warehouse_product document so each doc is read/updated once
      const groupedDeductions = new Map<
        string,
        {
          warehouseId: string;
          warehouseName: string;
          product: Product;
          totalQty: number;
        }
      >();

      const saleItems: SaleItem[] = [];
      let totalAmount = 0;

      for (const line of input.items) {
        const qty = parseNonNegNumber(line.quantity);
        if (qty <= 0) {
          throw new Error(`الكمية غير صالحة للمنتج: ${line.product.name}`);
        }

        const lineWarehouseId = line.warehouseId || input.warehouseId;
        const lineWarehouseName = sanitizeString(line.warehouseName || '', FIELD_LIMITS.warehouseName.max);
        const invKey = `${lineWarehouseId}_${line.product.id}`;

        const existingGroup = groupedDeductions.get(invKey);
        if (existingGroup) {
          existingGroup.totalQty = Math.round((existingGroup.totalQty + qty) * 100) / 100;
        } else {
          groupedDeductions.set(invKey, {
            warehouseId: lineWarehouseId,
            warehouseName: lineWarehouseName,
            product: line.product,
            totalQty: qty,
          });
        }

        const unitPrice = parseNonNegNumber(line.unitPrice);
        const lineTotal = Math.round(unitPrice * qty * 100) / 100;
        totalAmount += lineTotal;

        saleItems.push({
          productId: line.product.id,
          productName: sanitizeString(line.product.name, FIELD_LIMITS.productName.max),
          sku: sanitizeString(line.product.sku, FIELD_LIMITS.productSku.max),
          warehouseId: lineWarehouseId,
          warehouseName: lineWarehouseName,
          priceTier: line.priceTier,
          unitPrice,
          quantity: qty,
          lineTotal,
        });
      }

      const groupEntries = Array.from(groupedDeductions.entries());
      const invRefs = groupEntries.map(([invKey]) => doc(db, 'inventory', invKey));
      const invSnaps = await Promise.all(invRefs.map((ref) => tx.get(ref)));

      for (let i = 0; i < groupEntries.length; i += 1) {
        const [, entry] = groupEntries[i];
        const snap = invSnaps[i];
        const currentQty = snap.exists() ? Number(snap.data().quantity || 0) : 0;
        if (currentQty < entry.totalQty) {
          const whLabel = entry.warehouseName ? ` (${entry.warehouseName})` : '';
          throw new Error(
            `الرصيد في المخزن${whLabel} غير كافٍ للمنتج "${entry.product.name}". المتاح: ${currentQty} ${entry.product.unit}، والمطلوب: ${entry.totalQty}.`,
          );
        }

        const newQuantity = Math.round((currentQty - entry.totalQty) * 100) / 100;
        tx.update(invRefs[i], {
          quantity: newQuantity,
          updatedAt: serverTimestamp(),
        });

        if (newQuantity <= entry.product.minStock) {
          triggeredAlerts.push({
            productId: entry.product.id,
            productName: entry.product.name,
            warehouseId: entry.warehouseId,
            warehouseName: entry.warehouseName || 'المخزن',
            newQuantity,
            minStock: entry.product.minStock,
          });
        }
      }

      totalAmount = Math.round(totalAmount * 100) / 100;

      tx.set(doc(db, 'sales', saleId), {
        ownerId,
        invoiceNumber,
        branchId: input.branchId,
        warehouseId: primaryWarehouseId,
        employeeId: input.employeeId,
        customerName: sanitizeString(input.customerName || 'عميل نقدي', FIELD_LIMITS.customerName.max),
        paymentMethod: input.paymentMethod,
        items: saleItems,
        totalAmount,
        status: 'completed',
        createdAt: serverTimestamp(),
      });
    });

    return { saleId, invoiceNumber, triggeredAlerts };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('الرصيد في المخزن') ||
        error.message.includes('الكمية غير صالحة') ||
        error.message.includes('الفاتورة'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `sales/${saleId}`);
  }
}

export async function cancelSaleWithStockRestore(sale: Sale): Promise<void> {
  if (sale.status === 'cancelled') return;

  try {
    await runTransaction(db, async (tx) => {
      const saleRef = doc(db, 'sales', sale.id);
      const saleSnap = await tx.get(saleRef);
      if (!saleSnap.exists() || saleSnap.data().status === 'cancelled') return;

      // Aggregate restorations per unique warehouse_product document
      const restoreMap = new Map<string, number>();
      for (const item of sale.items) {
        const itemWarehouseId = item.warehouseId || sale.warehouseId;
        const invKey = `${itemWarehouseId}_${item.productId}`;
        restoreMap.set(
          invKey,
          Math.round(((restoreMap.get(invKey) || 0) + item.quantity) * 100) / 100,
        );
      }

      const entries = Array.from(restoreMap.entries());
      const invRefs = entries.map(([invKey]) => doc(db, 'inventory', invKey));
      const invSnaps = await Promise.all(invRefs.map((ref) => tx.get(ref)));

      for (let i = 0; i < entries.length; i += 1) {
        const [, restoreQty] = entries[i];
        const snap = invSnaps[i];
        if (snap.exists()) {
          const currentQty = Number(snap.data().quantity || 0);
          tx.update(invRefs[i], {
            quantity: Math.round((currentQty + restoreQty) * 100) / 100,
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.update(saleRef, {
        status: 'cancelled',
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sales/${sale.id}`);
  }
}

/**
 * Seeds a compact 10-document starter workspace on explicit user request.
 */
export async function seedDemoWorkspace(ownerId: string): Promise<void> {
  const batch = writeBatch(db);

  const br1 = generateSafeId('br');
  const br2 = generateSafeId('br');
  const wh1 = generateSafeId('wh');
  const wh2 = generateSafeId('wh');
  const emp1 = generateSafeId('emp');
  const emp2 = generateSafeId('emp');
  const prd1 = generateSafeId('prd');
  const prd2 = generateSafeId('prd');

  batch.set(doc(db, 'branches', br1), {
    ownerId,
    name: 'فرع القاهرة الرئيسي',
    code: 'BR-CAI-01',
    city: 'القاهرة',
    address: 'شارع عباس العقاد - مدينة نصر',
    phone: '01000001111',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'branches', br2), {
    ownerId,
    name: 'فرع الإسكندرية',
    code: 'BR-ALX-02',
    city: 'الإسكندرية',
    address: 'طريق الحرية - سموحة',
    phone: '01000002222',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'warehouses', wh1), {
    ownerId,
    name: 'مخزن مدينة نصر المركزي',
    code: 'WH-NSR-01',
    branchId: br1,
    location: 'المنطقة الصناعية - مدينة نصر',
    managerName: 'أحمد عبد الرحمن',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'warehouses', wh2), {
    ownerId,
    name: 'مخزن سموحة الفرعي',
    code: 'WH-SMH-02',
    branchId: br2,
    location: 'شارع فوزي معاذ - سموحة',
    managerName: 'كريم محمود',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'employees', emp1), {
    ownerId,
    name: 'سارة حسن',
    role: 'manager',
    branchId: br1,
    phone: '01122334455',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'employees', emp2), {
    ownerId,
    name: 'محمد طارق',
    role: 'cashier',
    branchId: br2,
    phone: '01233445566',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'products', prd1), {
    ownerId,
    sku: 'ELC-1001',
    name: 'قارئ باركود لاسلكي ثنائي الأبعاد',
    category: 'أجهزة نقاط البيع',
    unit: 'قطعة',
    costPrice: 850,
    retailPrice: 1250,
    wholesalePrice: 1050,
    vipPrice: 1120,
    minStock: 10,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'products', prd2), {
    ownerId,
    sku: 'PRT-2040',
    name: 'طابعة فواتير حرارية 80 مم',
    category: 'أجهزة نقاط البيع',
    unit: 'قطعة',
    costPrice: 1600,
    retailPrice: 2300,
    wholesalePrice: 1950,
    vipPrice: 2100,
    minStock: 8,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 1 nominal stock balance and 1 low-stock balance so alerts work immediately
  batch.set(doc(db, 'inventory', `${wh1}_${prd1}`), {
    ownerId,
    warehouseId: wh1,
    productId: prd1,
    quantity: 35,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'inventory', `${wh1}_${prd2}`), {
    ownerId,
    warehouseId: wh1,
    productId: prd2,
    quantity: 5,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo_seed');
  }
}
