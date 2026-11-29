import { 
  collection, 
  doc, 
  addDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  serverTimestamp,
  Timestamp,
  limit
} from 'firebase/firestore';
import { db } from './firebase';
import type { 
  ITRequest, 
  ITAsset, 
  ITAccess, 
  ITAuditLog,
  ITRequestStatus 
} from '../types';

// Helper to convert Firestore Timestamp to Date
const toDate = (timestamp: any): Date => {
  if (!timestamp) return new Date();
  if (timestamp instanceof Timestamp) return timestamp.toDate();
  if (timestamp instanceof Date) return timestamp;
  return new Date(timestamp);
};

// Helper to convert Date to Firestore Timestamp
const toTimestamp = (date: Date | undefined): any => {
  if (!date) return null;
  return Timestamp.fromDate(date);
};

// ==================== IT REQUESTS ====================

export const createITRequest = async (request: Omit<ITRequest, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const requestData = {
    ...request,
    gmDecision: request.gmDecision ? {
      ...request.gmDecision,
      decisionAt: toTimestamp(request.gmDecision.decisionAt)
    } : null,
    opsDecision: request.opsDecision ? {
      ...request.opsDecision,
      decisionAt: toTimestamp(request.opsDecision.decisionAt)
    } : null,
    itWork: request.itWork ? {
      ...request.itWork,
      startedAt: toTimestamp(request.itWork.startedAt),
      completedAt: toTimestamp(request.itWork.completedAt),
      accessExpiryDate: toTimestamp(request.itWork.accessExpiryDate)
    } : null,
    dueDate: toTimestamp(request.dueDate),
    receiptConfirmedAt: toTimestamp(request.receiptConfirmedAt),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  const docRef = await addDoc(collection(db, 'itRequests'), requestData);
  return docRef.id;
};

export const getITRequest = async (id: string): Promise<ITRequest | null> => {
  const docRef = doc(db, 'itRequests', id);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) return null;
  const data = docSnap.data();
  return {
    id: docSnap.id,
    ...data,
    gmDecision: data.gmDecision ? {
      ...data.gmDecision,
      decisionAt: toDate(data.gmDecision.decisionAt)
    } : undefined,
    opsDecision: data.opsDecision ? {
      ...data.opsDecision,
      decisionAt: toDate(data.opsDecision.decisionAt)
    } : undefined,
    itWork: data.itWork ? {
      ...data.itWork,
      startedAt: toDate(data.itWork.startedAt),
      completedAt: toDate(data.itWork.completedAt),
      accessExpiryDate: toDate(data.itWork.accessExpiryDate)
    } : undefined,
    dueDate: toDate(data.dueDate),
    receiptConfirmedAt: toDate(data.receiptConfirmedAt),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt)
  } as ITRequest;
};

export const getMyITRequests = async (employeeId: string): Promise<ITRequest[]> => {
  const q = query(
    collection(db, 'itRequests'),
    where('requestedBy', '==', employeeId),
    orderBy('createdAt', 'desc')
  );
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => {
    const data = doc.data();
    return {
      id: doc.id,
      ...data,
      gmDecision: data.gmDecision ? {
        ...data.gmDecision,
        decisionAt: toDate(data.gmDecision.decisionAt)
      } : undefined,
      opsDecision: data.opsDecision ? {
        ...data.opsDecision,
        decisionAt: toDate(data.opsDecision.decisionAt)
      } : undefined,
      itWork: data.itWork ? {
        ...data.itWork,
        startedAt: toDate(data.itWork.startedAt),
        completedAt: toDate(data.itWork.completedAt),
        accessExpiryDate: toDate(data.itWork.accessExpiryDate)
      } : undefined,
      dueDate: toDate(data.dueDate),
      receiptConfirmedAt: toDate(data.receiptConfirmedAt),
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt)
    } as ITRequest;
  });
};

export const getAllITRequests = async (): Promise<ITRequest[]> => {
  const q = query(collection(db, 'itRequests'), orderBy('createdAt', 'desc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => {
    const data = doc.data();
    return {
      id: doc.id,
      ...data,
      gmDecision: data.gmDecision ? {
        ...data.gmDecision,
        decisionAt: toDate(data.gmDecision.decisionAt)
      } : undefined,
      opsDecision: data.opsDecision ? {
        ...data.opsDecision,
        decisionAt: toDate(data.opsDecision.decisionAt)
      } : undefined,
      itWork: data.itWork ? {
        ...data.itWork,
        startedAt: toDate(data.itWork.startedAt),
        completedAt: toDate(data.itWork.completedAt),
        accessExpiryDate: toDate(data.itWork.accessExpiryDate)
      } : undefined,
      dueDate: toDate(data.dueDate),
      receiptConfirmedAt: toDate(data.receiptConfirmedAt),
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt)
    } as ITRequest;
  });
};

