/**
 * Validation limits synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const FIELD_LIMITS = {
  id: { min: 1, max: 128, pattern: /^[a-zA-Z0-9_\-]+$/ },
  branchName: { min: 1, max: 100 },
  branchCode: { min: 1, max: 30 },
  branchCity: { min: 0, max: 80 },
  branchAddress: { min: 0, max: 200 },
  phone: { min: 0, max: 30 },
  warehouseName: { min: 1, max: 100 },
  warehouseCode: { min: 1, max: 30 },
  warehouseLocation: { min: 0, max: 150 },
  managerName: { min: 0, max: 100 },
  productSku: { min: 1, max: 60 },
  productName: { min: 1, max: 140 },
  productCategory: { min: 1, max: 60 },
  productUnit: { min: 1, max: 30 },
  employeeName: { min: 1, max: 100 },
  invoiceNumber: { min: 1, max: 40 },
  customerName: { min: 0, max: 100 },
  saleItemsMax: 25,
} as const;

export function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isValidFirestoreId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= FIELD_LIMITS.id.min &&
    id.length <= FIELD_LIMITS.id.max &&
    FIELD_LIMITS.id.pattern.test(id)
  );
}

export function parseNonNegNumber(value: number | string, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return fallback;
  }
  return Math.round(num * 100) / 100;
}

export function generateSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const raw = `${prefix}_${randomPart}`;
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
}
