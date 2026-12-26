import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  writeBatch
} from 'firebase/firestore';
import { db } from './firebase';
import type { Payroll } from '../types';

const PAYROLL_COLLECTION = 'payroll';

// Payroll functions
export const getPayroll = async (month?: number, year?: number, employeeId?: string) => {
  try {
    let q = query(collection(db, PAYROLL_COLLECTION), orderBy('year', 'desc'), orderBy('month', 'desc'));
    
    if (month !== undefined && year !== undefined) {
      q = query(q, where('month', '==', month), where('year', '==', year));
    }
    
    if (employeeId) {
      q = query(q, where('employeeId', '==', employeeId));
    }
    
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      processedDate: doc.data().processedDate?.toDate(),
    })) as Payroll[];
  } catch (error) {
    console.error('Error fetching payroll:', error);
    throw error;
  }
};

export const getPayrollById = async (id: string) => {
  try {
    const docRef = doc(db, PAYROLL_COLLECTION, id);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        ...data,
        processedDate: data.processedDate?.toDate(),
      } as Payroll;
    }
    return null;
  } catch (error) {
    console.error('Error fetching payroll:', error);
    throw error;
  }
};

export const createPayroll = async (payroll: Partial<Payroll>) => {
  try {
    const newPayroll = {
      ...payroll,
      status: 'draft',
      createdAt: new Date(),
    };
    
    const docRef = await addDoc(collection(db, PAYROLL_COLLECTION), newPayroll);
    return docRef.id;
  } catch (error) {
    console.error('Error creating payroll:', error);
    throw error;
  }
};

export const updatePayroll = async (id: string, data: Partial<Payroll>) => {
  try {
    const updateData: any = { ...data };
    
    if (updateData.processedDate && updateData.processedDate instanceof Date) {
      updateData.processedDate = Timestamp.fromDate(updateData.processedDate);
    }
    
    await updateDoc(doc(db, PAYROLL_COLLECTION, id), updateData);
  } catch (error) {
    console.error('Error updating payroll:', error);
    throw error;
  }
};

export const processPayroll = async (id: string, approvedBy: string) => {
  try {
    await updatePayroll(id, {
      status: 'processed',
      processedDate: new Date(),
      approvedBy,
    });
  } catch (error) {
    console.error('Error processing payroll:', error);
    throw error;
  }
};

export const approvePayroll = async (id: string, approvedBy: string) => {
  try {
    await updatePayroll(id, {
      status: 'approved',
      approvedBy,
    });
  } catch (error) {
    console.error('Error approving payroll:', error);
    throw error;
  }
};

export const markPayrollAsPaid = async (id: string) => {
  try {
    await updatePayroll(id, { status: 'paid' });
  } catch (error) {
    console.error('Error marking payroll as paid:', error);
    throw error;
  }
};

// Get payroll summary for a month
export const getPayrollSummary = async (month: number, year: number) => {
  try {
    const payrollData = await getPayroll(month, year);
    
    const summary = {
      totalEmployees: payrollData.length,
      totalGrossSalary: payrollData.reduce((sum, p) => sum + p.grossSalary, 0),
      totalNetSalary: payrollData.reduce((sum, p) => sum + p.netSalary, 0),
      totalAllowances: payrollData.reduce((sum, p) => 
        sum + p.allowances.reduce((aSum, a) => aSum + a.amount, 0), 0),
      totalDeductions: payrollData.reduce((sum, p) => 
        sum + p.deductions.reduce((dSum, d) => dSum + d.amount, 0), 0),
      totalBonuses: payrollData.reduce((sum, p) => 
        sum + p.bonuses.reduce((bSum, b) => bSum + b.amount, 0), 0),
      status: {
        draft: payrollData.filter(p => p.status === 'draft').length,
        processed: payrollData.filter(p => p.status === 'processed').length,
        approved: payrollData.filter(p => p.status === 'approved').length,
        paid: payrollData.filter(p => p.status === 'paid').length,
      },
    };
    
    return summary;
  } catch (error) {
    console.error('Error fetching payroll summary:', error);
    throw error;
  }
};

