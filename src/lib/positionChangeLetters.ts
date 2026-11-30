import { collection, addDoc, getDocs, doc, updateDoc, deleteDoc, query, orderBy, Timestamp } from 'firebase/firestore';
import { db } from './firebase';

export interface PositionChangeLetter {
  id?: string;
  employeeId: string;
  employeeName: string;
  oldPosition: string;
  newPosition: string;
  effectiveDate: string;
  reason: string;
  preparedBy: string;
  preparedByPosition: string;
  approvedBy: string;
  approvedByPosition: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const createPositionChangeLetter = async (data: Omit<PositionChangeLetter, 'id' | 'createdAt' | 'updatedAt'>) => {
  const docRef = await addDoc(collection(db, 'positionChangeLetters'), {
    ...data,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  return docRef.id;
};

export const getPositionChangeLetters = async () => {
  const q = query(collection(db, 'positionChangeLetters'), orderBy('createdAt', 'desc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
  })) as PositionChangeLetter[];
};

export const updatePositionChangeLetter = async (id: string, data: Partial<PositionChangeLetter>) => {
  const docRef = doc(db, 'positionChangeLetters', id);
  await updateDoc(docRef, {
    ...data,
    updatedAt: Timestamp.now(),
  });
};

export const deletePositionChangeLetter = async (id: string) => {
  await deleteDoc(doc(db, 'positionChangeLetters', id));
};
