import React, { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, query, orderBy, doc, updateDoc, writeBatch, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { usePermissions } from '../hooks/usePermissions';
import { useAuth } from '../contexts/AuthContext';
import { getEmployees } from '../lib/employees';
import { Button } from '../components/ui/Button';
import { Plus, Search, Edit, Trash2 } from 'lucide-react';
import { formatDate } from '../lib/dateUtils';
import LeaveSalaryRelease from '../components/LeaveSalaryReleasingRequest';

interface SalaryRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  basicSalary: number;
  otAllowances: number;
  otherAllowances: number;
  attendanceAllowance: number;
  livingAllowance: number;
  foodAllowance: number;
  pension: number;
  currency: string;
  effectiveDate: Date;
  createdAt: Date;
  updatedAt?: Date;
}

interface SalaryIncrement {
  id: string;
  employeeId: string;
  employeeName: string;
  previousSalary: number;
  newSalary: number;
  incrementAmount: number;
  incrementPercentage: number;
  reason: string;
  effectiveDate: Date;
  approvedBy?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: Date;
  updatedAt?: Date;
  // Detailed field changes
  previousValues?: {
    basicSalary: number;
    otAllowances: number;
    otherAllowances: number;
    attendanceAllowance: number;
    livingAllowance: number;
    foodAllowance: number;
    pension: number;
  };
  newValues?: {
    basicSalary: number;
    otAllowances: number;
    otherAllowances: number;
    attendanceAllowance: number;
    livingAllowance: number;
    foodAllowance: number;
    pension: number;
  };
}

interface LeaveSalaryRequest {
  id: string;
  requestNo: string;
  requestType: 'upon_return' | 'leave_salary_advance';
  employeeId: string;
  employeeName: string;
  staffId: string;
  wpNo?: string;
  occupation: string;
  site: string;
  startDate: string;
  returnedDate: string;
  noOfDays: string;
  remarks: string;
  preparedBy: string;
  preparedByDesignation: string;
  checkedBy: string;
  checkedByDesignation: string;
  approvedBy: string;
  approvedByDesignation: string;
  lastLeaveReturnDate?: string;
  totalDaysCompleted?: string;
  accumulatedDays?: string;
  salaryMonths?: string;
  selectedMonths?: string[];
  status: 'applied' | 'submitted_for_approval' | 'approved' | 'handed_over_to_account' | 'paid' | 'rejected';
  createdAt: Date;
}