export const getPayrollPeriod = (referenceDate: Date = new Date()) => {
  const cycleStartDay = 15;
  const cycleEndDay = 14;
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();

  let startDate: Date;
  let endDate: Date;

  if (referenceDate.getDate() >= cycleStartDay) {
    startDate = new Date(year, month, cycleStartDay);
    endDate = new Date(year, month + 1, cycleEndDay);
  } else {
    startDate = new Date(year, month - 1, cycleStartDay);
    endDate = new Date(year, month, cycleEndDay);
  }

  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  return { startDate, endDate };
};

export const calculateProratedSalary = (
  monthlySalary: number,
  periodStart: Date,
  periodEnd: Date,
  workedStart: Date,
  workedEnd: Date
) => {
  const periodDays = Math.ceil((periodEnd.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const workedDays = Math.ceil((workedEnd.getTime() - workedStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const dailyRate = monthlySalary / periodDays;
  return Number((dailyRate * workedDays).toFixed(2));
};

export const calculateProratedSalaryForMidPeriod = (
  monthlySalary: number,
  employmentStart: Date,
  employmentEnd: Date | null,
  cycleStart: Date,
  cycleEnd: Date
) => {
  const start = employmentStart > cycleStart ? employmentStart : cycleStart;
  const end = employmentEnd && employmentEnd < cycleEnd ? employmentEnd : cycleEnd;
  if (end < start) return 0;
  return calculateProratedSalary(monthlySalary, cycleStart, cycleEnd, start, end);
};

export const calculateLoanEligibility = (
  basicSalary: number,
  incrementAllowance: number,
  months = 48
) => {
  return 0.4 * (basicSalary + incrementAllowance) * months;
};

export const calculateLoanServiceCharge = (loanAmount: number) => {
  return Number((loanAmount * 0.05).toFixed(2));
};

export const generateLoanAmortizationSchedule = (
  principal: number,
  months = 48,
  annualInterestRate = 0.05
) => {
  const monthlyInterestRate = annualInterestRate / 12;
  const payment = principal * (monthlyInterestRate / (1 - Math.pow(1 + monthlyInterestRate, -months)));
  let balance = principal;
  const schedule: any[] = [];

  for (let monthIndex = 1; monthIndex <= months; monthIndex += 1) {
    const interest = Number((balance * monthlyInterestRate).toFixed(2));
    const principalPaid = Number((payment - interest).toFixed(2));
    balance = Number((balance - principalPaid).toFixed(2));
    schedule.push({
      month: `Month ${monthIndex}`,
      paymentAmount: Number(payment.toFixed(2)),
      principalAmount: principalPaid,
      interestAmount: interest,
      balanceRemaining: balance > 0 ? balance : 0,
    });
  }

  return schedule;
};

export const calculateMonthlyLoanInstallment = (
  principal: number,
  months = 48,
  annualServiceChargeRate = 0.05
) => {
  const serviceCharge = principal * annualServiceChargeRate;
  const totalPayable = principal + serviceCharge;
  return Number((totalPayable / months).toFixed(2));
};

export const deductLoanInstallmentFromPayroll = (netSalary: number, installment: number) => {
  return Math.max(0, Number((netSalary - installment).toFixed(2)));
};

export const triggerLoanRecall = async (loanId: string, userId: string) => {
  try {
    await updateDoc(doc(db, 'loans', loanId), { status: 'recalled', recalledAt: Timestamp.now(), recalledBy: userId });
  } catch (error) {
    console.error('Error recalling loan:', error);
    throw error;
  }
};

export const triggerLoanBalanceSettlement = async (loanId: string, userId: string) => {
  try {
    const loanRef = doc(db, 'loans', loanId);
    const loanSnap = await getDoc(loanRef);
    if (!loanSnap.exists()) throw new Error('Loan not found');
    const loanData: any = loanSnap.data();
    await updateDoc(loanRef, {
      remainingAmount: 0,
      paidAmount: loanData.totalAmount,
      status: 'closed',
      settledAt: Timestamp.now(),
      settlementProcessedBy: userId,
    });
  } catch (error) {
    console.error('Error settling loan balance:', error);
    throw error;
  }
};

export const settleLoanOnTermination = async (loanId: string, userId: string, reason: string) => {
  try {
    await triggerLoanRecall(loanId, userId);
    await triggerLoanBalanceSettlement(loanId, userId);
    await addAuditLog(loanId, 'LOAN_SETTLEMENT_ON_TERMINATION', userId, { reason });
  } catch (error) {
    console.error('Error settling loan on termination:', error);
    throw error;
  }
};

// Generate payslip data
export const generatePayslipData = async (payrollId: string) => {
  try {
    const payroll = await getPayrollById(payrollId);
    if (!payroll) throw new Error('Payroll not found');
    
    return {
      employeeId: payroll.employeeId,
      month: payroll.month,
      year: payroll.year,
      basicSalary: payroll.basicSalary,
      allowances: payroll.allowances,
      deductions: payroll.deductions,
      bonuses: payroll.bonuses,
      loans: payroll.loans,
      grossSalary: payroll.grossSalary,
      netSalary: payroll.netSalary,
      processedDate: payroll.processedDate,
    };
  } catch (error) {
    console.error('Error generating payslip data:', error);
    throw error;
  }
};

// Generate payroll from employee salary data
export const generatePayrollFromEmployees = async (month: number, year: number, areaFilter?: string) => {
  try {
    const { getEmployees } = await import('./employees');
    const { getOvertimeRequests, calculateOvertimeRate } = await import('./overtime');
    const { getAttendanceStatsForPayroll } = await import('./attendance');
    const employees = await getEmployees();

    // Load salary records - get the most recent record for each employee
    const salaryRecordsQuery = query(collection(db, 'salary_records'), orderBy('createdAt', 'desc'));
    const salaryRecordsSnapshot = await getDocs(salaryRecordsQuery);
    const allSalaryRecords = salaryRecordsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as any[];

    // Group by employee Firestore ID (document ID) and take the most recent record for each
    const salaryRecordMap = new Map();
    const seenEmployeeIds = new Set();
    for (const sr of allSalaryRecords) {
      // Salary records are linked to employees by the employee's Firestore document ID
      if (sr.employeeId && !seenEmployeeIds.has(sr.employeeId)) {
        salaryRecordMap.set(sr.employeeId, sr);
        seenEmployeeIds.add(sr.employeeId);
      }
    }

    // Filter employees by area if specified
    let activeEmployees = employees.filter(emp => emp.status === 'active');

    if (areaFilter && areaFilter !== 'all') {
      activeEmployees = activeEmployees.filter(employee => {
        const isActive = (employee.status || 'active').toLowerCase() === 'active';
        const jobLevel = employee.jobLevel?.toLowerCase() || '';
        const workSite = employee.workSite?.toLowerCase() || '';
        const country = employee.country?.toLowerCase() || '';
        const isMaldivian = country.includes('maldives') || country.includes('mv');

        switch (areaFilter) {
          case 'male-junior':
            return isActive && !isMaldivian && workSite.includes('male') && jobLevel.includes('junior');
          case 'hulhumale-junior':
            return isActive && !isMaldivian && workSite.includes('hulhumale') && jobLevel.includes('junior');
          case 'male-senior':
            return isActive && !isMaldivian && workSite.includes('male') && jobLevel.includes('senior');
          case 'hulhumale-senior':
            return isActive && !isMaldivian && workSite.includes('hulhumale') && jobLevel.includes('senior');
          case 'batuta-maldives':
            return isActive && workSite.includes('batuta');
          case 'madi-grand':
            return isActive && workSite.includes('madi grand');
          case 'bokaifushi':
            return isActive && !isMaldivian && workSite.includes('bokaifushi');
          case 'local':
            return isActive && isMaldivian;
          default:
            return isActive;
        }
      });
    }

    const payrollRecords = await Promise.all(activeEmployees.map(async (employee) => {
      // Get salary from salary_records collection
      // Salary records use employeeId field which stores the employee's Firestore document ID
      // So we use employee.id (Firestore document ID) to match
      const salaryRecord = salaryRecordMap.get(employee.id);
      const salary = salaryRecord || employee.salaryAllowances || {};

      const basicSalary = Number(salary.basicSalary || 0);
      const otAllowance = Number(salary.otAllowances || 0);
      const otherAllowance = Number(salary.otherAllowances || 0);
      const attendanceAllowance = Number(salary.attendanceAllowance || 0);
      const livingAllowance = Number(salary.livingAllowance || 0);
      const foodAllowance = Number(salary.foodAllowance || 0);

      // Debug logging for employees with 0 basic salary
      if (!salaryRecord && basicSalary === 0) {
        console.log(`No salary record found for ${employee.fullName} (${employee.employeeId || employee.id})`);
      }
      
      // Auto-calculate pension (7% of basic salary) for Maldivians under 65 years old
      // Use stored pension if available, otherwise auto-calculate
      const country = employee.country?.toLowerCase() || '';
      const isMaldivian = country.includes('maldives') || country.includes('mv');
      const age = employee.dob ? new Date().getFullYear() - new Date(employee.dob).getFullYear() : 0;
      const isUnder65 = age < 65;
      const storedPension = Number(salary.pension || 0);
      const pension = storedPension > 0 ? storedPension : (isMaldivian && isUnder65 ? Math.round(basicSalary * 0.07) : 0);

      // Get attendance statistics for the month
      const attendanceStats = await getAttendanceStatsForPayroll(employee.employeeId || employee.id, month, year);

      // Calculate daily salary rate for absent day deduction display
      const daysInMonth = attendanceStats.totalDaysInMonth;
      const dailyRate = basicSalary / daysInMonth;
      const absentDeduction = Math.round(attendanceStats.absentDays * dailyRate);

      // Calculate friday allowance based on fridays worked (1/60 of basic salary per friday)
      const calculatedFridayAllowance = Math.round(attendanceStats.fridaysWorked * (basicSalary / 60));

      // Get approved overtime for this employee
      const overtimeRequests = await getOvertimeRequests(employee.employeeId || employee.id);
      const approvedOvertime = overtimeRequests.filter(o =>
        o.status === 'approved' || o.status === 'completed'
      );

      // Calculate overtime pay
      const overtimePay = Math.round(approvedOvertime.reduce((sum, ot) => {
        return sum + calculateOvertimeRate(basicSalary, ot.hours, ot.requestType);
      }, 0));

      const overtimeHours = approvedOvertime.reduce((sum, ot) => sum + ot.hours, 0);

      // Build allowances array
      const allowances = [
        { id: 'ot', name: 'OT Allowance', amount: otAllowance, type: 'fixed' as const },
        { id: 'other', name: 'Other Allowance', amount: otherAllowance, type: 'fixed' as const },
        { id: 'attendance', name: 'Attendance Allowance', amount: attendanceAllowance, type: 'fixed' as const },
        { id: 'living', name: 'Living Allowance', amount: livingAllowance, type: 'fixed' as const },
        { id: 'food', name: 'Food Allowance', amount: foodAllowance, type: 'fixed' as const },
      ].filter(a => a.amount > 0);

      // Add friday allowance if there are fridays worked
      if (calculatedFridayAllowance > 0) {
        allowances.push({
          id: 'friday',
          name: `Friday Allowance (${attendanceStats.fridaysWorked} days)`,
          amount: calculatedFridayAllowance,
          type: 'fixed' as const
        });
      }

      // Add overtime pay as allowance if there is any
      if (overtimePay > 0) {
        allowances.push({
          id: 'overtime_pay',
          name: `Overtime Pay (${overtimeHours.toFixed(1)} hrs)`,
          amount: overtimePay,
          type: 'fixed' as const
        });
      }

      const totalAllowances = Math.round(allowances.reduce((sum, a) => sum + a.amount, 0));
      const grossSalary = Math.round(basicSalary + totalAllowances);

      // Calculate deductions - only custom deductions from deductions page
      const deductions: any[] = [];

      // Add absent deduction if applicable
      if (absentDeduction > 0) {
        deductions.push({
          id: 'absent_deduction',
          name: `Absent Days (${attendanceStats.absentDays} days)`,
          amount: absentDeduction,
          type: 'deduction' as const
        });
      }

      // Add pension if applicable
      if (pension > 0) {
        deductions.push({
          id: 'pension',
          name: 'Pension (7%)',
          amount: pension,
          type: 'deduction' as const
        });
      }

      // Add custom deductions for this employee
      const customDeductions = await getCustomDeductionsForPayroll(employee.employeeId || employee.id, month, year);
      for (const customDeduction of customDeductions) {
        let deductionAmount = customDeduction.amount;
        if (customDeduction.type === 'percentage') {
          deductionAmount = (basicSalary * customDeduction.amount) / 100;
        }
        deductionAmount = Math.round(deductionAmount);
        deductions.push({
          id: customDeduction.id,
          name: customDeduction.name,
          amount: deductionAmount,
          type: 'deduction' as const
        });
      }

      const totalDeductions = Math.round(deductions.reduce((sum, d) => sum + d.amount, 0));
      const netSalary = Math.round(grossSalary - totalDeductions);

      return {
        employeeId: employee.id,
        month,
        year,
        basicSalary,
        allowances,
        deductions,
        bonuses: [],
        loans: [],
        grossSalary,
        netSalary,
        status: 'draft' as const,
        createdAt: new Date(),
        // Attendance-related fields
        daysWorked: attendanceStats.daysWorked,
        absentDays: attendanceStats.absentDays,
        fridays: attendanceStats.fridaysWorked,
        halfDays: attendanceStats.halfDays,
        leaveDays: attendanceStats.leaveDays,
        // Pension for display (not auto-deducted)
        pension,
        // Individual allowance components for display
        otherAllowance,
        otAllowance,
        fridayAllowance: calculatedFridayAllowance,
        // Absent deduction for display (not auto-deducted)
        absentDeduction,
        // Remarks (empty for now, can be added later)
        remarks: '',
      };
    }));

    // Batch create payroll records - delete existing records first to avoid duplicates
    const batch = writeBatch(db);
    const payrollIds: string[] = [];

    // Get existing payroll records for this month/year
    const existingPayrollQuery = query(
      collection(db, PAYROLL_COLLECTION),
      where('month', '==', month),
      where('year', '==', year)
    );
    const existingPayrollSnapshot = await getDocs(existingPayrollQuery);

    // Delete all existing payroll records for this month/year
    existingPayrollSnapshot.docs.forEach(doc => {
      batch.delete(doc.ref);
    });

    // Create new payroll records
    payrollRecords.forEach(payroll => {
      const docRef = doc(collection(db, PAYROLL_COLLECTION));
      batch.set(docRef, {
        ...payroll,
        createdAt: Timestamp.now(),
      });
      payrollIds.push(docRef.id);
    });

    await batch.commit();

    return payrollIds;
  } catch (error) {
    console.error('Error generating payroll from employees:', error);
    throw error;
  }
};

// ADVANCED PAYROLL FEATURES

const PAYROLL_CONFIG_COLLECTION = 'payroll_config';
const AUDIT_LOG_COLLECTION = 'payroll_audit_logs';

// Payroll Configuration
export interface PayrollConfig {
  id: string;
  payrollCycleName: string;
  cycleStartDay: number;
  cycleEndDay: number;
  cutOffDate: number;
  approvalLevels: number;
  requiresApprovalAboveAmount?: number;
  createdAt: Date;
  updatedAt: Date;
}

// Payroll Approval
export interface PayrollApproval {
  level: number;
  approverId: string;
  approverName: string;
  status: 'pending' | 'approved' | 'rejected';
  comments?: string;
  actionDate?: Date;
}

// Get payroll configuration
export const getPayrollConfig = async () => {
  try {
    const q = query(collection(db, PAYROLL_CONFIG_COLLECTION));
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      return {
        id: 'default',
        payrollCycleName: 'Monthly',
        cycleStartDay: 15,
        cycleEndDay: 14,
        cutOffDate: 10,
        approvalLevels: 2
      };
    }
    
    return querySnapshot.docs[0].data();
  } catch (error) {
    console.error('Error fetching payroll config:', error);
    throw error;
  }
};

// Update payroll configuration
export const updatePayrollConfig = async (config: Partial<PayrollConfig>) => {
  try {
    const q = query(collection(db, PAYROLL_CONFIG_COLLECTION));
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      await addDoc(collection(db, PAYROLL_CONFIG_COLLECTION), {
        ...config,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      });
    } else {
      const docId = querySnapshot.docs[0].id;
      await updateDoc(doc(db, PAYROLL_CONFIG_COLLECTION, docId), {
        ...config,
        updatedAt: Timestamp.now()
      });
    }
  } catch (error) {
    console.error('Error updating payroll config:', error);
    throw error;
  }
};

// Lock payroll after approval
export const lockPayroll = async (payrollId: string, userId: string) => {
  try {
    await updatePayroll(payrollId, {
      status: 'locked',
      approvedBy: userId
    } as any);
    
    await addAuditLog(payrollId, 'PAYROLL_LOCKED', userId, { status: 'locked' });
  } catch (error) {
    console.error('Error locking payroll:', error);
    throw error;
  }
};

// Restrict modifications after approval
export const restrictPayrollModifications = async (payrollId: string) => {
  try {
    const payroll = await getPayrollById(payrollId);
    
    if (payroll && (payroll.status === 'approved' || payroll.status === 'paid')) {
      throw new Error('Cannot modify payroll that has been approved or paid');
    }
  } catch (error) {
    console.error('Error checking payroll restrictions:', error);
    throw error;
  }
};

// Process multiple payroll runs
export const processPayrollRun = async (payrollIds: string[], userId: string) => {
  try {
    const batch = writeBatch(db);
    
    payrollIds.forEach(payrollId => {
      const docRef = doc(db, PAYROLL_COLLECTION, payrollId);
      batch.update(docRef, {
        status: 'processed',
        processedDate: Timestamp.now(),
        approvedBy: userId
      });
    });
    
    await batch.commit();
    
    await addAuditLog('bulk', 'PAYROLL_RUN_PROCESSED', userId, {
      payrollCount: payrollIds.length
    });
  } catch (error) {
    console.error('Error processing payroll run:', error);
    throw error;
  }
};

// Re-open payroll for editing (with audit trail)
export const reopenPayroll = async (payrollId: string, userId: string, reason: string) => {
  try {
    await updatePayroll(payrollId, {
      status: 'draft'
    } as any);
    
    await addAuditLog(payrollId, 'PAYROLL_REOPENED', userId, { reason });
  } catch (error) {
    console.error('Error reopening payroll:', error);
    throw error;
  }
};

// Add audit log entry
export const addAuditLog = async (
  payrollId: string,
  action: string,
  userId: string,
  changes: Record<string, any>
) => {
  try {
    await addDoc(collection(db, AUDIT_LOG_COLLECTION), {
      payrollId,
      action,
      performedBy: userId,
      timestamp: Timestamp.now(),
      changes,
      notes: null
    });
  } catch (error) {
    console.error('Error adding audit log:', error);
    throw error;
  }
};

// Get audit logs for payroll
export const getPayrollAuditLogs = async (payrollId: string) => {
  try {
    const q = query(
      collection(db, AUDIT_LOG_COLLECTION),
      where('payrollId', '==', payrollId),
      orderBy('timestamp', 'desc')
    );
    
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      timestamp: doc.data().timestamp?.toDate()
    }));
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    throw error;
  }
};

