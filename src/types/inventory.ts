import type { Timestamp } from 'firebase/firestore';

export type EmployeeRole = 'manager' | 'cashier' | 'warehouse_keeper' | 'sales_rep';
export type PaymentMethod = 'cash' | 'card' | 'transfer';
export type PriceTier = 'retailPrice' | 'wholesalePrice' | 'vipPrice';
export type SaleStatus = 'completed' | 'cancelled';

export interface Branch {
  id: string;
  ownerId: string;
  name: string;
  code: string;
  city?: string;
  address?: string;
  phone?: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Warehouse {
  id: string;
  ownerId: string;
  name: string;
  code: string;
  branchId: string;
  location?: string;
  managerName?: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Product {
  id: string;
  ownerId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  retailPrice: number;
  wholesalePrice: number;
  vipPrice: number;
  minStock: number;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface InventoryBalance {
  id: string;
  ownerId: string;
  warehouseId: string;
  productId: string;
  quantity: number;
  updatedAt?: Timestamp | null;
}

export interface Employee {
  id: string;
  ownerId: string;
  name: string;
  role: EmployeeRole;
  branchId: string;
  phone?: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SaleItem {
  productId: string;
  productName: string;
  sku: string;
  warehouseId?: string;
  warehouseName?: string;
  priceTier: PriceTier;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Sale {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  branchId: string;
  warehouseId: string;
  employeeId: string;
  customerName?: string;
  paymentMethod: PaymentMethod;
  items: SaleItem[];
  totalAmount: number;
  status: SaleStatus;
  createdAt?: Timestamp | null;
}

export interface LowStockAlertItem {
  inventoryId: string;
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  warehouseId: string;
  warehouseName: string;
  branchName: string;
  quantity: number;
  minStock: number;
  isOutOfStock: boolean;
}