export const updateITRequest = async (id: string, updates: Partial<ITRequest>): Promise<void> => {
  const docRef = doc(db, 'itRequests', id);
  const updateData: any = {
    ...updates,
    updatedAt: serverTimestamp()
  };
  
  if (updates.gmDecision?.decisionAt) {
    updateData.gmDecision = {
      ...updates.gmDecision,
      decisionAt: toTimestamp(updates.gmDecision.decisionAt)
    };
  }
  if (updates.opsDecision?.decisionAt) {
    updateData.opsDecision = {
      ...updates.opsDecision,
      decisionAt: toTimestamp(updates.opsDecision.decisionAt)
    };
  }
  if (updates.itWork?.startedAt) {
    updateData.itWork = {
      ...updates.itWork,
      startedAt: toTimestamp(updates.itWork.startedAt)
    };
  }
  if (updates.itWork?.completedAt) {
    updateData.itWork = {
      ...updates.itWork,
      completedAt: toTimestamp(updates.itWork.completedAt)
    };
  }
  if (updates.itWork?.accessExpiryDate) {
    updateData.itWork = {
      ...updates.itWork,
      accessExpiryDate: toTimestamp(updates.itWork.accessExpiryDate)
    };
  }
  if (updates.dueDate) {
    updateData.dueDate = toTimestamp(updates.dueDate);
  }
  if (updates.receiptConfirmedAt) {
    updateData.receiptConfirmedAt = toTimestamp(updates.receiptConfirmedAt);
  }
  
  await updateDoc(docRef, updateData);
};

export const deleteITRequest = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, 'itRequests', id));
};

// ==================== IT ASSETS ====================

export const createITAsset = async (asset: Omit<ITAsset, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const assetData = {
    ...asset,
    assignedAt: toTimestamp(asset.assignedAt),
    purchaseDate: toTimestamp(asset.purchaseDate),
    warrantyExpiry: toTimestamp(asset.warrantyExpiry),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  const docRef = await addDoc(collection(db, 'itAssets'), assetData);
  return docRef.id;
};

export const getITAsset = async (id: string): Promise<ITAsset | null> => {
  const docRef = doc(db, 'itAssets', id);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) return null;
  const data = docSnap.data();
  return {
    id: docSnap.id,
    ...data,
    assignedAt: toDate(data.assignedAt),
    purchaseDate: toDate(data.purchaseDate),
    warrantyExpiry: toDate(data.warrantyExpiry),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt)
  } as ITAsset;
};

export const getAllITAssets = async (): Promise<ITAsset[]> => {
  const q = query(collection(db, 'itAssets'), orderBy('createdAt', 'desc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => {
    const data = doc.data();
    return {
      id: doc.id,
      ...data,
      assignedAt: toDate(data.assignedAt),
      purchaseDate: toDate(data.purchaseDate),
      warrantyExpiry: toDate(data.warrantyExpiry),
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt)
    } as ITAsset;
  });
};

export const updateITAsset = async (id: string, updates: Partial<ITAsset>): Promise<void> => {
  const docRef = doc(db, 'itAssets', id);
  const updateData: any = {
    ...updates,
    updatedAt: serverTimestamp()
  };
  
  if (updates.assignedAt) {
    updateData.assignedAt = toTimestamp(updates.assignedAt);
  }
  if (updates.purchaseDate) {
    updateData.purchaseDate = toTimestamp(updates.purchaseDate);
  }
  if (updates.warrantyExpiry) {
    updateData.warrantyExpiry = toTimestamp(updates.warrantyExpiry);
  }
  
  await updateDoc(docRef, updateData);
};

export const deleteITAsset = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, 'itAssets', id));
};

// ==================== IT ACCESS ====================

export const createITAccess = async (access: Omit<ITAccess, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const accessData = {
    ...access,
    grantedAt: toTimestamp(access.grantedAt),
    expiryDate: toTimestamp(access.expiryDate),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  const docRef = await addDoc(collection(db, 'itAccess'), accessData);
  return docRef.id;
};

export const getITAccess = async (id: string): Promise<ITAccess | null> => {
  const docRef = doc(db, 'itAccess', id);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) return null;
  const data = docSnap.data();
  return {
    id: docSnap.id,
    ...data,
    grantedAt: toDate(data.grantedAt),
    expiryDate: toDate(data.expiryDate),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt)
  } as ITAccess;
};