// Add wage type
export const addWageType = async (
  name: string,
  type: 'salary' | 'allowance' | 'bonus' | 'deduction',
  isFixed: boolean,
  taxable: boolean = true
) => {
  try {
    const docRef = await addDoc(collection(db, 'wage_types'), {
      name,
      type,
      isFixed,
      taxable,
      createdAt: Timestamp.now()
    });
    return docRef.id;
  } catch (error) {
    console.error('Error adding wage type:', error);
    throw error;
  }
};

// Delete wage type
export const deleteWageType = async (id: string) => {
  try {
    await updateDoc(doc(db, 'wage_types', id), {
      archived: true,
      archivedAt: Timestamp.now()
    });
  } catch (error) {
    console.error('Error deleting wage type:', error);
    throw error;
  }
};

// Add/manage wage types for payroll
export const definePayrollCutoffDates = async (cutoffDate: number) => {
  try {
    await updatePayrollConfig({ cutOffDate: cutoffDate } as any);
  } catch (error) {
    console.error('Error setting payroll cutoff dates:', error);
    throw error;
  }
};

// Calculate tax-related deductions
export const calculateTaxDeductions = async (grossSalary: number) => {
  try {
    // Placeholder for tax calculation logic
    // In a real system, this would use tax rules from payroll config
    const taxableAmount = grossSalary;
    const taxRate = 0.06; // 6% tax rate (configurable)
    return {
      taxableAmount,
      taxAmount: taxableAmount * taxRate
    };
  } catch (error) {
    console.error('Error calculating tax:', error);
    throw error;
  }
};

