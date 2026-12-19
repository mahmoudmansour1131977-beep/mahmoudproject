import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { playLowStockAlertSound } from '../lib/audioAlerts';
import type {
  Branch,
  Employee,
  InventoryBalance,
  LowStockAlertItem,
  Product,
  Sale,
  Warehouse,
} from '../types/inventory';

function getMillis(ts?: { toMillis?: () => number } | null): number {
  return ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
}

export function useInventoryWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [syncError, setSyncError] = useState<Error | null>(null);

  const [branches, setBranches] = useState<Branch[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<InventoryBalance[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [voiceSpeakEnabled, setVoiceSpeakEnabled] = useState<boolean>(true);

  const previousAlertSignatureRef = useRef<Map<string, number>>(new Map());
  const initialSnapshotDoneRef = useRef<boolean>(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setBranches([]);
        setWarehouses([]);
        setProducts([]);
        setInventory([]);
        setEmployees([]);
        setSales([]);
        setLoadingData(false);
        initialSnapshotDoneRef.current = false;
        previousAlertSignatureRef.current = new Map();
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;

    setLoadingData(true);
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 6) {
        setLoadingData(false);
      }
    };

    const handleListenerError = (err: unknown, path: string) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        setSyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    };

    const unsubBranches = onSnapshot(
      query(collection(db, 'branches'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Branch, 'id'>) }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        setBranches(list);
        markLoaded();
      },
      (err) => handleListenerError(err, 'branches'),
    );

    const unsubWarehouses = onSnapshot(
      query(collection(db, 'warehouses'), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Warehouse, 'id'>) }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        setWarehouses(list);
        markLoaded();
      },
      (err) => handleListenerError(err, 'warehouses'),
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), where('ownerId', '==', uid), limit(250)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        setProducts(list);
        markLoaded();
      },
      (err) => handleListenerError(err, 'products'),
    );

    const unsubInventory = onSnapshot(
      query(collection(db, 'inventory'), where('ownerId', '==', uid), limit(400)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<InventoryBalance, 'id'>),
        }));
        setInventory(list);
        markLoaded();
      },
      (err) => handleListenerError(err, 'inventory'),
    );

    const unsubEmployees = onSnapshot(
      query(collection(db, 'employees'), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Employee, 'id'>) }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        setEmployees(list);
        markLoaded();
      },
      (err) => handleListenerError(err, 'employees'),
    );

    const unsubSales = onSnapshot(
      query(collection(db, 'sales'), where('ownerId', '==', uid), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Sale, 'id'>) }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        setSales(list);
        markLoaded();
      },
      (err) => handleListenerError(err, 'sales'),
    );

    return () => {
      unsubBranches();
      unsubWarehouses();
      unsubProducts();
      unsubInventory();
      unsubEmployees();
      unsubSales();
    };
  }, [authReady, uid]);

  if (syncError) {
    throw syncError;
  }

  const branchMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches],
  );
  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses],
  );
  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );
  const employeeMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees],
  );

  const lowStockAlerts = useMemo<LowStockAlertItem[]>(() => {
    const alerts: LowStockAlertItem[] = [];
    for (const inv of inventory) {
      const product = productMap.get(inv.productId);
      const warehouse = warehouseMap.get(inv.warehouseId);
      if (!product || !warehouse || !product.isActive) continue;
      if (inv.quantity <= product.minStock) {
        const branch = branchMap.get(warehouse.branchId);
        alerts.push({
          inventoryId: inv.id,
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          unit: product.unit,
          warehouseId: warehouse.id,
          warehouseName: warehouse.name,
          branchName: branch?.name || 'غير محدد',
          quantity: inv.quantity,
          minStock: product.minStock,
          isOutOfStock: inv.quantity <= 0,
        });
      }
    }
    return alerts.sort((a, b) => a.quantity - b.quantity);
  }, [inventory, productMap, warehouseMap, branchMap]);

  // Automatic audio alert when any item drops to or below minStock
  useEffect(() => {
    if (loadingData) return;

    const currentMap = new Map<string, number>();
    let newlyTriggered: LowStockAlertItem | null = null;

    for (const alert of lowStockAlerts) {
      currentMap.set(alert.inventoryId, alert.quantity);
      const prevQty = previousAlertSignatureRef.current.get(alert.inventoryId);
      if (initialSnapshotDoneRef.current) {
        if (prevQty === undefined || alert.quantity < prevQty) {
          newlyTriggered = alert;
        }
      }
    }

    previousAlertSignatureRef.current = currentMap;

    if (!initialSnapshotDoneRef.current) {
      initialSnapshotDoneRef.current = true;
      return;
    }

    if (newlyTriggered && soundEnabled) {
      const spokenMessage = newlyTriggered.isOutOfStock
        ? `تنبيه عاجل: نفد مخزون ${newlyTriggered.productName} في ${newlyTriggered.warehouseName}`
        : `تنبيه مخزون: انخفض رصيد ${newlyTriggered.productName} في ${newlyTriggered.warehouseName} إلى ${newlyTriggered.quantity} ${newlyTriggered.unit}`;
      playLowStockAlertSound({
        urgent: newlyTriggered.isOutOfStock,
        speak: voiceSpeakEnabled,
        spokenMessage,
      });
    }
  }, [lowStockAlerts, loadingData, soundEnabled, voiceSpeakEnabled]);

  return {
    authReady,
    user,
    loadingData,
    branches,
    warehouses,
    products,
    inventory,
    employees,
    sales,
    branchMap,
    warehouseMap,
    productMap,
    employeeMap,
    lowStockAlerts,
    soundEnabled,
    setSoundEnabled,
    voiceSpeakEnabled,
    setVoiceSpeakEnabled,
  };
}
