import { collection, addDoc, getDocs, doc, updateDoc, deleteDoc, query, orderBy, Timestamp } from 'firebase/firestore';
import { db } from './firebase';

export interface JobDescription {
  id?: string;
  jobTitle: string;
  department: string;
  location: string;
  reportingTo: string;
  jobPurpose: string;
  responsibilities: string;
  authorityBoundaries: string;
  performanceKPIs: string;
  assignedEmployees?: string[]; // Array of employee IDs
  employeeSignatureLabel?: string;
  hrSignatureLabel?: string;
  managementSignatureLabel?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const createJobDescription = async (data: Omit<JobDescription, 'id' | 'createdAt' | 'updatedAt'>) => {
  const docRef = await addDoc(collection(db, 'jobDescriptions'), {
    ...data,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  return docRef.id;
};

export const getJobDescriptions = async () => {
  const q = query(collection(db, 'jobDescriptions'), orderBy('createdAt', 'desc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
  })) as JobDescription[];
};

export const updateJobDescription = async (id: string, data: Partial<JobDescription>) => {
  const docRef = doc(db, 'jobDescriptions', id);
  await updateDoc(docRef, {
    ...data,
    updatedAt: Timestamp.now(),
  });
};

export const deleteJobDescription = async (id: string) => {
  await deleteDoc(doc(db, 'jobDescriptions', id));
};