// Calculate pension-related deductions
export const calculatePensionDeductions = async (basicSalary: number) => {
  try {
    // Placeholder for pension calculation logic
    const pensionRate = 0.08; // 8% pension rate (configurable)
    return {
      pensionAmount: basicSalary * pensionRate
    };
  } catch (error) {
    console.error('Error calculating pension:', error);
    throw error;
  }
};

// Custom Deductions Management
const DEDUCTIONS_COLLECTION = 'deductions';

export interface CustomDeduction {
  id?: string;
  employeeId: string;
  employeeName: string;
  employeeIdNumber: string;
  name: string;
  amount: number;
  type: 'fixed' | 'percentage';
  month?: number;
  year?: number;
  isRecurring: boolean;
  numberOfMonths?: number; // Number of months the deduction should apply
  reason?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export const addCustomDeduction = async (deduction: Omit<CustomDeduction, 'id' | 'createdAt' | 'updatedAt'>) => {
  try {
    const docRef = await addDoc(collection(db, DEDUCTIONS_COLLECTION), {
      ...deduction,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    return docRef.id;
  } catch (error) {
    console.error('Error adding custom deduction:', error);
    throw error;
  }
};

export const getCustomDeductions = async (employeeId?: string, month?: number, year?: number) => {
  try {
    let q = query(collection(db, DEDUCTIONS_COLLECTION), orderBy('createdAt', 'desc'));
    
    if (employeeId) {
      q = query(q, where('employeeId', '==', employeeId));
    }
    
    if (month !== undefined && year !== undefined) {
      q = query(q, where('month', '==', month), where('year', '==', year));
    }
    
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate(),
      updatedAt: doc.data().updatedAt?.toDate(),
    })) as CustomDeduction[];
  } catch (error) {
    console.error('Error fetching custom deductions:', error);
    throw error;
  }
};

