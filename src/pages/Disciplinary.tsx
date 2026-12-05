import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, Plus, Printer, Edit, Trash2, AlertTriangle, User, FileText, X, RefreshCw } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { getEmployees } from '../lib/employees';
import { getDisciplinaryActions, createDisciplinaryAction, updateDisciplinaryAction, deleteDisciplinaryAction } from '../lib/disciplinary';
import { getAllWorkLocations } from '../lib/workLocation';
import { printDisciplinaryReport } from '../lib/printDisciplinaryReport';
import { printPositionChangeLetter } from '../lib/printPositionChangeLetter';
import { printPromotionLetter } from '../lib/printPromotionLetter';
import { 
  createPositionChangeLetter, 
  getPositionChangeLetters, 
  updatePositionChangeLetter, 
  deletePositionChangeLetter,
  type PositionChangeLetter 
} from '../lib/positionChangeLetters';
import { 
  createPromotionLetter, 
  getPromotionLetters, 
  updatePromotionLetter, 
  deletePromotionLetter,
  type PromotionLetter 
} from '../lib/promotionLetters';
import { collection, query, where, getDocs, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { DisciplinaryAction, DisciplinaryType, DisciplinarySeverity, DisciplinaryStatus, Employee } from '../types';
import { logActivity } from '../lib/activityLog';
import { formatDate } from '../lib/dateUtils';
import { useAuth } from '../contexts/AuthContext';
import { hasPermission } from '../lib/permissions';
import { PERMISSIONS } from '../lib/permissions';
import { ProbationExtensionLetter } from './ProbationExtensionLetter';

export const Disciplinary = () => {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [disciplinaryActions, setDisciplinaryActions] = useState<DisciplinaryAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingAction, setEditingAction] = useState<DisciplinaryAction | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState('');
  const [hrStaff, setHrStaff] = useState<any[]>([]);
  const [headOfficeStaff, setHeadOfficeStaff] = useState<any[]>([]);
  
  // Punctuality Report state
  const [showPunctualityReport, setShowPunctualityReport] = useState(false);
  const [punctualityEmployee, setPunctualityEmployee] = useState<Employee | null>(null);
  const [punctualityMonth, setPunctualityMonth] = useState('');
  const [punctualityData, setPunctualityData] = useState<any>(null);
  const [loadingPunctuality, setLoadingPunctuality] = useState(false);

  // Position Change Letter state
  const [showPositionChangeForm, setShowPositionChangeForm] = useState(false);
  const [positionChangeData, setPositionChangeData] = useState({
    employeeId: '',
    employeeName: '',
    oldPosition: '',
    newPosition: '',
    effectiveDate: new Date().toISOString().split('T')[0],
    reason: '',
    preparedBy: '',
    preparedByPosition: '',
    approvedBy: '',
    approvedByPosition: '',
  });
  const [positionChangeLetters, setPositionChangeLetters] = useState<PositionChangeLetter[]>([]);
  const [editingPositionChangeLetter, setEditingPositionChangeLetter] = useState<PositionChangeLetter | null>(null);
  const [loadingPositionChangeLetters, setLoadingPositionChangeLetters] = useState(false);

  // Promotion Letter state
  const [showPromotionForm, setShowPromotionForm] = useState(false);
  const [promotionData, setPromotionData] = useState({
    employeeId: '',
    employeeName: '',
    currentPosition: '',
    newPosition: '',
    effectiveDate: new Date().toISOString().split('T')[0],
    reason: '',
    hasSalaryChange: false,
    currentSalary: '',
    newSalary: '',
    preparedBy: '',
    preparedByPosition: '',
    approvedBy: '',
    approvedByPosition: '',
  });
  const [promotionLetters, setPromotionLetters] = useState<PromotionLetter[]>([]);
  const [editingPromotionLetter, setEditingPromotionLetter] = useState<PromotionLetter | null>(null);
  const [loadingPromotionLetters, setLoadingPromotionLetters] = useState(false);

  // Probation Extension Letter state
  const [probationExtensions, setProbationExtensions] = useState<any[]>([]);
  const [loadingProbationExtensions, setLoadingProbationExtensions] = useState(false);
  const [viewingProbationExtension, setViewingProbationExtension] = useState<any>(null);

  // Password protection state
  const [positionChangeUnlocked, setPositionChangeUnlocked] = useState(false);
  const [probationExtensionUnlocked, setProbationExtensionUnlocked] = useState(false);
  const [promotionUnlocked, setPromotionUnlocked] = useState(false);
  const [disciplinaryActionsUnlocked, setDisciplinaryActionsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPasswordModal, setShowPasswordModal] = useState<'position' | 'probation' | 'promotion' | 'disciplinary' | null>(null);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === '1041') {
      if (showPasswordModal === 'position') setPositionChangeUnlocked(true);
      if (showPasswordModal === 'probation') setProbationExtensionUnlocked(true);
      if (showPasswordModal === 'promotion') setPromotionUnlocked(true);
      if (showPasswordModal === 'disciplinary') setDisciplinaryActionsUnlocked(true);
      setShowPasswordModal(null);
      setPasswordInput('');
    } else {
      alert('Incorrect password');
    }
  };

  // Check if user has permission to view disciplinary
  if (!user || !hasPermission(user.role, PERMISSIONS.DISCIPLINARY_VIEW)) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-secondary-600">You don't have permission to access this page.</p>
      </div>
    );
  }

  // Form state
  const [formData, setFormData] = useState({
    type: 'verbal_warning' as DisciplinaryType,
    severity: 'minor' as DisciplinarySeverity,
    incidentDate: new Date().toISOString().split('T')[0],
    reportedDate: new Date().toISOString().split('T')[0],
    description: '',
    actionTaken: '',
    reportedBy: '',
    status: 'pending' as DisciplinaryStatus,
    warningLetterIssued: false,
    suspensionDays: '',
    fineAmount: '',
    notes: '',
    preparedBy: '',
    approvedBy: '',
  });

  useEffect(() => {
    loadData();
    loadPositionChangeLetters();
    loadPromotionLetters();
    loadProbationExtensions();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [empData, discData, locations] = await Promise.all([getEmployees(), getDisciplinaryActions(), getAllWorkLocations()]);
      setEmployees(empData);
      setDisciplinaryActions(discData);

      console.log('=== Disciplinary Page Debug ===');
      console.log('All work locations:', locations);
      console.log('All employees:', empData);
      console.log('First employee structure:', empData[0]);

      // Filter HR staff from Human Resources location (case-insensitive)
      const hrLocation = locations.find(loc => loc.name.toLowerCase() === 'human resources');
      console.log('HR Location found:', hrLocation);
      console.log('HR assignedStaff:', hrLocation?.assignedStaff);
      
      let finalHrStaff;
      if (hrLocation && hrLocation.assignedStaff && hrLocation.assignedStaff.length > 0) {
        const hrEmployees = empData.filter(emp => hrLocation.assignedStaff.includes(emp.id));
        console.log('HR Employees matched:', hrEmployees);
        finalHrStaff = hrEmployees;
        setHrStaff(hrEmployees);
      } else {
        console.log('Using all employees as HR fallback');
        finalHrStaff = empData;
        setHrStaff(empData);
      }

      // Filter Head Office staff from Head Office location (case-insensitive)
      const headOfficeLocation = locations.find(loc => loc.name.toLowerCase() === 'head office');
      console.log('Head Office Location found:', headOfficeLocation);
      console.log('Head Office assignedStaff:', headOfficeLocation?.assignedStaff);
      
      let finalHeadOfficeStaff;
      if (headOfficeLocation && headOfficeLocation.assignedStaff && headOfficeLocation.assignedStaff.length > 0) {
        const headOfficeEmployees = empData.filter(emp => headOfficeLocation.assignedStaff.includes(emp.id));
        console.log('Head Office Employees matched:', headOfficeEmployees);
        finalHeadOfficeStaff = headOfficeEmployees;
        setHeadOfficeStaff(headOfficeEmployees);
      } else {
        console.log('Using all employees as Head Office fallback');
        finalHeadOfficeStaff = empData;
        setHeadOfficeStaff(empData);
      }

      console.log('Final HR staff count:', finalHrStaff.length);
      console.log('Final Head Office staff count:', finalHeadOfficeStaff.length);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadPositionChangeLetters = async () => {
    try {
      setLoadingPositionChangeLetters(true);
      const letters = await getPositionChangeLetters();
      setPositionChangeLetters(letters);
    } catch (error) {
      console.error('Error loading position change letters:', error);
    } finally {
      setLoadingPositionChangeLetters(false);
    }
  };

  const loadPromotionLetters = async () => {
    try {
      setLoadingPromotionLetters(true);
      const letters = await getPromotionLetters();
      setPromotionLetters(letters);
    } catch (error) {
      console.error('Error loading promotion letters:', error);
    } finally {
      setLoadingPromotionLetters(false);
    }
  };

  const loadProbationExtensions = async () => {
    try {
      setLoadingProbationExtensions(true);
      const q = query(collection(db, 'probation_extensions'));
      const querySnapshot = await getDocs(q);
      console.log('Probation extensions query snapshot size:', querySnapshot.size);
      const data = querySnapshot.docs.map(doc => {
        const docData = doc.data();
        console.log('Probation extension doc:', doc.id, docData);
        return {
          id: doc.id,
          ...docData,
          createdAt: docData.createdAt?.toDate?.() || docData.createdAt || new Date(),
        };
      });
      setProbationExtensions(data);
      console.log('Loaded probation extensions:', data.length);
    } catch (error) {
      console.error('Error loading probation extensions:', error);
    } finally {
      setLoadingProbationExtensions(false);
    }
  };

  const handleEmployeeSelect = (employeeId: string) => {
    const employee = employees.find(emp => emp.id === employeeId);
    setSelectedEmployee(employee || null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) {
      alert('Please select an employee');
      return;
    }

    try {
      const actionData = {
        employeeId: selectedEmployee.employeeId,
        employeeName: selectedEmployee.fullName,
        employeeDepartment: selectedEmployee.department,
        employeeDesignation: selectedEmployee.designation,
        type: formData.type,
        severity: formData.severity,
        incidentDate: new Date(formData.incidentDate),
        reportedDate: new Date(formData.reportedDate),
        description: formData.description,
        actionTaken: formData.actionTaken,
        reportedBy: formData.reportedBy,
        status: formData.status,
        warningLetterIssued: formData.warningLetterIssued,
        suspensionDays: formData.suspensionDays ? parseInt(formData.suspensionDays) : undefined,
        fineAmount: formData.fineAmount ? parseFloat(formData.fineAmount) : undefined,
        notes: formData.notes,
        preparedBy: formData.preparedBy,
        approvedBy: formData.approvedBy,
      };

      if (editingAction) {
        await updateDisciplinaryAction(editingAction.id, actionData);
        await logActivity(
          'updated',
          'disciplinary_action',
          editingAction.id,
          `Updated disciplinary action for ${selectedEmployee?.fullName}`
        );
      } else {
        const result = await createDisciplinaryAction(actionData);
        await logActivity(
          'created',
          'disciplinary_action',
          result,
          `Created disciplinary action for ${selectedEmployee?.fullName}`
        );
      }

      setShowForm(false);
      setEditingAction(null);
      resetForm();
      loadData();
    } catch (error) {
      alert('Failed to save disciplinary action: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const handleEdit = (action: DisciplinaryAction) => {
    setEditingAction(action);
    setFormData({
      type: action.type,
      severity: action.severity,
      incidentDate: action.incidentDate instanceof Date ? action.incidentDate.toISOString().split('T')[0] : action.incidentDate,
      reportedDate: action.reportedDate instanceof Date ? action.reportedDate.toISOString().split('T')[0] : action.reportedDate,
      description: action.description,
      actionTaken: action.actionTaken,
      reportedBy: action.reportedBy,
      status: action.status,
      warningLetterIssued: action.warningLetterIssued,
      suspensionDays: action.suspensionDays?.toString() || '',
      fineAmount: action.fineAmount?.toString() || '',
      notes: action.notes || '',
      preparedBy: action.preparedBy || '',
      approvedBy: action.approvedBy || '',
    });
    const employee = employees.find(emp => emp.id === action.employeeId);
    setSelectedEmployee(employee || null);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this disciplinary action?')) {
      try {
        const action = disciplinaryActions.find(a => a.id === id);
        const employee = employees.find(emp => emp.id === action?.employeeId);
        await deleteDisciplinaryAction(id);
        await logActivity(
          'deleted',
          'disciplinary_action',
          id,
          `Deleted disciplinary action for ${employee?.fullName}`
        );
        loadData();
      } catch (error) {
        alert('Failed to delete: ' + (error instanceof Error ? error.message : 'Unknown error'));
      }
    }
  };

  // Punctuality Report functions
  const loadPunctualityData = async () => {
    if (!punctualityEmployee || !punctualityMonth) {
      alert('Please select an employee and month');
      return;
    }

    try {
      setLoadingPunctuality(true);
      const attendanceQuery = query(
        collection(db, 'attendance'),
        where('employeeId', '==', punctualityEmployee.employeeId)
      );
      const attendanceSnapshot = await getDocs(attendanceQuery);
      
      const monthPrefix = punctualityMonth; // YYYY-MM
      let lateCount = 0;
      let presentCount = 0;
      const lateDetails: { date: string; time: string }[] = [];
      
      attendanceSnapshot.docs.forEach(doc => {
        const data = doc.data();
        const date = data.date?.toDate ? data.date.toDate() : new Date(data.date);
        const dateStr = date.toISOString().split('T')[0];
        
        if (dateStr.startsWith(monthPrefix)) {
          if (data.lateArrival === true) {
            lateCount++;
            
            let timeStr = '';
            if (data.checkInTime) {
              const checkInTime = data.checkInTime.toDate ? data.checkInTime.toDate() : new Date(data.checkInTime);
              timeStr = checkInTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            }
            
            lateDetails.push({
              date: dateStr,
              time: timeStr
            });
          }
          if (data.status === 'present') {
            presentCount++;
          }
        }
      });

      // Calculate working days in the month (excluding Fridays)
      const [year, month] = monthPrefix.split('-').map(Number);
      const daysInMonth = new Date(year, month, 0).getDate();
      let workingDays = 0;
      
      for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month - 1, day);
        const dayOfWeek = date.getDay();
        if (dayOfWeek !== 5) { // Exclude Friday (day 5)
          workingDays++;
        }
      }

      const latePercentage = workingDays > 0 ? ((lateCount / workingDays) * 100).toFixed(2) : '0';

      setPunctualityData({
        employeeName: punctualityEmployee.fullName,
        staffId: punctualityEmployee.employeeId,
        designation: punctualityEmployee.designation,
        department: punctualityEmployee.workLocation || punctualityEmployee.workSite || punctualityEmployee.department,
        month: monthPrefix,
        lateCount,
        presentCount,
        workingDays,
        latePercentage,
        lateDetails
      });
    } catch (error) {
      console.error('Error loading punctuality data:', error);
      alert('Failed to load punctuality data');
    } finally {
      setLoadingPunctuality(false);
    }
  };

  const generatePunctualityLetter = () => {
    if (!punctualityData) return;

    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const [year, month] = punctualityData.month.split('-').map(Number);
    const monthName = monthNames[month - 1];

    const letterContent = `
      <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; line-height: 1.6;">
        <!-- Letter Header -->
        <div style="text-align: center; margin-bottom: 30px;">
          <img src="/Madihaa 2026 (1).png" alt="Company Logo" style="width: 100px; height: 100px; margin-bottom: 10px;" />
          <h1 style="font-size: 18px; font-weight: bold; margin-bottom: 8px; color: #1a1a1a;">MADIHAA COMPANY (PTE) LTD</h1>
          <p style="margin: 4px 0; font-size: 11px; color: #333;">M.Madihaa, Shaheed Ali Higun, Malé, Republic of Maldives</p>
          <p style="margin: 4px 0; font-size: 10px; color: #333;">Tel: 3328827 | Fax: 3313936 | Email: madicom@dhivehinet.net.mv</p>
          <p style="margin: 4px 0; font-size: 10px; color: #333;">Web: www.madihaaa.com</p>
        </div>
        
        <div style="border-bottom: 1px solid #000; margin-bottom: 30px;"></div>
        
        <!-- Date and Recipient -->
        <div style="margin-bottom: 40px;">
          <p style="margin: 5px 0; font-size: 12px;"><strong>Date:</strong> ${formatDate(new Date())}</p>
          <p style="margin: 15px 0 5px 0; font-size: 12px;"><strong>To:</strong></p>
          <p style="margin: 5px 0; margin-left: 20px; font-size: 12px;">${punctualityData.employeeName}</p>
          <p style="margin: 5px 0; margin-left: 20px; font-size: 12px;">${punctualityData.designation}</p>
          <p style="margin: 5px 0; margin-left: 20px; font-size: 12px;">${punctualityData.department}</p>
          <p style="margin: 5px 0; margin-left: 20px; font-size: 12px;">Staff ID: ${punctualityData.staffId}</p>
        </div>

        <!-- Subject -->
        <div style="margin-bottom: 30px;">
          <p style="margin: 5px 0; font-size: 12px;"><strong>Subject:</strong> VERBAL WARNING - PUNCTUALITY ISSUE</p>
        </div>

        <!-- Salutation -->
        <div style="margin-bottom: 20px;">
          <p style="margin: 10px 0; font-size: 12px;">Dear ${punctualityData.employeeName},</p>
        </div>

        <!-- Body -->
        <div style="margin-bottom: 30px; font-size: 12px;">
          <p style="margin: 10px 0;">This is a verbal warning to remind you about your punctuality issues. Our records show that during the month of <strong>${monthName} ${year}</strong>, you were late on <strong>${punctualityData.lateCount} occasions</strong> out of <strong>${punctualityData.workingDays} working days</strong>, which represents a late percentage of <strong>${punctualityData.latePercentage}%</strong>.</p>
          
          <p style="margin: 10px 0;">The dates and times you were late are as follows:</p>
          <table style="margin: 15px 0; margin-left: 30px; border-collapse: collapse; width: 60%;">
            <thead>
              <tr style="background-color: #f0f0f0;">
                <th style="border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 11px;">Date</th>
                <th style="border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 11px;">Check-in Time</th>
              </tr>
            </thead>
            <tbody>
              ${punctualityData.lateDetails.map((detail: { date: string; time: string }) => `
                <tr>
                  <td style="border: 1px solid #ddd; padding: 8px; font-size: 11px;">${detail.date}</td>
                  <td style="border: 1px solid #ddd; padding: 8px; font-size: 11px;">${detail.time || 'N/A'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          
          <p style="margin: 20px 0;">This level of punctuality is not acceptable and is affecting the overall productivity of the team. We expect all employees to maintain proper attendance and punctuality standards as per company policy.</p>
          
          <p style="margin: 10px 0;">We request you to improve your punctuality immediately. Continued lateness may result in further disciplinary action, including written warnings and other consequences as per company policy.</p>
          
          <p style="margin: 10px 0;">Please ensure that you arrive on time going forward. If you have any legitimate reasons for your lateness, please discuss them with your supervisor or the HR department.</p>
          
          <p style="margin: 20px 0;">We hope to see improvement in your attendance record.</p>
        </div>

        <!-- Closing -->
        <div style="margin-top: 40px;">
          <p style="margin: 10px 0; font-size: 12px;">Sincerely,</p>
          <p style="margin: 5px 0; font-size: 12px; font-weight: bold;">Human Resources Department</p>
          <p style="margin: 5px 0; font-size: 12px;">Madihaa Company Pvt Ltd</p>
        </div>
      </div>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Punctuality Warning Letter</title>
          <style>
            @media print {
              body { margin: 0; padding: 0; }
            }
          </style>
        </head>
        <body>
          ${letterContent}
        </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const resetForm = () => {
    setFormData({
      type: 'verbal_warning' as DisciplinaryType,
      severity: 'minor' as DisciplinarySeverity,
      incidentDate: new Date().toISOString().split('T')[0],
      reportedDate: new Date().toISOString().split('T')[0],
      description: '',
      actionTaken: '',
      reportedBy: '',
      status: 'pending' as DisciplinaryStatus,
      warningLetterIssued: false,
      suspensionDays: '',
      fineAmount: '',
      notes: '',
      preparedBy: '',
      approvedBy: '',
    });
    setSelectedEmployee(null);
  };

  const handlePrint = (action: DisciplinaryAction) => {
    printDisciplinaryReport(action);
  };

  const filteredActions = disciplinaryActions.filter(action =>
    action.employeeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    action.employeeId.toLowerCase().includes(searchTerm.toLowerCase()) ||
    action.employeeDepartment.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const severityColors = {
    minor: 'bg-blue-100 text-blue-800',
    moderate: 'bg-yellow-100 text-yellow-800',
    serious: 'bg-orange-100 text-orange-800',
    severe: 'bg-red-100 text-red-800',
  };

  const statusColors = {
    pending: 'bg-gray-100 text-gray-800',
    investigation: 'bg-purple-100 text-purple-800',
    confirmed: 'bg-green-100 text-green-800',
    appealed: 'bg-orange-100 text-orange-800',
    resolved: 'bg-blue-100 text-blue-800',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-secondary-900">Disciplinary Actions</h1>
          <p className="text-secondary-600 mt-1">Manage employee disciplinary records</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowPunctualityReport(true)} variant="secondary" className="w-full sm:w-auto">
            <FileText className="w-5 h-5 mr-2" />
            Punctuality Report
          </Button>
          <Button onClick={() => setShowPositionChangeForm(true)} variant="secondary" className="w-full sm:w-auto">
            <FileText className="w-5 h-5 mr-2" />
            Position Change Letter
          </Button>
          <Button onClick={() => setShowPromotionForm(true)} variant="secondary" className="w-full sm:w-auto">
            <FileText className="w-5 h-5 mr-2" />
            Promotion Letter
          </Button>
          {hasPermission(user.role, PERMISSIONS.DISCIPLINARY_CREATE) && (
            <Button onClick={() => { setShowForm(true); resetForm(); setEditingAction(null); }} className="w-full sm:w-auto">
              <Plus className="w-5 h-5 mr-2" />
              New Action
            </Button>
          )}
        </div>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl shadow-xl w-full max-w-7xl my-8"
          >
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">
                {editingAction ? 'Edit Disciplinary Action' : 'New Disciplinary Action'}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="p-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Column */}
                <div className="space-y-4">
                  {/* Employee Selection */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select Employee *
                    </label>
                    <div className="space-y-2">
                      <Input
                        placeholder="Search employee by name, ID, or department..."
                        value={employeeSearchTerm}
                        onChange={(e) => setEmployeeSearchTerm(e.target.value)}
                        icon={<Search className="w-5 h-5 text-secondary-400" />}
                      />
                      <select
                        required
                        value={selectedEmployee?.id || ''}
                        onChange={(e) => handleEmployeeSelect(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        <option value="">Choose an employee...</option>
                        {employees
                          .filter(emp =>
                            emp.fullName.toLowerCase().includes(employeeSearchTerm.toLowerCase()) ||
                            emp.employeeId.toLowerCase().includes(employeeSearchTerm.toLowerCase()) ||
                            emp.department.toLowerCase().includes(employeeSearchTerm.toLowerCase())
                          )
                          .map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.fullName} - {emp.employeeId} - {emp.department}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  {/* Selected Employee Info */}
                  {selectedEmployee && (
                    <Card>
                      <CardContent className="p-4 bg-secondary-50">
                        <div className="grid grid-cols-3 gap-4">
                          <div>
                            <p className="text-sm text-secondary-600">Name</p>
                            <p className="font-medium">{selectedEmployee.fullName}</p>
                          </div>
                          <div>
                            <p className="text-sm text-secondary-600">Department</p>
                            <p className="font-medium">{selectedEmployee.department}</p>
                          </div>
                          <div>
                            <p className="text-sm text-secondary-600">Designation</p>
                            <p className="font-medium">{selectedEmployee.designation}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    {/* Type */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Type of Action *
                      </label>
                      <select
                        required
                        value={formData.type}
                        onChange={(e) => setFormData({ ...formData, type: e.target.value as DisciplinaryType })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        <option value="verbal_warning">Verbal Warning</option>
                        <option value="written_warning_1">Written Warning 1</option>
                        <option value="written_warning_2">Written Warning 2</option>
                        <option value="written_warning_3">Written Warning 3</option>
                        <option value="final_warning">Final Warning</option>
                        <option value="termination">Termination</option>
                      </select>
                    </div>

                    {/* Severity */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Severity *
                      </label>
                      <select
                        required
                        value={formData.severity}
                        onChange={(e) => setFormData({ ...formData, severity: e.target.value as DisciplinarySeverity })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        <option value="minor">Minor</option>
                        <option value="moderate">Moderate</option>
                        <option value="serious">Serious</option>
                        <option value="severe">Severe</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Incident Date */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Incident Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={formData.incidentDate}
                        onChange={(e) => setFormData({ ...formData, incidentDate: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>

                    {/* Reported Date */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Reported Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={formData.reportedDate}
                        onChange={(e) => setFormData({ ...formData, reportedDate: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Status */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Status *
                      </label>
                      <select
                        required
                        value={formData.status}
                        onChange={(e) => setFormData({ ...formData, status: e.target.value as DisciplinaryStatus })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        <option value="pending">Pending</option>
                        <option value="investigation">Investigation</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="appealed">Appealed</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>

                    {/* Reported By */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Reported By *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.reportedBy}
                        onChange={(e) => setFormData({ ...formData, reportedBy: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                        placeholder="Name of reporter"
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Description of Incident *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="Describe the incident in detail..."
                    />
                  </div>
                </div>

                {/* Right Column */}
                <div className="space-y-4">
                  {/* Action Taken */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Action Taken *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={formData.actionTaken}
                      onChange={(e) => setFormData({ ...formData, actionTaken: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="Describe the disciplinary action taken..."
                    />
                  </div>

                  {/* Additional Options */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Additional Actions
                    </label>
                    <div className="space-y-3">
                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="warningLetter"
                          checked={formData.warningLetterIssued}
                          onChange={(e) => setFormData({ ...formData, warningLetterIssued: e.target.checked })}
                          className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                        />
                        <label htmlFor="warningLetter" className="text-sm font-medium text-gray-700">
                          Warning Letter Issued
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Suspension Days
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={formData.suspensionDays}
                            onChange={(e) => setFormData({ ...formData, suspensionDays: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                            placeholder="Number of days"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Fine Amount (MVR)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={formData.fineAmount}
                            onChange={(e) => setFormData({ ...formData, fineAmount: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                            placeholder="Amount"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Notes */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Additional Notes
                    </label>
                    <textarea
                      rows={4}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="Any additional notes or comments..."
                    />
                  </div>

                  {/* Prepared By Selector */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Prepared By (Human Resources)
                    </label>
                    <select
                      value={formData.preparedBy}
                      onChange={(e) => setFormData({ ...formData, preparedBy: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="">Select HR Staff</option>
                      {hrStaff.map(emp => (
                        <option key={emp.id} value={emp.fullName}>
                          {emp.fullName} - {emp.designation || emp.position}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Approved By Selector */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Approved By (Head Office)
                    </label>
                    <select
                      value={formData.approvedBy}
                      onChange={(e) => setFormData({ ...formData, approvedBy: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="">Select Head Office Staff</option>
                      {headOfficeStaff.map(emp => (
                        <option key={emp.id} value={emp.fullName}>
                          {emp.fullName} - {emp.designation || emp.position}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex justify-end space-x-4 pt-4 border-t border-gray-200">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => { setShowForm(false); resetForm(); setEditingAction(null); }}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  {editingAction ? 'Update' : 'Save'} Disciplinary Action
                </Button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Punctuality Report Modal */}
      {showPunctualityReport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl shadow-xl w-full max-w-2xl my-8"
          >
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">Punctuality Report</h2>
              <button
                onClick={() => setShowPunctualityReport(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Employee Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Employee *
                </label>
                <div className="space-y-2">
                  <Input
                    placeholder="Search employee by name or ID..."
                    value={employeeSearchTerm}
                    onChange={(e) => setEmployeeSearchTerm(e.target.value)}
                    icon={<Search className="w-5 h-5 text-secondary-400" />}
                  />
                  <select
                    required
                    value={punctualityEmployee?.id || ''}
                    onChange={(e) => {
                      const emp = employees.find(emp => emp.id === e.target.value);
                      setPunctualityEmployee(emp || null);
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">Choose an employee...</option>
                    {employees
                      .filter(emp =>
                        emp.fullName.toLowerCase().includes(employeeSearchTerm.toLowerCase()) ||
                        emp.employeeId.toLowerCase().includes(employeeSearchTerm.toLowerCase())
                      )
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.fullName} - {emp.employeeId}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Month Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Month *
                </label>
                <input
                  type="month"
                  required
                  value={punctualityMonth}
                  onChange={(e) => setPunctualityMonth(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              {/* Punctuality Data Display */}
              {punctualityData && (
                <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                  <h3 className="font-semibold text-gray-900">Punctuality Summary</h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Employee:</span>
                      <span className="ml-2 font-medium">{punctualityData.employeeName}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Staff ID:</span>
                      <span className="ml-2 font-medium">{punctualityData.staffId}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Designation:</span>
                      <span className="ml-2 font-medium">{punctualityData.designation}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Department:</span>
                      <span className="ml-2 font-medium">{punctualityData.department}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Month:</span>
                      <span className="ml-2 font-medium">{punctualityData.month}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Working Days:</span>
                      <span className="ml-2 font-medium">{punctualityData.workingDays}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Late Days:</span>
                      <span className="ml-2 font-medium text-red-600">{punctualityData.lateCount}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Late Percentage:</span>
                      <span className="ml-2 font-medium text-red-600">{punctualityData.latePercentage}%</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-600 text-sm">Late Dates:</span>
                    <div className="mt-2 space-y-2">
                      {punctualityData.lateDetails.map((detail: { date: string; time: string }, idx: number) => (
                        <div key={idx} className="flex items-center gap-3 px-2 py-1 bg-white border border-gray-200 rounded">
                          <span className="text-xs text-gray-600">{detail.date}</span>
                          <span className="text-xs font-medium text-gray-800">{detail.time || 'N/A'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Form Actions */}
            <div className="flex justify-end space-x-4 p-6 border-t border-gray-200">
              <Button
                variant="secondary"
                onClick={() => {
                  setShowPunctualityReport(false);
                  setPunctualityData(null);
                  setPunctualityEmployee(null);
                  setPunctualityMonth('');
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={loadPunctualityData}
                disabled={loadingPunctuality}
              >
                {loadingPunctuality ? 'Loading...' : 'Generate Report'}
              </Button>
              {punctualityData && (
                <Button
                  onClick={generatePunctualityLetter}
                  variant="primary"
                >
                  <Printer className="w-4 h-4 mr-2" />
                  Print Letter
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Position Change Letter Modal */}
      {showPositionChangeForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl shadow-xl w-full max-w-2xl my-8"
          >
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">
                {editingPositionChangeLetter ? 'Edit Position Change Letter' : 'Position Change Letter'}
              </h2>
              <button
                onClick={() => {
                  setShowPositionChangeForm(false);
                  setEditingPositionChangeLetter(null);
                  setPositionChangeData({
                    employeeId: '',
                    employeeName: '',
                    oldPosition: '',
                    newPosition: '',
                    effectiveDate: new Date().toISOString().split('T')[0],
                    reason: '',
                    preparedBy: '',
                    preparedByPosition: '',
                    approvedBy: '',
                    approvedByPosition: '',
                  });
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Employee Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Employee *
                </label>
                <div className="space-y-2">
                  <Input
                    placeholder="Search employee by name or ID..."
                    value={employeeSearchTerm}
                    onChange={(e) => setEmployeeSearchTerm(e.target.value)}
                    icon={<Search className="w-5 h-5 text-secondary-400" />}
                  />
                  <select
                    required
                    value={positionChangeData.employeeId}
                    onChange={(e) => {
                      const emp = employees.find(emp => emp.id === e.target.value);
                      if (emp) {
                        setPositionChangeData(prev => ({
                          ...prev,
                          employeeId: emp.employeeId,
                          employeeName: emp.fullName,
                          oldPosition: emp.designation || '',
                        }));
                      }
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">Choose an employee...</option>
                    {employees
                      .filter(emp =>
                        emp.fullName.toLowerCase().includes(employeeSearchTerm.toLowerCase()) ||
                        emp.employeeId.toLowerCase().includes(employeeSearchTerm.toLowerCase())
                      )
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.fullName} - {emp.employeeId} - {emp.designation}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Old Position */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Current Position *
                </label>
                <input
                  type="text"
                  required
                  value={positionChangeData.oldPosition}
                  onChange={(e) => setPositionChangeData(prev => ({ ...prev, oldPosition: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="e.g., HR Executive"
                />
              </div>

              {/* New Position */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  New Position *
                </label>
                <input
                  type="text"
                  required
                  value={positionChangeData.newPosition}
                  onChange={(e) => setPositionChangeData(prev => ({ ...prev, newPosition: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="e.g., HR Assistant"
                />
              </div>

              {/* Effective Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Effective Date *
                </label>
                <input
                  type="date"
                  required
                  value={positionChangeData.effectiveDate}
                  onChange={(e) => setPositionChangeData(prev => ({ ...prev, effectiveDate: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              {/* Reason */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason for Change *
                </label>
                <textarea
                  required
                  value={positionChangeData.reason}
                  onChange={(e) => setPositionChangeData(prev => ({ ...prev, reason: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  rows={4}
                  placeholder="Explain the reason for the position change..."
                />
              </div>

              {/* Prepared By */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Prepared By *
                  </label>
                  <input
                    type="text"
                    required
                    value={positionChangeData.preparedBy}
                    onChange={(e) => setPositionChangeData(prev => ({ ...prev, preparedBy: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="Name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Prepared By Position *
                  </label>
                  <input
                    type="text"
                    required
                    value={positionChangeData.preparedByPosition}
                    onChange={(e) => setPositionChangeData(prev => ({ ...prev, preparedByPosition: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="e.g., HR Manager"
                  />
                </div>
              </div>

              {/* Approved By */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Approved By *
                  </label>
                  <input
                    type="text"
                    required
                    value={positionChangeData.approvedBy}
                    onChange={(e) => setPositionChangeData(prev => ({ ...prev, approvedBy: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="Name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Approved By Position *
                  </label>
                  <input
                    type="text"
                    required
                    value={positionChangeData.approvedByPosition}
                    onChange={(e) => setPositionChangeData(prev => ({ ...prev, approvedByPosition: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="e.g., General Manager"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <Button
                  onClick={async () => {
                    if (editingPositionChangeLetter) {
                      await updatePositionChangeLetter(editingPositionChangeLetter.id!, positionChangeData);
                      await logActivity(
                        'updated',
                        'position_change_letter',
                        positionChangeData.employeeId,
                        `Updated position change letter for ${positionChangeData.employeeName}`
                      );
                    } else {
                      await createPositionChangeLetter(positionChangeData);
                      await logActivity(
                        'created',
                        'position_change_letter',
                        positionChangeData.employeeId,
                        `Position change letter for ${positionChangeData.employeeName}`
                      );
                    }
                    await loadPositionChangeLetters();
                    setShowPositionChangeForm(false);
                    setEditingPositionChangeLetter(null);
                    setPositionChangeData({
                      employeeId: '',
                      employeeName: '',
                      oldPosition: '',
                      newPosition: '',
                      effectiveDate: new Date().toISOString().split('T')[0],
                      reason: '',
                      preparedBy: '',
                      preparedByPosition: '',
                      approvedBy: '',
                      approvedByPosition: '',
                    });
                  }}
                  className="flex-1"
                >
                  <Printer className="w-4 h-4 mr-2" />
                  {editingPositionChangeLetter ? 'Update Letter' : 'Save Letter'}
                </Button>
                <Button
                  onClick={() => {
                    setShowPositionChangeForm(false);
                    setEditingPositionChangeLetter(null);
                    setPositionChangeData({
                      employeeId: '',
                      employeeName: '',
                      oldPosition: '',
                      newPosition: '',
                      effectiveDate: new Date().toISOString().split('T')[0],
                      reason: '',
                      preparedBy: '',
                      preparedByPosition: '',
                      approvedBy: '',
                      approvedByPosition: '',
                    });
                  }}
                  variant="secondary"
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Position Change Letters List */}
      <Card className="mt-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-secondary-900">Position Change Letters</h2>
            <div className="flex gap-2">
              {!positionChangeUnlocked && (
                <Button onClick={() => setShowPasswordModal('position')} variant="secondary" size="sm">
                  <FileText className="w-4 h-4 mr-2" />
                  Unlock
                </Button>
              )}
              <Button onClick={loadPositionChangeLetters} variant="secondary" size="sm">
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!positionChangeUnlocked ? (
            <div className="text-center py-8 bg-gray-50 rounded-lg">
              <FileText className="w-16 h-16 mx-auto text-gray-300 mb-4" />
              <p className="text-sm text-gray-600">This section is password protected</p>
              <p className="text-xs text-gray-400 mt-1">Click Unlock to view letters</p>
            </div>
          ) : loadingPositionChangeLetters ? (
            <p className="text-sm text-secondary-600">Loading...</p>
          ) : positionChangeLetters.length === 0 ? (
            <p className="text-sm text-secondary-600">No position change letters found.</p>
          ) : (
            <div className="space-y-3">
              {positionChangeLetters.map((letter) => (
                <div key={letter.id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-gray-900">{letter.employeeName}</h3>
                        <span className="text-sm text-gray-500">({letter.employeeId})</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-gray-600">From:</span>
                          <span className="ml-2 font-medium">{letter.oldPosition}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">To:</span>
                          <span className="ml-2 font-medium text-primary-600">{letter.newPosition}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Effective:</span>
                          <span className="ml-2">{formatDate(new Date(letter.effectiveDate))}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Created:</span>
                          <span className="ml-2">{letter.createdAt ? formatDate(new Date(letter.createdAt.seconds * 1000)) : 'N/A'}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => printPositionChangeLetter({ ...letter, currentDate: new Date().toISOString() })}
                        variant="secondary"
                        size="sm"
                      >
                        <Printer className="w-4 h-4 mr-2" />
                        Print
                      </Button>
                      <Button
                        onClick={() => {
                          setEditingPositionChangeLetter(letter);
                          // Find the employee to get the correct staff ID
                          const emp = employees.find(e => e.fullName === letter.employeeName);
                          setPositionChangeData({
                            ...letter,
                            employeeId: emp ? emp.employeeId : letter.employeeId,
                          });
                          setShowPositionChangeForm(true);
                        }}
                        variant="secondary"
                        size="sm"
                      >
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                      <Button
                        onClick={async () => {
                          if (confirm('Are you sure you want to delete this letter?')) {
                            await deletePositionChangeLetter(letter.id!);
                            await logActivity(
                              'deleted',
                              'position_change_letter',
                              letter.employeeId,
                              `Deleted position change letter for ${letter.employeeName}`
                            );
                            await loadPositionChangeLetters();
                          }
                        }}
                        variant="secondary"
                        size="sm"
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Promotion Letter Modal */}
      {showPromotionForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl shadow-xl w-full max-w-2xl my-8"
          >
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">
                {editingPromotionLetter ? 'Edit Promotion Letter' : 'Promotion Letter'}
              </h2>
              <button
                onClick={() => {
                  setShowPromotionForm(false);
                  setEditingPromotionLetter(null);
                  setPromotionData({
                    employeeId: '',
                    employeeName: '',
                    currentPosition: '',
                    newPosition: '',
                    effectiveDate: new Date().toISOString().split('T')[0],
                    reason: '',
                    hasSalaryChange: false,
                    currentSalary: '',
                    newSalary: '',
                    preparedBy: '',
                    preparedByPosition: '',
                    approvedBy: '',
                    approvedByPosition: '',
                  });
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Employee Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Employee *
                </label>
                <div className="space-y-2">
                  <Input
                    placeholder="Search employee by name or ID..."
                    value={employeeSearchTerm}
                    onChange={(e) => setEmployeeSearchTerm(e.target.value)}
                    icon={<Search className="w-5 h-5 text-secondary-400" />}
                  />
                  <select
                    required
                    value={promotionData.employeeId}
                    onChange={(e) => {
                      const emp = employees.find(emp => emp.id === e.target.value);
                      if (emp) {
                        setPromotionData(prev => ({
                          ...prev,
                          employeeId: emp.employeeId,
                          employeeName: emp.fullName,
                          currentPosition: emp.designation || '',
                        }));
                      }
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">Choose an employee...</option>
                    {employees
                      .filter(emp =>
                        emp.fullName.toLowerCase().includes(employeeSearchTerm.toLowerCase()) ||
                        emp.employeeId.toLowerCase().includes(employeeSearchTerm.toLowerCase())
                      )
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.fullName} - {emp.employeeId} - {emp.designation}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Current Position */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Current Position *
                </label>
                <input
                  type="text"
                  required
                  value={promotionData.currentPosition}
                  onChange={(e) => setPromotionData(prev => ({ ...prev, currentPosition: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="e.g., HR Executive"
                />
              </div>

              {/* New Position */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  New Position *
                </label>
                <input
                  type="text"
                  required
                  value={promotionData.newPosition}
                  onChange={(e) => setPromotionData(prev => ({ ...prev, newPosition: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="e.g., HR Manager"
                />
              </div>

              {/* Effective Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Effective Date *
                </label>
                <input
                  type="date"
                  required
                  value={promotionData.effectiveDate}
                  onChange={(e) => setPromotionData(prev => ({ ...prev, effectiveDate: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              {/* Reason */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason for Promotion *
                </label>
                <textarea
                  required
                  value={promotionData.reason}
                  onChange={(e) => setPromotionData(prev => ({ ...prev, reason: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  rows={4}
                  placeholder="Explain the reason for the promotion..."
                />
              </div>

              {/* Salary Change Toggle */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="hasSalaryChange"
                  checked={promotionData.hasSalaryChange}
                  onChange={(e) => setPromotionData(prev => ({ ...prev, hasSalaryChange: e.target.checked }))}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <label htmlFor="hasSalaryChange" className="text-sm font-medium text-gray-700">
                  Include Salary Change
                </label>
              </div>

              {/* Salary Fields */}
              {promotionData.hasSalaryChange && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Current Salary & Other Allowance *
                    </label>
                    <input
                      type="text"
                      required={promotionData.hasSalaryChange}
                      value={promotionData.currentSalary}
                      onChange={(e) => setPromotionData(prev => ({ ...prev, currentSalary: e.target.value }))}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="e.g., MVR 15,000"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      New Salary & Other Allowance *
                    </label>
                    <input
                      type="text"
                      required={promotionData.hasSalaryChange}
                      value={promotionData.newSalary}
                      onChange={(e) => setPromotionData(prev => ({ ...prev, newSalary: e.target.value }))}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="e.g., MVR 18,000"
                    />
                  </div>
                </div>
              )}

              {/* Prepared By */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Prepared By *
                  </label>
                  <input
                    type="text"
                    required
                    value={promotionData.preparedBy}
                    onChange={(e) => setPromotionData(prev => ({ ...prev, preparedBy: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="Name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Prepared By Position *
                  </label>
                  <input
                    type="text"
                    required
                    value={promotionData.preparedByPosition}
                    onChange={(e) => setPromotionData(prev => ({ ...prev, preparedByPosition: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="e.g., HR Manager"
                  />
                </div>
              </div>

              {/* Approved By */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Approved By *
                  </label>
                  <input
                    type="text"
                    required
                    value={promotionData.approvedBy}
                    onChange={(e) => setPromotionData(prev => ({ ...prev, approvedBy: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="Name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Approved By Position *
                  </label>
                  <input
                    type="text"
                    required
                    value={promotionData.approvedByPosition}
                    onChange={(e) => setPromotionData(prev => ({ ...prev, approvedByPosition: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="e.g., General Manager"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <Button
                  onClick={async () => {
                    if (editingPromotionLetter) {
                      await updatePromotionLetter(editingPromotionLetter.id!, promotionData);
                      await logActivity(
                        'updated',
                        'promotion_letter',
                        promotionData.employeeId,
                        `Updated promotion letter for ${promotionData.employeeName}`
                      );
                    } else {
                      await createPromotionLetter(promotionData);
                      await logActivity(
                        'created',
                        'promotion_letter',
                        promotionData.employeeId,
                        `Promotion letter for ${promotionData.employeeName}`
                      );
                    }
                    await loadPromotionLetters();
                    setShowPromotionForm(false);
                    setEditingPromotionLetter(null);
                    setPromotionData({
                      employeeId: '',
                      employeeName: '',
                      currentPosition: '',
                      newPosition: '',
                      effectiveDate: new Date().toISOString().split('T')[0],
                      reason: '',
                      hasSalaryChange: false,
                      currentSalary: '',
                      newSalary: '',
                      preparedBy: '',
                      preparedByPosition: '',
                      approvedBy: '',
                      approvedByPosition: '',
                    });
                  }}
                  className="flex-1"
                >
                  <Printer className="w-4 h-4 mr-2" />
                  {editingPromotionLetter ? 'Update Letter' : 'Save Letter'}
                </Button>
                <Button
                  onClick={() => {
                    setShowPromotionForm(false);
                    setEditingPromotionLetter(null);
                    setPromotionData({
                      employeeId: '',
                      employeeName: '',
                      currentPosition: '',
                      newPosition: '',
                      effectiveDate: new Date().toISOString().split('T')[0],
                      reason: '',
                      hasSalaryChange: false,
                      currentSalary: '',
                      newSalary: '',
                      preparedBy: '',
                      preparedByPosition: '',
                      approvedBy: '',
                      approvedByPosition: '',
                    });
                  }}
                  variant="secondary"
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Probation Extension Letters List */}
      <Card className="mt-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-secondary-900">Probation Extension Letters</h2>
            <div className="flex gap-2">
              {!probationExtensionUnlocked && (
                <Button onClick={() => setShowPasswordModal('probation')} variant="secondary" size="sm">
                  <FileText className="w-4 h-4 mr-2" />
                  Unlock
                </Button>
              )}
              <Button onClick={loadProbationExtensions} variant="secondary" size="sm">
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!probationExtensionUnlocked ? (
            <div className="text-center py-8 bg-gray-50 rounded-lg">
              <FileText className="w-16 h-16 mx-auto text-gray-300 mb-4" />
              <p className="text-sm text-gray-600">This section is password protected</p>
              <p className="text-xs text-gray-400 mt-1">Click Unlock to view letters</p>
            </div>
          ) : loadingProbationExtensions ? (
            <p className="text-sm text-secondary-600">Loading...</p>
          ) : probationExtensions.length === 0 ? (
            <p className="text-sm text-secondary-600">No probation extension letters found.</p>
          ) : (
            <div className="space-y-3">
              {probationExtensions.map((ext) => (
                <div key={ext.id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-gray-900">{ext.employeeName}</h3>
                        <span className="text-sm text-gray-500">({ext.employeeId})</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-gray-600">Join Date:</span>
                          <span className="ml-2">{ext.joinDate ? formatDate(new Date(ext.joinDate.seconds ? ext.joinDate.seconds * 1000 : ext.joinDate)) : 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Probation End:</span>
                          <span className="ml-2">{ext.probationEndDate ? formatDate(new Date(ext.probationEndDate.seconds ? ext.probationEndDate.seconds * 1000 : ext.probationEndDate)) : 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Extension End:</span>
                          <span className="ml-2 font-medium text-primary-600">{ext.extensionEndDate ? formatDate(new Date(ext.extensionEndDate.seconds ? ext.extensionEndDate.seconds * 1000 : ext.extensionEndDate)) : 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Created:</span>
                          <span className="ml-2">{ext.createdAt ? formatDate(new Date(ext.createdAt.seconds ? ext.createdAt.seconds * 1000 : ext.createdAt)) : 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Sick Leaves:</span>
                          <span className="ml-2">{ext.sickLeavesCount || 0} days</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Absences:</span>
                          <span className="ml-2">{ext.absencesCount || 0} days</span>
                        </div>
                      </div>
                      <div className="mt-2 text-sm">
                        <span className="text-gray-600">Signatory:</span>
                        <span className="ml-2">{ext.signatoryName} - {ext.signatoryTitle}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setViewingProbationExtension(ext);
                        }}
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        View
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          window.location.href = '/forms-letters';
                        }}
                      >
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                      <Button
                        onClick={async () => {
                          if (confirm('Are you sure you want to delete this probation extension letter?')) {
                            await deleteDoc(doc(db, 'probation_extensions', ext.id));
                            await logActivity(
                              'deleted',
                              'probation_extension',
                              ext.employeeId,
                              `Deleted probation extension letter for ${ext.employeeName}`
                            );
                            await loadProbationExtensions();
                          }
                        }}
                        variant="secondary"
                        size="sm"
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Probation Extension Letter Modal */}
      {viewingProbationExtension && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl shadow-xl w-full max-w-6xl my-8 max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6 border-b border-gray-200 flex justify-between items-center no-print">
              <h2 className="text-xl font-bold">Probation Extension Letter - {viewingProbationExtension.employeeName}</h2>
              <Button variant="ghost" onClick={() => setViewingProbationExtension(null)}>✕</Button>
            </div>
            <div className="p-6">
              <div className="bg-gray-50 p-4 rounded-lg mb-4 no-print">
                <h3 className="font-semibold text-gray-900 mb-2">Letter Details</h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><span className="text-gray-600">Employee:</span> {viewingProbationExtension.employeeName} ({viewingProbationExtension.employeeId})</div>
                  <div><span className="text-gray-600">Extension End Date:</span> {viewingProbationExtension.extensionEndDate ? formatDate(new Date(viewingProbationExtension.extensionEndDate.seconds ? viewingProbationExtension.extensionEndDate.seconds * 1000 : viewingProbationExtension.extensionEndDate)) : 'N/A'}</div>
                  <div><span className="text-gray-600">Sick Leaves:</span> {viewingProbationExtension.sickLeavesCount || 0} days</div>
                  <div><span className="text-gray-600">Absences:</span> {viewingProbationExtension.absencesCount || 0} days</div>
                </div>
              </div>
              <ProbationExtensionLetter readOnlyData={viewingProbationExtension} />
            </div>
          </motion.div>
        </div>
      )}

      {/* Promotion Letters List */}
      <Card className="mt-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-secondary-900">Promotion Letters</h2>
            <div className="flex gap-2">
              {!promotionUnlocked && (
                <Button onClick={() => setShowPasswordModal('promotion')} variant="secondary" size="sm">
                  <FileText className="w-4 h-4 mr-2" />
                  Unlock
                </Button>
              )}
              <Button onClick={loadPromotionLetters} variant="secondary" size="sm">
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!promotionUnlocked ? (
            <div className="text-center py-8 bg-gray-50 rounded-lg">
              <FileText className="w-16 h-16 mx-auto text-gray-300 mb-4" />
              <p className="text-sm text-gray-600">This section is password protected</p>
              <p className="text-xs text-gray-400 mt-1">Click Unlock to view letters</p>
            </div>
          ) : loadingPromotionLetters ? (
            <p className="text-sm text-secondary-600">Loading...</p>
          ) : promotionLetters.length === 0 ? (
            <p className="text-sm text-secondary-600">No promotion letters found.</p>
          ) : (
            <div className="space-y-3">
              {promotionLetters.map((letter) => (
                <div key={letter.id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-gray-900">{letter.employeeName}</h3>
                        <span className="text-sm text-gray-500">({letter.employeeId})</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-gray-600">From:</span>
                          <span className="ml-2 font-medium">{letter.currentPosition}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">To:</span>
                          <span className="ml-2 font-medium text-primary-600">{letter.newPosition}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Effective:</span>
                          <span className="ml-2">{formatDate(new Date(letter.effectiveDate))}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Created:</span>
                          <span className="ml-2">{letter.createdAt ? formatDate(new Date(letter.createdAt.seconds * 1000)) : 'N/A'}</span>
                        </div>
                        {letter.hasSalaryChange && (
                          <div className="col-span-2">
                            <span className="text-gray-600">Salary Change:</span>
                            <span className="ml-2 font-medium">{letter.currentSalary} → {letter.newSalary}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => printPromotionLetter({ ...letter, currentDate: new Date().toISOString() })}
                        variant="secondary"
                        size="sm"
                      >
                        <Printer className="w-4 h-4 mr-2" />
                        Print
                      </Button>
                      <Button
                        onClick={() => {
                          const emp = employees.find(e => e.fullName === letter.employeeName);
                          setEditingPromotionLetter(letter);
                          setPromotionData({
                            ...letter,
                            employeeId: emp ? emp.employeeId : letter.employeeId,
                            currentSalary: letter.currentSalary || '',
                            newSalary: letter.newSalary || '',
                          });
                          setShowPromotionForm(true);
                        }}
                        variant="secondary"
                        size="sm"
                      >
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                      <Button
                        onClick={async () => {
                          if (confirm('Are you sure you want to delete this letter?')) {
                            await deletePromotionLetter(letter.id!);
                            await logActivity(
                              'deleted',
                              'promotion_letter',
                              letter.employeeId,
                              `Deleted promotion letter for ${letter.employeeName}`
                            );
                            await loadPromotionLetters();
                          }
                        }}
                        variant="secondary"
                        size="sm"
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl shadow-xl w-full max-w-md"
          >
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Enter Password</h2>
            </div>
            <form onSubmit={handlePasswordSubmit} className="p-6">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Password
                </label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Enter password"
                  autoFocus
                />
              </div>
              <div className="flex gap-3">
                <Button
                  type="button"
                  onClick={() => {
                    setShowPasswordModal(null);
                    setPasswordInput('');
                  }}
                  variant="secondary"
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                >
                  Unlock
                </Button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Search and Filter */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search by employee name, ID, or department..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                icon={<Search className="w-5 h-5 text-secondary-400" />}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Disciplinary Actions List */}
      <div className="space-y-4">
        {!disciplinaryActionsUnlocked ? (
          <Card>
            <CardContent className="p-12 text-center bg-gray-50">
              <AlertTriangle className="w-12 h-12 mx-auto text-secondary-400 mb-4" />
              <p className="text-secondary-600 mb-4">This section is password protected</p>
              <Button onClick={() => setShowPasswordModal('disciplinary')} variant="secondary">
                <FileText className="w-4 h-4 mr-2" />
                Unlock
              </Button>
            </CardContent>
          </Card>
        ) : filteredActions.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <AlertTriangle className="w-12 h-12 mx-auto text-secondary-400 mb-4" />
              <p className="text-secondary-600">No disciplinary actions found</p>
            </CardContent>
          </Card>
        ) : (
          filteredActions.map((action, index) => (
            <motion.div
              key={action.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card>
                <CardContent className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    {/* Employee Info */}
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                          <User className="w-5 h-5 text-primary-600" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-secondary-900">{action.employeeName}</h3>
                          <p className="text-sm text-secondary-600">{action.employeeId}</p>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-secondary-600">Department:</span>
                          <span className="ml-2 font-medium">{action.employeeDepartment}</span>
                        </div>
                        <div>
                          <span className="text-secondary-600">Designation:</span>
                          <span className="ml-2 font-medium">{action.employeeDesignation}</span>
                        </div>
                        <div>
                          <span className="text-secondary-600">Type:</span>
                          <span className="ml-2 font-medium">
                            {action.type === 'verbal_warning' ? 'Verbal Warning' :
                             action.type === 'written_warning_1' ? 'Written Warning 1' :
                             action.type === 'written_warning_2' ? 'Written Warning 2' :
                             action.type === 'written_warning_3' ? 'Written Warning 3' :
                             action.type === 'final_warning' ? 'Final Warning' :
                             action.type === 'termination' ? 'Termination' : action.type}
                          </span>
                        </div>
                        <div>
                          <span className="text-secondary-600">Incident Date:</span>
                          <span className="ml-2 font-medium">
                            {action.incidentDate instanceof Date ? formatDate(action.incidentDate) : 'N/A'}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3">
                        <p className="text-sm text-secondary-600">Description:</p>
                        <p className="text-sm text-secondary-900 mt-1 line-clamp-2">{action.description}</p>
                      </div>
                    </div>

                    {/* Badges and Actions */}
                    <div className="flex flex-col items-end gap-3">
                      <div className="flex flex-wrap gap-2">
                        <span className={`px-3 py-1 text-xs font-medium rounded-full ${severityColors[action.severity]}`}>
                          {action.severity.toUpperCase()}
                        </span>
                        <span className={`px-3 py-1 text-xs font-medium rounded-full ${statusColors[action.status]}`}>
                          {action.status.toUpperCase()}
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handlePrint(action)}
                          className="p-2 text-secondary-600 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                          title="Print"
                        >
                          <Printer className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleEdit(action)}
                          className="p-2 text-secondary-600 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDelete(action.id)}
                          className="p-2 text-red-600 hover:text-red-900 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};
