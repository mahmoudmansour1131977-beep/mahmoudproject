# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Owner Isolation**: Every document in `branches`, `warehouses`, `products`, `inventory`, `employees`, and `sales` must have `ownerId == request.auth.uid`, and `request.auth.token.email_verified == true`.
2. **Referential Integrity**:
   - A `Warehouse` cannot be created unless `branchId` exists in `/branches/{branchId}` and belongs to the same `ownerId`.
   - An `Employee` cannot be created unless `branchId` exists in `/branches/{branchId}` and belongs to the same `ownerId`.
   - An `InventoryBalance` cannot be created unless both `warehouseId` and `productId` exist and belong to the same `ownerId`.
   - A `Sale` cannot be created unless `branchId`, `warehouseId`, and `employeeId` exist and belong to the same `ownerId`.
3. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never change on update. `createdAt == request.time` on create, `updatedAt == request.time` on update.
4. **Terminal Sale Locking**: Once a `Sale` is `completed` or `cancelled`, non-admins cannot mutate financial amounts or items; only `status` transition from `completed` to `cancelled` is permitted if needed, and once `cancelled`, it is terminally locked.
5. **Bounded Collections & Sizes**: Every string field has strict `.size()` bounds; `sales.items` is bounded `1 <= size <= 25` with map element checks.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing (Create Branch)**: `{ ownerId: "other-user-uid", name: "Branch X", code: "B1", isActive: true, createdAt: serverTimestamp, updatedAt: serverTimestamp }` -> Expected: `PERMISSION_DENIED`.
2. **Shadow Field Injection (Create Product)**: `{ ownerId: uid, sku: "P1", name: "Item", category: "Cat", unit: "pcs", costPrice: 10, retailPrice: 20, wholesalePrice: 15, vipPrice: 18, minStock: 5, isActive: true, isAdminApproved: true, createdAt: serverTimestamp, updatedAt: serverTimestamp }` -> Expected: `PERMISSION_DENIED`.
3. **Unverified Email Write**: Signed-in user with `email_verified: false` attempting `create` on `/branches/b1` -> Expected: `PERMISSION_DENIED`.
4. **Orphaned Warehouse (Invalid branchId)**: Creating `/warehouses/w1` pointing to non-existent `branchId: "missing-branch"` -> Expected: `PERMISSION_DENIED`.
5. **Cross-Tenant Warehouse Link**: Creating `/warehouses/w1` pointing to `branchId` owned by another user -> Expected: `PERMISSION_DENIED`.
6. **ID Poisoning**: Creating `/products/` with doc ID exceeding 128 chars or containing invalid characters (`../hack`) -> Expected: `PERMISSION_DENIED`.
7. **Timestamp Spoofing**: Creating `/products/p1` with client-forged `createdAt` (`new Date('2020-01-01')` != `request.time`) -> Expected: `PERMISSION_DENIED`.
8. **Negative Price / Negative Stock**: Creating `/products/p1` with `retailPrice: -50` or `/inventory/w1_p1` with `quantity: -3` -> Expected: `PERMISSION_DENIED`.
9. **Unbounded Array / Type Poisoning in Sale**: Creating `/sales/s1` with `items: []` or `items.size() > 25` or `items: ["not-a-map"]` -> Expected: `PERMISSION_DENIED`.
10. **Blanket List Scraping**: Listing `/products` without `where('ownerId', '==', uid)` -> Expected: `PERMISSION_DENIED`.
11. **PII / Employee Cross-Tenant Read**: Calling `get` on `/employees/e1` owned by another user -> Expected: `PERMISSION_DENIED`.
12. **Terminal State Mutation on Sale**: Updating `totalAmount` or `items` on an existing `completed` sale -> Expected: `PERMISSION_DENIED`.