export const getAllITAccess = async (): Promise<ITAccess[]> => {
  const q = query(collection(db, 'itAccess'), orderBy('createdAt', 'desc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => {
    const data = doc.data();
    return {
      id: doc.id,
      ...data,
      grantedAt: toDate(data.grantedAt),
      expiryDate: toDate(data.expiryDate),
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt)
    } as ITAccess;
  });
};

export const updateITAccess = async (id: string, updates: Partial<ITAccess>): Promise<void> => {
  const docRef = doc(db, 'itAccess', id);
  const updateData: any = {
    ...updates,
    updatedAt: serverTimestamp()
  };
  
  if (updates.grantedAt) {
    updateData.grantedAt = toTimestamp(updates.grantedAt);
  }
  if (updates.expiryDate) {
    updateData.expiryDate = toTimestamp(updates.expiryDate);
  }
  
  await updateDoc(docRef, updateData);
};

export const deleteITAccess = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, 'itAccess', id));
};

// ==================== IT AUDIT LOGS ====================

export const createITAuditLog = async (log: Omit<ITAuditLog, 'id' | 'createdAt'>): Promise<string> => {
  const logData = {
    ...log,
    createdAt: serverTimestamp()
  };
  const docRef = await addDoc(collection(db, 'itAuditLogs'), logData);
  return docRef.id;
};

export const getITAuditLogs = async (requestId?: string): Promise<ITAuditLog[]> => {
  let q;
  if (requestId) {
    q = query(
      collection(db, 'itAuditLogs'),
      where('requestId', '==', requestId),
      orderBy('createdAt', 'desc')
    );
  } else {
    q = query(collection(db, 'itAuditLogs'), orderBy('createdAt', 'desc'));
  }
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => {
    const data = doc.data() as any;
    return {
      id: doc.id,
      ...data,
      createdAt: toDate(data.createdAt)
    } as ITAuditLog;
  });
};

// ==================== WORKFLOW STATE MACHINE ====================

const ALLOWED_TRANSITIONS: Record<ITRequestStatus, Record<string, ITRequestStatus[]>> = {
  'pending_gm': {
    'general_manager': ['pending_ops', 'rejected_gm'],
    'employee': ['cancelled'],
    'super_admin': ['cancelled']
  },
  'pending_ops': {
    'operations_manager': ['pending_it', 'returned_clarification'],
    'employee': ['cancelled'],
    'super_admin': ['cancelled']
  },
  'returned_clarification': {
    'employee': ['pending_ops', 'cancelled']
  },
  'pending_it': {
    'it_officer': ['in_progress'],
    'super_admin': ['cancelled']
  },
  'in_progress': {
    'it_officer': ['on_hold', 'completed']
  },
  'on_hold': {
    'it_officer': ['in_progress']
  },
  'completed': {},
  'rejected_gm': {},
  'cancelled': {}
};

export const validateTransition = (
  currentStatus: ITRequestStatus,
  nextStatus: ITRequestStatus,
  userRole: string
): { valid: boolean; error?: string } => {
  const permittedForRole = ALLOWED_TRANSITIONS[currentStatus]?.[userRole] || [];
  
  if (!permittedForRole.includes(nextStatus)) {
    return {
      valid: false,
      error: `Invalid transition from '${currentStatus}' to '${nextStatus}' for role '${userRole}'`
    };
  }
  
  return { valid: true };
};

export const generateRequestId = async (): Promise<string> => {
  const year = new Date().getFullYear();
  const q = query(
    collection(db, 'itRequests'),
    where('requestId', '>=', `MADIHAA-IT-${year}-`),
    where('requestId', '<', `MADIHAA-IT-${year + 1}-`),
    orderBy('requestId', 'desc'),
    limit(1)
  );
  const querySnapshot = await getDocs(q);
  
  let sequence = 1;
  if (!querySnapshot.empty) {
    const lastId = querySnapshot.docs[0].data().requestId;
    const lastSequence = parseInt(lastId.split('-').pop() || '0');
    sequence = lastSequence + 1;
  }
  
  return `MADIHAA-IT-${year}-${String(sequence).padStart(4, '0')}`;
};

export const generateAssetId = async (): Promise<string> => {
  const q = query(
    collection(db, 'itAssets'),
    orderBy('assetId', 'desc'),
    limit(1)
  );
  const querySnapshot = await getDocs(q);
  
  let sequence = 1;
  if (!querySnapshot.empty) {
    const lastId = querySnapshot.docs[0].data().assetId;
    const lastSequence = parseInt(lastId.replace('MADIHAA-ASSET-', '') || '0');
    sequence = lastSequence + 1;
  }
  
  return `MADIHAA-ASSET-${String(sequence).padStart(3, '0')}`;
};
