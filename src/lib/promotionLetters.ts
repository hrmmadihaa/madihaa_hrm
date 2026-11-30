import { collection, addDoc, getDocs, doc, updateDoc, deleteDoc, query, orderBy, Timestamp } from 'firebase/firestore';
import { db } from './firebase';

export interface PromotionLetter {
  id?: string;
  employeeId: string;
  employeeName: string;
  currentPosition: string;
  newPosition: string;
  effectiveDate: string;
  reason: string;
  hasSalaryChange: boolean;
  currentSalary?: string;
  newSalary?: string;
  preparedBy: string;
  preparedByPosition: string;
  approvedBy: string;
  approvedByPosition: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const createPromotionLetter = async (data: Omit<PromotionLetter, 'id' | 'createdAt' | 'updatedAt'>) => {
  const docRef = await addDoc(collection(db, 'promotionLetters'), {
    ...data,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  return docRef.id;
};

export const getPromotionLetters = async () => {
  const q = query(collection(db, 'promotionLetters'), orderBy('createdAt', 'desc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
  })) as PromotionLetter[];
};

export const updatePromotionLetter = async (id: string, data: Partial<PromotionLetter>) => {
  const docRef = doc(db, 'promotionLetters', id);
  await updateDoc(docRef, {
    ...data,
    updatedAt: Timestamp.now(),
  });
};

export const deletePromotionLetter = async (id: string) => {
  await deleteDoc(doc(db, 'promotionLetters', id));
};