export const updateCustomDeduction = async (id: string, deduction: Partial<CustomDeduction>) => {
  try {
    const docRef = doc(db, DEDUCTIONS_COLLECTION, id);
    await updateDoc(docRef, {
      ...deduction,
      updatedAt: new Date()
    });
  } catch (error) {
    console.error('Error updating custom deduction:', error);
    throw error;
  }
};

export const deleteCustomDeduction = async (id: string) => {
  try {
    const docRef = doc(db, DEDUCTIONS_COLLECTION, id);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Error deleting custom deduction:', error);
    throw error;
  }
};

export const getCustomDeductionsForPayroll = async (employeeId: string, month: number, year: number) => {
  try {
    // Get deductions for the specific month/year
    const specificDeductions = await getCustomDeductions(employeeId, month, year);
    
    // Get all recurring deductions for this employee
    const allDeductions = await getCustomDeductions(employeeId);
    const recurringDeductions = allDeductions.filter(d => d.isRecurring);
    
    // Check which recurring deductions should apply to this month
    const applicableRecurring = recurringDeductions.filter(d => {
      if (!d.month || !d.year || !d.numberOfMonths) return false;
      
      const startDate = new Date(d.year, d.month - 1, 1);
      const targetDate = new Date(year, month - 1, 1);
      const endDate = new Date(d.year, d.month - 1 + d.numberOfMonths, 0);
      
      return targetDate >= startDate && targetDate <= endDate;
    });
    
    // Combine specific deductions and applicable recurring deductions
    const allApplicable = [...specificDeductions, ...applicableRecurring];
    
    return allApplicable.map(d => ({
      id: d.id,
      name: d.name,
      amount: d.amount,
      type: d.type
    }));
  } catch (error) {
    console.error('Error fetching custom deductions for payroll:', error);
    return [];
  }
};