export const Salary: React.FC = () => {
  const { isSuperAdmin, isHRManager } = usePermissions();
  const { user } = useAuth();
  const [showIncrementForm, setShowIncrementForm] = useState(false);
  const [showEditSalaryForm, setShowEditSalaryForm] = useState(false);
  const [showAddSalaryForm, setShowAddSalaryForm] = useState(false);
  const [showIncrementLetter, setShowIncrementLetter] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showLeaveSalaryForm, setShowLeaveSalaryForm] = useState(false);
  const [showPastIncrementForm, setShowPastIncrementForm] = useState(false);
  const [selectedLeaveSalaryRequest, setSelectedLeaveSalaryRequest] = useState<LeaveSalaryRequest | null>(null);
  const [salaryRecords, setSalaryRecords] = useState<SalaryRecord[]>([]);
  const [salaryIncrements, setSalaryIncrements] = useState<SalaryIncrement[]>([]);
  const [leaveSalaryRequests, setLeaveSalaryRequests] = useState<LeaveSalaryRequest[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIncrement, setSelectedIncrement] = useState<SalaryIncrement | null>(null);
  const [selectedApprover, setSelectedApprover] = useState('chairman');
  const [historyEmployeeId, setHistoryEmployeeId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [incrementEmployeeSearch, setIncrementEmployeeSearch] = useState('');
  const [pastIncrementEmployeeSearch, setPastIncrementEmployeeSearch] = useState('');
  const [addSalaryEmployeeSearch, setAddSalaryEmployeeSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState<'all' | 'male-foreign' | 'hulhumale-foreign' | 'batuta-maldives' | 'madi-grand' | 'bokaifushi' | 'local'>('all');
  const [showSortOrderModal, setShowSortOrderModal] = useState(false);
  const [sortOrderSearchTerm, setSortOrderSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('salaries'); // 'salaries', 'increments', or 'leave_salary'

  const [incrementForm, setIncrementForm] = useState({
    employeeId: '',
    employeeName: '',
    basicSalary: 0,
    otAllowances: 0,
    otherAllowances: 0,
    attendanceAllowance: 0,
    livingAllowance: 0,
    foodAllowance: 0,
    pension: 0,
    reason: '',
    effectiveDate: new Date().toISOString().split('T')[0],
  });

  const [editSalaryForm, setEditSalaryForm] = useState({
    id: '',
    employeeId: '',
    employeeName: '',
    basicSalary: 0,
    otAllowances: 0,
    otherAllowances: 0,
    attendanceAllowance: 0,
    livingAllowance: 0,
    foodAllowance: 0,
    pension: 0,
    effectiveDate: new Date().toISOString().split('T')[0],
  });

  const [addSalaryForm, setAddSalaryForm] = useState({
    employeeId: '',
    employeeName: '',
    basicSalary: 0,
    otAllowances: 0,
    otherAllowances: 0,
    attendanceAllowance: 0,
    livingAllowance: 0,
    foodAllowance: 0,
    pension: 0,
    effectiveDate: new Date().toISOString().split('T')[0],
  });

  const [pastIncrementForm, setPastIncrementForm] = useState({
    employeeId: '',
    employeeName: '',
    reason: '',
  });

  const [pastIncrementEntries, setPastIncrementEntries] = useState<Array<{
    basicSalary: number;
    otAllowances: number;
    otherAllowances: number;
    attendanceAllowance: number;
    livingAllowance: number;
    foodAllowance: number;
    pension: number;
    effectiveDate: string;
  }>>([
    {
      basicSalary: 0,
      otAllowances: 0,
      otherAllowances: 0,
      attendanceAllowance: 0,
      livingAllowance: 0,
      foodAllowance: 0,
      pension: 0,
      effectiveDate: new Date().toISOString().split('T')[0],
    }
  ]);

  const loadData = async () => {
    try {
      setLoading(true);

      // Only load employees if user has permission (HR Manager or Super Admin)
      // Supervisors don't need employees loaded here - the leave salary form handles its own employee loading
      if (isHRManager() || isSuperAdmin()) {
        try {
          const employeesData = await getEmployees();
          setEmployees(employeesData);
        } catch (error) {
          console.error('Error loading employees:', error);
          setEmployees([]);
        }
      }

      // Only load salary records if user has permission (HR Manager or Super Admin)
      if (isHRManager() || isSuperAdmin()) {
        try {
          const salaryQuery = query(collection(db, 'salary_records'), orderBy('createdAt', 'desc'));
          const salarySnapshot = await getDocs(salaryQuery);
          const salaryData = salarySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            effectiveDate: doc.data().effectiveDate?.toDate() || new Date(),
            createdAt: doc.data().createdAt?.toDate() || new Date(),
          })) as SalaryRecord[];
          setSalaryRecords(salaryData);
        } catch (error) {
          console.error('Error loading salary records:', error);
        }
      }

      // Only load salary increments if user has permission (HR Manager or Super Admin)
      if (isHRManager() || isSuperAdmin()) {
        try {
          const incrementQuery = query(collection(db, 'salary_increments'), orderBy('createdAt', 'desc'));
          const incrementSnapshot = await getDocs(incrementQuery);
          const incrementData = incrementSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            effectiveDate: doc.data().effectiveDate?.toDate() || new Date(),
            createdAt: doc.data().createdAt?.toDate() || new Date(),
          })) as SalaryIncrement[];
          setSalaryIncrements(incrementData);
        } catch (error) {
          console.error('Error loading salary increments:', error);
        }
      }

      // Load leave salary requests (accessible to HR Manager and Super Admin only)
      if (isHRManager() || isSuperAdmin()) {
        try {
          const leaveSalaryQuery = query(collection(db, 'leave_salary_requests'), orderBy('createdAt', 'desc'));
          const leaveSalarySnapshot = await getDocs(leaveSalaryQuery);
          console.log('Leave salary snapshot size:', leaveSalarySnapshot.size);
          const leaveSalaryData = leaveSalarySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate() || new Date(),
          })) as LeaveSalaryRequest[];
          console.log('Leave salary data loaded:', leaveSalaryData);
          setLeaveSalaryRequests(leaveSalaryData);
        } catch (error) {
          console.error('Error loading leave salary requests:', error);
        }
      }
    } catch (error) {
      console.error('Error loading salary data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleEditSalary = (salaryRecord: SalaryRecord) => {
    setEditSalaryForm({
      id: salaryRecord.id,
      employeeId: salaryRecord.employeeId,
      employeeName: salaryRecord.employeeName,
      basicSalary: salaryRecord.basicSalary,
      otAllowances: salaryRecord.otAllowances,
      otherAllowances: salaryRecord.otherAllowances,
      attendanceAllowance: salaryRecord.attendanceAllowance,
      livingAllowance: salaryRecord.livingAllowance,
      foodAllowance: salaryRecord.foodAllowance,
      pension: salaryRecord.pension || 0,
      effectiveDate: salaryRecord.effectiveDate instanceof Date ? 
        salaryRecord.effectiveDate.toISOString().split('T')[0] : 
        new Date(salaryRecord.effectiveDate).toISOString().split('T')[0],
    });
    setShowEditSalaryForm(true);
  };

  const handleSubmitEditSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!editSalaryForm.id) {
      alert('Invalid salary record');
      return;
    }

    try {
      await updateDoc(doc(db, 'salary_records', editSalaryForm.id), {
        basicSalary: parseFloat(editSalaryForm.basicSalary.toString()),
        otAllowances: parseFloat(editSalaryForm.otAllowances.toString()),
        otherAllowances: parseFloat(editSalaryForm.otherAllowances.toString()),
        attendanceAllowance: parseFloat(editSalaryForm.attendanceAllowance.toString()),
        livingAllowance: parseFloat(editSalaryForm.livingAllowance.toString()),
        foodAllowance: parseFloat(editSalaryForm.foodAllowance.toString()),
        pension: parseFloat(editSalaryForm.pension.toString()),
        effectiveDate: new Date(editSalaryForm.effectiveDate),
        updatedAt: new Date(),
      });

      alert('Salary updated successfully');
      setShowEditSalaryForm(false);
      loadData();
    } catch (error) {
      console.error('Error updating salary:', error);
      alert('Failed to update salary');
    }
  };

  const handleSubmitAddSalary = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!addSalaryForm.employeeId) {
      alert('Please select an employee');
      return;
    }

    try {
      await addDoc(collection(db, 'salary_records'), {
        employeeId: addSalaryForm.employeeId,
        employeeName: addSalaryForm.employeeName,
        basicSalary: parseFloat(addSalaryForm.basicSalary.toString()),
        otAllowances: parseFloat(addSalaryForm.otAllowances.toString()),
        otherAllowances: parseFloat(addSalaryForm.otherAllowances.toString()),
        attendanceAllowance: parseFloat(addSalaryForm.attendanceAllowance.toString()),
        livingAllowance: parseFloat(addSalaryForm.livingAllowance.toString()),
        foodAllowance: parseFloat(addSalaryForm.foodAllowance.toString()),
        pension: parseFloat(addSalaryForm.pension.toString()),
        currency: 'MVR',
        effectiveDate: new Date(addSalaryForm.effectiveDate),
        createdAt: new Date(),
      });

      alert('Salary added successfully');
      setShowAddSalaryForm(false);
      setAddSalaryForm({
        employeeId: '',
        employeeName: '',
        basicSalary: 0,
        otAllowances: 0,
        otherAllowances: 0,
        attendanceAllowance: 0,
        livingAllowance: 0,
        foodAllowance: 0,
        pension: 0,
        effectiveDate: new Date().toISOString().split('T')[0],
      });
      loadData();
    } catch (error) {
      console.error('Error adding salary:', error);
      alert('Failed to add salary');
    }
  };

  const handlePrintIncrementLetter = (increment: SalaryIncrement) => {
    setSelectedIncrement(increment);
    setShowIncrementLetter(true);
  };

  const handleSubmitIncrement = async (e: React.FormEvent) => {
    e.preventDefault();

    // Get current salary record for previous values
    const currentSalaryRecord = salaryRecords.find(r => r.employeeId === incrementForm.employeeId);

    // Calculate old total from actual previous salary record
    const oldTotal = (currentSalaryRecord?.basicSalary || 0) +
                    (currentSalaryRecord?.otAllowances || 0) +
                    (currentSalaryRecord?.otherAllowances || 0) +
                    (currentSalaryRecord?.attendanceAllowance || 0) +
                    (currentSalaryRecord?.livingAllowance || 0) +
                    (currentSalaryRecord?.foodAllowance || 0);

    // Calculate new total from form values
    const newTotal = incrementForm.basicSalary + incrementForm.otAllowances + incrementForm.otherAllowances +
                    incrementForm.attendanceAllowance + incrementForm.livingAllowance + incrementForm.foodAllowance;

    try {
      // Create salary increment record with detailed field changes
      const newIncrement: Omit<SalaryIncrement, 'id'> = {
        employeeId: incrementForm.employeeId,
        employeeName: incrementForm.employeeName,
        previousSalary: oldTotal,
        newSalary: newTotal,
        incrementAmount: newTotal - oldTotal,
        incrementPercentage: oldTotal > 0 ? ((newTotal - oldTotal) / oldTotal) * 100 : 0,
        reason: incrementForm.reason,
        effectiveDate: new Date(incrementForm.effectiveDate),
        status: isSuperAdmin() ? 'Approved' : 'Pending',
        approvedBy: isSuperAdmin() ? user?.displayName || user?.email : undefined,
        createdAt: new Date(),
        // Save detailed field changes
        previousValues: {
          basicSalary: currentSalaryRecord?.basicSalary || 0,
          otAllowances: currentSalaryRecord?.otAllowances || 0,
          otherAllowances: currentSalaryRecord?.otherAllowances || 0,
          attendanceAllowance: currentSalaryRecord?.attendanceAllowance || 0,
          livingAllowance: currentSalaryRecord?.livingAllowance || 0,
          foodAllowance: currentSalaryRecord?.foodAllowance || 0,
          pension: currentSalaryRecord?.pension || 0,
        },
        newValues: {
          basicSalary: incrementForm.basicSalary,
          otAllowances: incrementForm.otAllowances,
          otherAllowances: incrementForm.otherAllowances,
          attendanceAllowance: incrementForm.attendanceAllowance,
          livingAllowance: incrementForm.livingAllowance,
          foodAllowance: incrementForm.foodAllowance,
          pension: incrementForm.pension,
        },
      };

      await addDoc(collection(db, 'salary_increments'), newIncrement);

      // If approved, update salary record
      if (isSuperAdmin()) {
        const existingRecord = salaryRecords.find(r => r.employeeId === incrementForm.employeeId);
        if (existingRecord) {
          await updateDoc(doc(db, 'salary_records', existingRecord.id), {
            basicSalary: incrementForm.basicSalary,
            otAllowances: incrementForm.otAllowances,
            otherAllowances: incrementForm.otherAllowances,
            attendanceAllowance: incrementForm.attendanceAllowance,
            livingAllowance: incrementForm.livingAllowance,
            foodAllowance: incrementForm.foodAllowance,
            pension: incrementForm.pension,
            effectiveDate: new Date(incrementForm.effectiveDate),
            updatedAt: new Date(),
          });
        } else {
          await addDoc(collection(db, 'salary_records'), {
            employeeId: incrementForm.employeeId,
            employeeName: incrementForm.employeeName,
            basicSalary: incrementForm.basicSalary,
            otAllowances: incrementForm.otAllowances,
            otherAllowances: incrementForm.otherAllowances,
            attendanceAllowance: incrementForm.attendanceAllowance,
            livingAllowance: incrementForm.livingAllowance,
            foodAllowance: incrementForm.foodAllowance,
            pension: incrementForm.pension,
            currency: 'MVR',
            effectiveDate: new Date(incrementForm.effectiveDate),
            createdAt: new Date(),
          });
        }
      }

      alert(isSuperAdmin() ? 'Salary increment approved and updated!' : 'Salary increment request submitted for approval');
      setShowIncrementForm(false);
      setIncrementForm({
        employeeId: '',
        employeeName: '',
        basicSalary: 0,
        otAllowances: 0,
        otherAllowances: 0,
        attendanceAllowance: 0,
        livingAllowance: 0,
        foodAllowance: 0,
        pension: 0,
        reason: '',
        effectiveDate: new Date().toISOString().split('T')[0],
      });
      loadData();
    } catch (error) {
      console.error('Error submitting increment:', error);
      alert('Failed to submit increment request');
    }
  };

  const handleSubmitPastIncrement = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!pastIncrementForm.employeeId) {
      alert('Please select an employee');
      return;
    }

    if (pastIncrementEntries.length === 0) {
      alert('Please add at least one increment entry');
      return;
    }

    try {
      // Get current salary record for previous values
      const currentSalaryRecord = salaryRecords.find(r => r.employeeId === pastIncrementForm.employeeId);

      // Create increment records for each entry
      const incrementPromises = pastIncrementEntries.map(async (entry) => {
        // Calculate old total from actual previous salary record
        const oldTotal = (currentSalaryRecord?.basicSalary || 0) +
                        (currentSalaryRecord?.otAllowances || 0) +
                        (currentSalaryRecord?.otherAllowances || 0) +
                        (currentSalaryRecord?.attendanceAllowance || 0) +
                        (currentSalaryRecord?.livingAllowance || 0) +
                        (currentSalaryRecord?.foodAllowance || 0);

        // Calculate new total from entry values
        const newTotal = entry.basicSalary + entry.otAllowances + entry.otherAllowances +
                        entry.attendanceAllowance + entry.livingAllowance + entry.foodAllowance;

        // Create salary increment record
        const newIncrement: Omit<SalaryIncrement, 'id'> = {
          employeeId: pastIncrementForm.employeeId,
          employeeName: pastIncrementForm.employeeName,
          previousSalary: oldTotal,
          newSalary: newTotal,
          incrementAmount: newTotal - oldTotal,
          incrementPercentage: oldTotal > 0 ? ((newTotal - oldTotal) / oldTotal) * 100 : 0,
          reason: pastIncrementForm.reason,
          effectiveDate: new Date(entry.effectiveDate),
          status: 'Approved',
          approvedBy: user?.displayName || user?.email,
          createdAt: new Date(),
          // Save detailed field changes
          previousValues: {
            basicSalary: currentSalaryRecord?.basicSalary || 0,
            otAllowances: currentSalaryRecord?.otAllowances || 0,
            otherAllowances: currentSalaryRecord?.otherAllowances || 0,
            attendanceAllowance: currentSalaryRecord?.attendanceAllowance || 0,
            livingAllowance: currentSalaryRecord?.livingAllowance || 0,
            foodAllowance: currentSalaryRecord?.foodAllowance || 0,
            pension: currentSalaryRecord?.pension || 0,
          },
          newValues: {
            basicSalary: entry.basicSalary,
            otAllowances: entry.otAllowances,
            otherAllowances: entry.otherAllowances,
            attendanceAllowance: entry.attendanceAllowance,
            livingAllowance: entry.livingAllowance,
            foodAllowance: entry.foodAllowance,
            pension: entry.pension,
          },
        };

        return addDoc(collection(db, 'salary_increments'), newIncrement);
      });

      await Promise.all(incrementPromises);

      // Past increments do NOT update the current salary record
      alert(`${pastIncrementEntries.length} past increment(s) added to history (current salary not affected)`);
      setShowPastIncrementForm(false);
      setPastIncrementForm({
        employeeId: '',
        employeeName: '',
        reason: '',
      });
      setPastIncrementEntries([{
        basicSalary: 0,
        otAllowances: 0,
        otherAllowances: 0,
        attendanceAllowance: 0,
        livingAllowance: 0,
        foodAllowance: 0,
        pension: 0,
        effectiveDate: new Date().toISOString().split('T')[0],
      }]);
      loadData();
    } catch (error) {
      console.error('Error submitting past increments:', error);
      alert('Failed to submit past increments');
    }
  };

  const addPastIncrementEntry = () => {
    setPastIncrementEntries([
      ...pastIncrementEntries,
      {
        basicSalary: 0,
        otAllowances: 0,
        otherAllowances: 0,
        attendanceAllowance: 0,
        livingAllowance: 0,
        foodAllowance: 0,
        pension: 0,
        effectiveDate: new Date().toISOString().split('T')[0],
      }
    ]);
  };

  const removePastIncrementEntry = (index: number) => {
    if (pastIncrementEntries.length > 1) {
      setPastIncrementEntries(pastIncrementEntries.filter((_, i) => i !== index));
    }
  };

  const updatePastIncrementEntry = (index: number, field: string, value: any) => {
    setPastIncrementEntries(pastIncrementEntries.map((entry, i) => 
      i === index ? { ...entry, [field]: value } : entry
    ));
  };

  const getEmployeeSalary = (employeeId: string) => {
    return salaryRecords.find(r => r.employeeId === employeeId);
  };

  const getEmployeeIncrements = (employeeId: string) => {
    return salaryIncrements.filter(i => i.employeeId === employeeId);
  };

  const handleUpdateLeaveSalaryStatus = async (requestId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'leave_salary_requests', requestId), {
        status: newStatus,
        updatedAt: new Date(),
      });
      alert('Status updated successfully');
      loadData();
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status');
    }
  };

  const handleDeleteLeaveSalaryRequest = async (requestId: string) => {
    if (!confirm('Are you sure you want to delete this request?')) {
      return;
    }
    
    try {
      await deleteDoc(doc(db, 'leave_salary_requests', requestId));
      alert('Request deleted successfully');
      loadData();
    } catch (error) {
      console.error('Error deleting request:', error);
      alert('Failed to delete request');
    }
  };

  const handleEditLeaveSalaryRequest = (request: LeaveSalaryRequest) => {
    setSelectedLeaveSalaryRequest(request);
    setShowLeaveSalaryForm(true);
  };

  const handlePrintLeaveSalaryRequest = (request: LeaveSalaryRequest) => {
    setSelectedLeaveSalaryRequest(request);
    setShowLeaveSalaryForm(true);
  };

  // Filter employees based on search term and area
  const filteredEmployees = employees.filter(employee => {
    const matchesSearch = employee.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      employee.employeeId?.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (!matchesSearch) return false;

    if (areaFilter === 'all') {
      return (employee.status || 'active').toLowerCase() === 'active';
    }

    const isActive = (employee.status || 'active').toLowerCase() === 'active';
    const workSite = employee.workSite?.toLowerCase() || '';
    const country = employee.country?.toLowerCase() || '';
    const isMaldivian = country.includes('maldives') || country.includes('mv');

    switch (areaFilter) {
      case 'male-foreign':
        return isActive && !isMaldivian && workSite.includes('male') && !workSite.includes('hulhumale');
      case 'hulhumale-foreign':
        return isActive && !isMaldivian && workSite.includes('hulhumale');
      case 'batuta-maldives':
        return isActive && workSite.includes('batuta');
      case 'madi-grand':
        return isActive && workSite.includes('madi grand');
      case 'bokaifushi':
        return isActive && !isMaldivian && workSite.includes('bokaifushi');
      case 'local':
        return isActive && isMaldivian && !workSite.includes('batuta') && !workSite.includes('madi grand');
      default:
        return isActive;
    }
  }).sort((a, b) => {
    // Sort by sortOrder for the current filter group if available, otherwise by name
    const orderA = a.sortOrder?.[areaFilter] ?? 9999;
    const orderB = b.sortOrder?.[areaFilter] ?? 9999;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return (a.fullName || '').localeCompare(b.fullName || '');
  });

  // Filter increments based on search term
  const filteredIncrements = salaryIncrements.filter(increment =>
    increment.employeeName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Group increments by employee
  const groupedIncrements = filteredIncrements.reduce((acc, increment) => {
    if (!acc[increment.employeeId]) {
      acc[increment.employeeId] = {
        employeeId: increment.employeeId,
        employeeName: increment.employeeName,
        increments: []
      };
    }
    acc[increment.employeeId].increments.push(increment);
    return acc;
  }, {} as Record<string, { employeeId: string; employeeName: string; increments: SalaryIncrement[] }>);

  const groupedIncrementsArray = Object.values(groupedIncrements).sort((a, b) =>
    a.employeeName.localeCompare(b.employeeName)
  );

  if (!isSuperAdmin() && !isHRManager()) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">You don't have permission to access this page.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">Loading salary data...</div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Salary Management</h1>
        <p className="text-gray-600 mt-2">View and manage employee salaries and increments</p>
        
        {/* Search and Actions */}
        <div className="flex flex-col sm:flex-row gap-3 mt-4 items-start sm:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-3">
            {isSuperAdmin() && (
              <Button onClick={() => setShowAddSalaryForm(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Salary
              </Button>
            )}
            {(isHRManager() || isSuperAdmin()) && (
              <Button onClick={() => setShowIncrementForm(true)}>
                <Plus className="w-4 h-4 mr-2" />
                New Salary Increment
              </Button>
            )}
            {(isHRManager() || isSuperAdmin()) && (
              <Button onClick={() => setShowPastIncrementForm(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Past Increment
              </Button>
            )}
            {(isHRManager() || isSuperAdmin()) && (
              <Button onClick={() => setShowLeaveSalaryForm(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Leave Salary Request
              </Button>
            )}
          </div>
          <div className="flex gap-3 w-full sm:w-auto">
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value as any)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Areas</option>
              <option value="male-foreign">Male Foreign</option>
              <option value="hulhumale-foreign">Hulhumale Foreign</option>
              <option value="batuta-maldives">Batuta Maldives</option>
              <option value="madi-grand">Madi Grand</option>
              <option value="bokaifushi">Bokaifushi</option>
              <option value="local">Local</option>
            </select>
            {isSuperAdmin() && (
              <Button
                variant="secondary"
                onClick={() => setShowSortOrderModal(true)}
              >
                Arrange Order
              </Button>
            )}
            <div className="relative w-full sm:w-64">
              <input
                type="text"
                placeholder="Search by name or ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-gray-400" />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mt-4 border-b border-gray-200">
          {(isHRManager() || isSuperAdmin()) && (
            <button
              onClick={() => setActiveTab('salaries')}
              className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                activeTab === 'salaries'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Current Salaries
            </button>
          )}
          {(isHRManager() || isSuperAdmin()) && (
            <button
              onClick={() => setActiveTab('increments')}
              className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                activeTab === 'increments'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Increment History
            </button>
          )}
          {(isHRManager() || isSuperAdmin()) && (
            <button
              onClick={() => setActiveTab('leave_salary')}
              className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                activeTab === 'leave_salary'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Leave Salary Requests
            </button>
          )}
        </div>
      </div>

      {/* Salary Records Table */}
      {activeTab === 'salaries' && (
        <div className="bg-white rounded-lg shadow overflow-hidden mb-6">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-lg font-semibold">Current Salaries</h3>
            <span className="text-sm text-gray-500">{filteredEmployees.length} employees</span>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-10">Order</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee ID</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Basic Salary</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">OT Allowances</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Other Allowances</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Attendance</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Living</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Gross Salary</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Pension</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Net Salary</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredEmployees.map((employee) => {
                const salary = getEmployeeSalary(employee.id);
                const grossSalary = salary ?
                  salary.basicSalary + salary.otAllowances + salary.otherAllowances +
                  salary.attendanceAllowance + salary.livingAllowance : 0;
                // Auto-calculate pension (7% of basic salary)
                // Only for Maldivians under 65 years old
                const isMaldivian = employee.country?.toLowerCase().includes('maldives') || employee.country?.toLowerCase().includes('mv');
                const age = employee.dob ? new Date().getFullYear() - new Date(employee.dob).getFullYear() : 0;
                const isUnder65 = age < 65;
                const pension = salary && isMaldivian && isUnder65 ? Math.round(salary.basicSalary * 0.07) : 0;
                const totalDeductions = pension;
                const netSalary = grossSalary - totalDeductions;
                return (
                  <tr key={employee.id}>
                    <td className="px-3 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {employee.sortOrder?.[areaFilter] || '-'}
                    </td>
                    <td className="px-3 py-4 text-sm font-medium text-gray-900">
                      {employee.fullName}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-500">
                      {employee.employeeId}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-500">
                      {salary ? `MVR ${salary.basicSalary.toLocaleString()}` : 'Not set'}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-500">
                      {salary ? `MVR ${salary.otAllowances.toLocaleString()}` : '-'}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-500">
                      {salary ? `MVR ${salary.otherAllowances.toLocaleString()}` : '-'}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-500">
                      {salary ? `MVR ${salary.attendanceAllowance.toLocaleString()}` : '-'}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-500">
                      {salary ? `MVR ${salary.livingAllowance.toLocaleString()}` : '-'}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                      {salary ? `MVR ${grossSalary.toLocaleString()}` : '-'}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap text-sm text-red-600">
                      {salary ? `MVR ${pension.toLocaleString()}` : '-'}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap text-sm font-bold text-green-700">
                      {salary ? `MVR ${netSalary.toLocaleString()}` : '-'}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap text-sm text-gray-500">
                      {isSuperAdmin() && salary && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleEditSalary(salary)}
                        >
                          Edit
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Salary Increment History */}
      {activeTab === 'increments' && (
        <div className="bg-white rounded-lg shadow overflow-hidden mb-6">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold">Salary Increment History</h3>
            <span className="text-sm text-gray-500 ml-2">{groupedIncrementsArray.length} employees</span>
          </div>
          <div className="overflow-x-auto">
            {groupedIncrementsArray.map((group) => (
              <div key={group.employeeId} className="border-b border-gray-200">
                <div className="bg-gray-50 px-6 py-3 font-semibold text-gray-900">
                  {group.employeeName} ({group.increments.length} increments)
                </div>
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                      <th className="px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Previous Salary</th>
                      <th className="px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">New Salary</th>
                      <th className="px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Increment</th>
                      <th className="px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Changes</th>
                      <th className="px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reason</th>
                      <th className="px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {group.increments
                      .sort((a, b) => new Date(a.effectiveDate).getTime() - new Date(b.effectiveDate).getTime())
                      .map((increment) => {
                        // Calculate field changes
                        const fieldChanges: string[] = [];
                        if (increment.previousValues && increment.newValues) {
                          if (increment.newValues.basicSalary !== increment.previousValues.basicSalary) {
                            fieldChanges.push(`Basic: ${increment.previousValues.basicSalary} → ${increment.newValues.basicSalary}`);
                          }
                          if (increment.newValues.otAllowances !== increment.previousValues.otAllowances) {
                            fieldChanges.push(`OT: ${increment.previousValues.otAllowances} → ${increment.newValues.otAllowances}`);
                          }
                          if (increment.newValues.otherAllowances !== increment.previousValues.otherAllowances) {
                            fieldChanges.push(`Other: ${increment.previousValues.otherAllowances} → ${increment.newValues.otherAllowances}`);
                          }
                          if (increment.newValues.attendanceAllowance !== increment.previousValues.attendanceAllowance) {
                            fieldChanges.push(`Attendance: ${increment.previousValues.attendanceAllowance} → ${increment.newValues.attendanceAllowance}`);
                          }
                          if (increment.newValues.livingAllowance !== increment.previousValues.livingAllowance) {
                            fieldChanges.push(`Living: ${increment.previousValues.livingAllowance} → ${increment.newValues.livingAllowance}`);
                          }
                          if (increment.newValues.foodAllowance !== increment.previousValues.foodAllowance) {
                            fieldChanges.push(`Food: ${increment.previousValues.foodAllowance} → ${increment.newValues.foodAllowance}`);
                          }
                          if (increment.newValues.pension !== increment.previousValues.pension) {
                            fieldChanges.push(`Pension: ${increment.previousValues.pension} → ${increment.newValues.pension}`);
                          }
                        }
                        return (
                      <tr key={increment.id}>
                        <td className="px-6 py-3 whitespace-nowrap text-sm text-gray-500">
                          {formatDate(new Date(increment.effectiveDate))}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-sm text-gray-500">
                          MVR {increment.previousSalary.toLocaleString()}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-sm text-gray-500">
                          MVR {increment.newSalary.toLocaleString()}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-sm text-gray-500">
                          <span className="text-green-600">
                            +MVR {increment.incrementAmount.toLocaleString()} ({increment.incrementPercentage.toFixed(1)}%)
                          </span>
                        </td>
                        <td className="px-6 py-3 text-sm text-gray-500 max-w-xs">
                          {fieldChanges.length > 0 ? (
                            <div className="text-xs space-y-1">
                              {fieldChanges.slice(0, 3).map((change, idx) => (
                                <div key={idx} className="text-blue-600">{change}</div>
                              ))}
                              {fieldChanges.length > 3 && (
                                <div className="text-gray-400">+{fieldChanges.length - 3} more changes</div>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-400">No details available</span>
                          )}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-sm text-gray-500">
                          {increment.reason}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                            increment.status === 'Approved' ? 'bg-green-100 text-green-800' :
                            increment.status === 'Rejected' ? 'bg-red-100 text-red-800' :
                            'bg-yellow-100 text-yellow-800'
                          }`}>
                            {increment.status}
                          </span>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap">
                          {increment.status === 'Approved' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handlePrintIncrementLetter(increment)}
                            >
                              Print Letter
                            </Button>
                          )}
                        </td>
                      </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            ))}
            {groupedIncrementsArray.length === 0 && (
              <div className="px-6 py-4 text-center text-sm text-gray-500">
                No increment history found
              </div>
            )}
          </div>
        </div>
      )}

      {/* Salary History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Salary Increment History</h2>
              <Button variant="ghost" onClick={() => setShowHistoryModal(false)}>✕</Button>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Select Employee</label>
              <select
                value={historyEmployeeId}
                onChange={(e) => setHistoryEmployeeId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select an employee...</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.fullName} - {employee.employeeId}
                  </option>
                ))}
              </select>
            </div>

            {historyEmployeeId && (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Previous Salary</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">New Salary</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Increment</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reason</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {getEmployeeIncrements(historyEmployeeId).map((increment) => (
                      <tr key={increment.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {formatDate(new Date(increment.effectiveDate))}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          MVR {increment.previousSalary.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          MVR {increment.newSalary.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          <span className="text-green-600">
                            +MVR {increment.incrementAmount.toLocaleString()} ({increment.incrementPercentage.toFixed(1)}%)
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {increment.reason}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                            increment.status === 'Approved' ? 'bg-green-100 text-green-800' :
                            increment.status === 'Rejected' ? 'bg-red-100 text-red-800' :
                            'bg-yellow-100 text-yellow-800'
                          }`}>
                            {increment.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {increment.status === 'Approved' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handlePrintIncrementLetter(increment)}
                            >
                              Print Letter
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {getEmployeeIncrements(historyEmployeeId).length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-500">
                          No increment history found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Leave Salary Requests Table */}
      {activeTab === 'leave_salary' && (
        <div className="bg-white rounded-lg shadow overflow-hidden mb-6">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold">Leave Salary Releasing Requests</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Request No</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Staff ID</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">WP No</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Leave Period</th>
                  <th className="px-2 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Days</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {leaveSalaryRequests.map((request) => (
                  <tr key={request.id}>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                      {request.requestNo}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                      {request.employeeName}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                      {request.staffId}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                      {request.wpNo || '-'}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                      {request.startDate} to {request.returnedDate}
                    </td>
                    <td className="px-2 py-4 whitespace-nowrap text-sm text-gray-500">
                      {request.noOfDays}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        request.status === 'approved' ? 'bg-green-100 text-green-800' :
                        request.status === 'paid' ? 'bg-blue-100 text-blue-800' :
                        request.status === 'handed_over_to_account' ? 'bg-purple-100 text-purple-800' :
                        request.status === 'submitted_for_approval' ? 'bg-yellow-100 text-yellow-800' :
                        request.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        request.status === 'applied' ? 'bg-gray-100 text-gray-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {request.status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex gap-1 flex-wrap">
                        <select
                          value={request.status}
                          onChange={(e) => handleUpdateLeaveSalaryStatus(request.id, e.target.value)}
                          className="px-2 py-1 text-xs border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="applied">Applied</option>
                          <option value="submitted_for_approval">Submitted for Approval</option>
                          <option value="approved">Approved</option>
                          <option value="handed_over_to_account">Handed Over to Account</option>
                          <option value="paid">Paid</option>
                          <option value="rejected">Rejected</option>
                        </select>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleEditLeaveSalaryRequest(request)}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleDeleteLeaveSalaryRequest(request.id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handlePrintLeaveSalaryRequest(request)}
                        >
                          Print
                        </Button>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(new Date(request.createdAt))}
                    </td>
                  </tr>
                ))}
                {leaveSalaryRequests.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-6 py-4 text-center text-sm text-gray-500">
                      No leave salary requests found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Increment Form Modal */}
      {showIncrementForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Salary Increment</h2>
              <Button variant="ghost" onClick={() => setShowIncrementForm(false)}>✕</Button>
            </div>

            <form onSubmit={handleSubmitIncrement}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Select Employee</label>
                  <input
                    type="text"
                    placeholder="Search employee..."
                    value={incrementEmployeeSearch}
                    onChange={(e) => setIncrementEmployeeSearch(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 mb-2"
                  />
                  <select
                    required
                    value={incrementForm.employeeId}
                    onChange={(e) => {
                      const employee = employees.find(emp => emp.id === e.target.value);
                      if (employee) {
                        const salaryRecord = salaryRecords.find(r => r.employeeId === employee.id);
                        setIncrementForm({
                          ...incrementForm,
                          employeeId: employee.id,
                          employeeName: employee.fullName,
                          basicSalary: salaryRecord?.basicSalary || 0,
                          otAllowances: salaryRecord?.otAllowances || 0,
                          otherAllowances: salaryRecord?.otherAllowances || 0,
                          attendanceAllowance: salaryRecord?.attendanceAllowance || 0,
                          livingAllowance: salaryRecord?.livingAllowance || 0,
                          foodAllowance: salaryRecord?.foodAllowance || 0,
                          pension: salaryRecord?.pension || 0,
                        });
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select an employee...</option>
                    {employees
                      .filter(emp => 
                        emp.fullName?.toLowerCase().includes(incrementEmployeeSearch.toLowerCase()) ||
                        emp.employeeId?.toLowerCase().includes(incrementEmployeeSearch.toLowerCase())
                      )
                      .map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.fullName} - {employee.employeeId}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Basic Salary</label>
                    <input
                      type="number"
                      required
                      value={incrementForm.basicSalary}
                      onChange={(e) => setIncrementForm({ ...incrementForm, basicSalary: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">OT Allowances</label>
                    <input
                      type="number"
                      value={incrementForm.otAllowances}
                      onChange={(e) => setIncrementForm({ ...incrementForm, otAllowances: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Other Allowances</label>
                    <input
                      type="number"
                      value={incrementForm.otherAllowances}
                      onChange={(e) => setIncrementForm({ ...incrementForm, otherAllowances: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Attendance Allowance</label>
                    <input
                      type="number"
                      value={incrementForm.attendanceAllowance}
                      onChange={(e) => setIncrementForm({ ...incrementForm, attendanceAllowance: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Living Allowance</label>
                    <input
                      type="number"
                      value={incrementForm.livingAllowance}
                      onChange={(e) => setIncrementForm({ ...incrementForm, livingAllowance: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Food Allowance</label>
                    <input
                      type="number"
                      value={incrementForm.foodAllowance}
                      onChange={(e) => setIncrementForm({ ...incrementForm, foodAllowance: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Pension</label>
                    <input
                      type="number"
                      value={incrementForm.pension}
                      onChange={(e) => setIncrementForm({ ...incrementForm, pension: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-700">Total Gross Salary:</span>
                    <span className="text-lg font-bold text-gray-900">
                      MVR {(incrementForm.basicSalary + incrementForm.otAllowances + incrementForm.otherAllowances +
                        incrementForm.attendanceAllowance + incrementForm.livingAllowance + incrementForm.foodAllowance).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Effective Date</label>
                  <input
                    type="date"
                    required
                    value={incrementForm.effectiveDate}
                    onChange={(e) => setIncrementForm({ ...incrementForm, effectiveDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                  <textarea
                    required
                    rows={3}
                    value={incrementForm.reason}
                    onChange={(e) => setIncrementForm({ ...incrementForm, reason: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter reason for salary increment..."
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button type="button" variant="ghost" onClick={() => setShowIncrementForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1">
                  {isSuperAdmin() ? 'Approve & Update' : 'Submit for Approval'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Past Increment Form Modal */}
      {showPastIncrementForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Add Past Increments</h2>
              <Button variant="ghost" onClick={() => setShowPastIncrementForm(false)}>✕</Button>
            </div>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
              <p className="text-sm text-yellow-800">
                <strong>Note:</strong> This will add past increments to the history but will NOT affect the current salary. You can add multiple increments with different dates and values.
              </p>
            </div>

            <form onSubmit={handleSubmitPastIncrement}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Select Employee</label>
                  <input
                    type="text"
                    placeholder="Search employee..."
                    value={pastIncrementEmployeeSearch}
                    onChange={(e) => setPastIncrementEmployeeSearch(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 mb-2"
                  />
                  <select
                    required
                    value={pastIncrementForm.employeeId}
                    onChange={(e) => {
                      const employee = employees.find(emp => emp.id === e.target.value);
                      if (employee) {
                        setPastIncrementForm({
                          ...pastIncrementForm,
                          employeeId: employee.id,
                          employeeName: employee.fullName,
                        });
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select an employee...</option>
                    {employees
                      .filter(emp => 
                        emp.fullName?.toLowerCase().includes(pastIncrementEmployeeSearch.toLowerCase()) ||
                        emp.employeeId?.toLowerCase().includes(pastIncrementEmployeeSearch.toLowerCase())
                      )
                      .map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.fullName} - {employee.employeeId}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reason (applies to all entries)</label>
                  <textarea
                    required
                    rows={2}
                    value={pastIncrementForm.reason}
                    onChange={(e) => setPastIncrementForm({ ...pastIncrementForm, reason: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter reason for past increments..."
                  />
                </div>

                <div className="border-t pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold">Increment Entries</h3>
                    <Button type="button" size="sm" onClick={addPastIncrementEntry}>
                      <Plus className="w-4 h-4 mr-1" />
                      Add Entry
                    </Button>
                  </div>

                  {pastIncrementEntries.map((entry, index) => (
                    <div key={index} className="border rounded-lg p-4 mb-3 bg-gray-50">
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-sm">Entry #{index + 1}</span>
                        {pastIncrementEntries.length > 1 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => removePastIncrementEntry(index)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 mb-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Effective Date</label>
                          <input
                            type="date"
                            required
                            value={entry.effectiveDate}
                            onChange={(e) => updatePastIncrementEntry(index, 'effectiveDate', e.target.value)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Basic Salary</label>
                          <input
                            type="number"
                            required
                            value={entry.basicSalary}
                            onChange={(e) => updatePastIncrementEntry(index, 'basicSalary', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">OT Allowances</label>
                          <input
                            type="number"
                            value={entry.otAllowances}
                            onChange={(e) => updatePastIncrementEntry(index, 'otAllowances', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Other Allowances</label>
                          <input
                            type="number"
                            value={entry.otherAllowances}
                            onChange={(e) => updatePastIncrementEntry(index, 'otherAllowances', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Attendance Allowance</label>
                          <input
                            type="number"
                            value={entry.attendanceAllowance}
                            onChange={(e) => updatePastIncrementEntry(index, 'attendanceAllowance', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Living Allowance</label>
                          <input
                            type="number"
                            value={entry.livingAllowance}
                            onChange={(e) => updatePastIncrementEntry(index, 'livingAllowance', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Food Allowance</label>
                          <input
                            type="number"
                            value={entry.foodAllowance}
                            onChange={(e) => updatePastIncrementEntry(index, 'foodAllowance', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Pension</label>
                          <input
                            type="number"
                            value={entry.pension}
                            onChange={(e) => updatePastIncrementEntry(index, 'pension', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                          />
                        </div>
                      </div>

                      <div className="bg-white p-2 rounded-lg">
                        <div className="flex justify-between items-center text-sm">
                          <span className="font-medium text-gray-700">Total Gross:</span>
                          <span className="font-bold text-gray-900">
                            MVR {(entry.basicSalary + entry.otAllowances + entry.otherAllowances +
                              entry.attendanceAllowance + entry.livingAllowance + entry.foodAllowance).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button type="button" variant="ghost" onClick={() => setShowPastIncrementForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1">
                  Add {pastIncrementEntries.length} Increment(s) to History
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Leave Salary Releasing Request Modal */}
      {showLeaveSalaryForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 p-4 border-b no-print">
              <h2 className="text-xl font-bold">
                {selectedLeaveSalaryRequest ? 'View/Print Leave Salary Request' : 'Leave Salary Releasing Request'}
              </h2>
              <Button variant="ghost" onClick={() => { setShowLeaveSalaryForm(false); setSelectedLeaveSalaryRequest(null); }}>✕</Button>
            </div>
            <LeaveSalaryRelease prefillData={selectedLeaveSalaryRequest || undefined} />
          </div>
        </div>
      )}

      {/* Edit Salary Form Modal */}
      {showEditSalaryForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Edit Salary</h2>
              <Button variant="ghost" onClick={() => setShowEditSalaryForm(false)}>✕</Button>
            </div>

            <form onSubmit={handleSubmitEditSalary}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Employee</label>
                  <input
                    type="text"
                    value={editSalaryForm.employeeName}
                    disabled
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Basic Salary</label>
                    <input
                      type="number"
                      required
                      value={editSalaryForm.basicSalary}
                      onChange={(e) => {
                        const basicSalary = parseFloat(e.target.value) || 0;
                        const employee = employees.find(emp => emp.id === editSalaryForm.employeeId);
                        const isMaldivian = employee?.country?.toLowerCase().includes('maldives') || employee?.country?.toLowerCase().includes('mv');
                        const age = employee?.dob ? new Date().getFullYear() - new Date(employee.dob).getFullYear() : 0;
                        const isUnder65 = age < 65;
                        const autoPension = isMaldivian && isUnder65 ? Math.round(basicSalary * 0.07) : 0;
                        setEditSalaryForm({ 
                          ...editSalaryForm, 
                          basicSalary,
                          pension: autoPension
                        });
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">OT Allowances</label>
                    <input
                      type="number"
                      required
                      value={editSalaryForm.otAllowances}
                      onChange={(e) => setEditSalaryForm({ ...editSalaryForm, otAllowances: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Other Allowances</label>
                    <input
                      type="number"
                      required
                      value={editSalaryForm.otherAllowances}
                      onChange={(e) => setEditSalaryForm({ ...editSalaryForm, otherAllowances: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Attendance Allowance</label>
                    <input
                      type="number"
                      required
                      value={editSalaryForm.attendanceAllowance}
                      onChange={(e) => setEditSalaryForm({ ...editSalaryForm, attendanceAllowance: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Living Allowance</label>
                    <input
                      type="number"
                      required
                      value={editSalaryForm.livingAllowance}
                      onChange={(e) => setEditSalaryForm({ ...editSalaryForm, livingAllowance: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Food Allowance</label>
                    <input
                      type="number"
                      required
                      value={editSalaryForm.foodAllowance}
                      onChange={(e) => setEditSalaryForm({ ...editSalaryForm, foodAllowance: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Pension</label>
                    <input
                      type="number"
                      value={editSalaryForm.pension}
                      onChange={(e) => setEditSalaryForm({ ...editSalaryForm, pension: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Effective Date</label>
                    <input
                      type="date"
                      required
                      value={editSalaryForm.effectiveDate}
                      onChange={(e) => setEditSalaryForm({ ...editSalaryForm, effectiveDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button type="button" variant="ghost" onClick={() => setShowEditSalaryForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1">
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Salary Form Modal */}
      {showAddSalaryForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Add Salary</h2>
              <Button variant="ghost" onClick={() => setShowAddSalaryForm(false)}>✕</Button>
            </div>

            <form onSubmit={handleSubmitAddSalary}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Select Employee</label>
                  <input
                    type="text"
                    placeholder="Search employee..."
                    value={addSalaryEmployeeSearch}
                    onChange={(e) => setAddSalaryEmployeeSearch(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 mb-2"
                  />
                  <select
                    required
                    value={addSalaryForm.employeeId}
                    onChange={(e) => {
                      const employee = employees.find(emp => emp.id === e.target.value);
                      if (employee) {
                        setAddSalaryForm({
                          ...addSalaryForm,
                          employeeId: employee.id,
                          employeeName: employee.fullName,
                          effectiveDate: employee.joinDate ? new Date(employee.joinDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
                        });
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select an employee...</option>
                    {employees
                      .filter(emp => 
                        emp.fullName?.toLowerCase().includes(addSalaryEmployeeSearch.toLowerCase()) ||
                        emp.employeeId?.toLowerCase().includes(addSalaryEmployeeSearch.toLowerCase())
                      )
                      .map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.fullName} - {employee.employeeId}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Basic Salary</label>
                    <input
                      type="number"
                      required
                      value={addSalaryForm.basicSalary}
                      onChange={(e) => {
                        const basicSalary = parseFloat(e.target.value) || 0;
                        const employee = employees.find(emp => emp.id === addSalaryForm.employeeId);
                        const isMaldivian = employee?.country?.toLowerCase().includes('maldives') || employee?.country?.toLowerCase().includes('mv');
                        const age = employee?.dob ? new Date().getFullYear() - new Date(employee.dob).getFullYear() : 0;
                        const isUnder65 = age < 65;
                        const autoPension = isMaldivian && isUnder65 ? Math.round(basicSalary * 0.07) : 0;
                        setAddSalaryForm({ 
                          ...addSalaryForm, 
                          basicSalary,
                          pension: autoPension
                        });
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">OT Allowances</label>
                    <input
                      type="number"
                      required
                      value={addSalaryForm.otAllowances}
                      onChange={(e) => setAddSalaryForm({ ...addSalaryForm, otAllowances: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Other Allowances</label>
                    <input
                      type="number"
                      required
                      value={addSalaryForm.otherAllowances}
                      onChange={(e) => setAddSalaryForm({ ...addSalaryForm, otherAllowances: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Attendance Allowance</label>
                    <input
                      type="number"
                      required
                      value={addSalaryForm.attendanceAllowance}
                      onChange={(e) => setAddSalaryForm({ ...addSalaryForm, attendanceAllowance: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Living Allowance</label>
                    <input
                      type="number"
                      required
                      value={addSalaryForm.livingAllowance}
                      onChange={(e) => setAddSalaryForm({ ...addSalaryForm, livingAllowance: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Food Allowance</label>
                    <input
                      type="number"
                      required
                      value={addSalaryForm.foodAllowance}
                      onChange={(e) => setAddSalaryForm({ ...addSalaryForm, foodAllowance: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Pension</label>
                    <input
                      type="number"
                      value={addSalaryForm.pension}
                      onChange={(e) => setAddSalaryForm({ ...addSalaryForm, pension: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Effective Date</label>
                    <input
                      type="date"
                      required
                      value={addSalaryForm.effectiveDate}
                      onChange={(e) => setAddSalaryForm({ ...addSalaryForm, effectiveDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button type="button" variant="ghost" onClick={() => setShowAddSalaryForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1">
                  Add Salary
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Salary Increment Letter Modal */}
      {showIncrementLetter && selectedIncrement && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Salary Increment Letter</h2>
              <Button variant="ghost" onClick={() => setShowIncrementLetter(false)}>✕</Button>
            </div>

            <div id="increment-letter" className="border border-gray-300 p-8 bg-white">
              {/* Letterhead */}
              <div className="text-center mb-8 pb-4 border-b-2 border-gray-300">
                <div className="flex items-center justify-center mb-2">
                  <img src="/Madihaa 2026 (1).png" alt="Madihaa Logo" className="h-16 w-16 object-contain" />
                </div>
                <h1 className="text-2xl font-bold text-gray-900">Madihaa Pvt Ltd</h1>
                <p className="text-sm text-gray-600">Human Resource Management System</p>
                <p className="text-xs text-gray-500 mt-1">Salary Increment Letter</p>
              </div>

              {/* Letter Content */}
              <div className="space-y-4">
                <div className="text-right text-sm text-gray-600">
                  Date: {formatDate(new Date())}
                </div>

                <div className="mb-4">
                  <p className="font-semibold">To,</p>
                  <p className="font-semibold">{selectedIncrement.employeeName}</p>
                  <p className="text-sm text-gray-600">Employee ID: {employees.find(e => e.id === selectedIncrement.employeeId)?.employeeId || selectedIncrement.employeeId}</p>
                </div>

                <div className="mb-4">
                  <p className="font-semibold mb-2">Subject: Salary Increment Letter</p>
                </div>

                <div className="space-y-2 text-sm">
                  <p>Dear {selectedIncrement.employeeName},</p>
                  <p className="mb-4">
                    We are delighted to inform you that, in recognition of your outstanding performance and valuable contributions to Madihaa Pvt Ltd, your salary has been reviewed and increased. This increment is effective from {formatDate(new Date(selectedIncrement.effectiveDate))}.
                  </p>

                  <table className="w-full border-collapse border border-gray-300 mb-4">
                    <tbody>
                      <tr>
                        <td className="border border-gray-300 px-4 py-2 font-semibold">Increment Amount</td>
                        <td className="border border-gray-300 px-4 py-2 text-green-600 font-semibold">+MVR {selectedIncrement.incrementAmount.toLocaleString()}</td>
                      </tr>
                      <tr>
                        <td className="border border-gray-300 px-4 py-2 font-semibold">New Total Salary</td>
                        <td className="border border-gray-300 px-4 py-2 font-semibold">MVR {selectedIncrement.newSalary.toLocaleString()}</td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="mb-4">
                    We truly appreciate your dedication, hard work, and commitment to excellence. This increment reflects our confidence in your abilities and our desire to see you continue to grow with the organization.
                  </p>

                  <p className="mb-4">
                    We look forward to your continued success and contributions to our team.
                  </p>

                  <p className="mb-6">
                    Sincerely,<br />
                    Management<br />
                    Madihaa Pvt Ltd
                  </p>

                  <div className="mt-8 pt-4 border-t border-gray-300">
                    <p className="font-semibold mb-2">Approved By:</p>
                    {selectedApprover === 'chairman' ? (
                      <div className="mt-8">
                        <p className="font-semibold text-lg">Moosa Ahmed</p>
                        <p className="text-gray-600">Chairman</p>
                      </div>
                    ) : (
                      <div className="mt-8">
                        <p className="font-semibold text-lg">Ahmed Marzooq</p>
                        <p className="text-gray-600">Managing Director</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Approver Selection */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Select Approver:</label>
              <select
                value={selectedApprover}
                onChange={(e) => setSelectedApprover(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="chairman">Moosa Ahmed - Chairman</option>
                <option value="md">Ahmed Marzooq - Managing Director</option>
              </select>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 mt-6">
              <Button
                onClick={() => {
                  const printContent = document.getElementById('increment-letter');
                  if (printContent) {
                    const printWindow = window.open('', '_blank');
                    if (printWindow) {
                      printWindow.document.write(`
                        <html>
                          <head>
                            <title>Salary Increment Letter</title>
                            <style>
                              body { font-family: Arial, sans-serif; padding: 20px; }
                              @media print { body { padding: 0; } }
                            </style>
                          </head>
                          <body>${printContent.innerHTML}</body>
                        </html>
                      `);
                      printWindow.document.close();
                      printWindow.print();
                    }
                  }
                }}
                className="flex-1"
              >
                Print Letter
              </Button>
              <Button
                variant="secondary"
                onClick={() => setShowIncrementLetter(false)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Sort Order Modal */}
      {showSortOrderModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Arrange Employee Order - {areaFilter === 'all' ? 'All Areas' : areaFilter}</h2>
              <Button variant="ghost" onClick={() => setShowSortOrderModal(false)}>✕</Button>
            </div>

            <div className="mb-4">
              <input
                type="text"
                placeholder="Search employee by name or ID..."
                value={sortOrderSearchTerm}
                onChange={(e) => setSortOrderSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div className="space-y-3">
              {filteredEmployees
                .filter(employee => 
                  employee.fullName?.toLowerCase().includes(sortOrderSearchTerm.toLowerCase()) ||
                  employee.employeeId?.toLowerCase().includes(sortOrderSearchTerm.toLowerCase())
                )
                .sort((a, b) => {
                  const orderA = a.sortOrder?.[areaFilter] ?? 9999;
                  const orderB = b.sortOrder?.[areaFilter] ?? 9999;
                  if (orderA !== orderB) {
                    return orderA - orderB;
                  }
                  return (a.fullName || '').localeCompare(b.fullName || '');
                })
                .map((employee, index) => (
                <div key={employee.id} className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg">
                  <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center font-bold">
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{employee.fullName}</p>
                    <p className="text-sm text-gray-500">{employee.employeeId} - {employee.jobLevel || ''}</p>
                  </div>
                  <input
                    type="number"
                    min="1"
                    value={employee.sortOrder?.[areaFilter] || ''}
                    onChange={(e) => {
                      const updatedEmployees = employees.map(emp =>
                        emp.id === employee.id 
                          ? { ...emp, sortOrder: { ...(emp.sortOrder || {}), [areaFilter]: parseInt(e.target.value) || 0 } }
                          : emp
                      );
                      setEmployees(updatedEmployees);
                    }}
                    className="w-20 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Order"
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-3 mt-6">
              <Button type="button" variant="ghost" onClick={() => setShowSortOrderModal(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                className="flex-1"
                onClick={async () => {
                  try {
                    const batch = writeBatch(db);
                    filteredEmployees.forEach(employee => {
                      const sortOrderForGroup = employee.sortOrder?.[areaFilter];
                      if (sortOrderForGroup !== undefined && sortOrderForGroup !== null) {
                        const empRef = doc(db, 'employees', employee.id);
                        batch.update(empRef, { 
                          [`sortOrder.${areaFilter}`]: sortOrderForGroup 
                        });
                      }
                    });
                    await batch.commit();
                    alert('Order saved successfully');
                    setShowSortOrderModal(false);
                    setSortOrderSearchTerm('');
                    loadData();
                  } catch (error) {
                    console.error('Error saving order:', error);
                    alert('Failed to save order');
                  }
                }}
              >
                Save Order
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
