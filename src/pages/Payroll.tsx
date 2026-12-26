import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { DollarSign, Calendar, Download, FileText, Send, CheckCircle, Clock, AlertCircle, Loader2, Edit } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card, CardHeader, CardContent } from '../components/ui/Card';
import { ExportButton } from '../components/ExportButton';
import { getPayroll, getPayrollSummary, processPayrollRun, generatePayrollFromEmployees, updatePayroll } from '../lib/payroll';
import { getEmployees } from '../lib/employees';
import { usePermissions } from '../hooks/usePermissions';
import { useAuth } from '../contexts/AuthContext';
import { PERMISSIONS } from '../lib/permissions';
import { generatePayrollReport } from '../lib/reports';
import type { Payroll as PayrollRecord, PayrollSummary, Employee } from '../types';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { logActivity } from '../lib/activityLog';
import { formatDate } from '../lib/dateUtils';
import madihaaLogo from '/Madihaa 2026 (1).png';
import Payslip from '../components/Payslip/Payslip';
import html2canvas from 'html2canvas';

export const Payroll = () => {
  const { can } = usePermissions();
  const { user } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [areaFilter, setAreaFilter] = useState<'all' | 'male-junior' | 'hulhumale-junior' | 'male-senior' | 'hulhumale-senior' | 'batuta-maldives' | 'madi-grand' | 'bokaifushi' | 'local'>('all');
  const [payrollData, setPayrollData] = useState<PayrollRecord[]>([]);
  const [summary, setSummary] = useState<PayrollSummary | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPayslipModal, setShowPayslipModal] = useState(false);
  const [selectedPayroll, setSelectedPayroll] = useState<PayrollRecord | null>(null);
  const [editForm, setEditForm] = useState({
    basicSalary: 0,
    allowances: [] as any[],
    deductions: [] as any[],
  });

  const loadPayrollData = useCallback(async () => {
    try {
      setLoading(true);
      const [data, summaryData, empData] = await Promise.all([
        getPayroll(selectedMonth, selectedYear),
        getPayrollSummary(selectedMonth, selectedYear),
        getEmployees(),
      ]);
      setEmployees(empData);

      // Filter payroll data based on user role
      // Only superadmin can view all salaries, others can only view their own
      if (user?.role === 'super_admin') {
        setPayrollData(data);
        setSummary(summaryData);
      } else if (user?.employeeId) {
        // Filter to show only the user's own payroll
        const userEmployee = empData.find(emp => emp.employeeId === user.employeeId);
        if (userEmployee) {
          const filteredData = data.filter(p => p.employeeId === userEmployee.id);
          setPayrollData(filteredData);
          // Calculate summary for just this user
          const userSummary = {
            totalEmployees: 1,
            totalGrossSalary: filteredData.reduce((sum, p) => sum + p.grossSalary, 0),
            totalNetSalary: filteredData.reduce((sum, p) => sum + p.netSalary, 0),
            totalAllowances: filteredData.reduce((sum, p) => sum + p.allowances.reduce((as, a) => as + a.amount, 0), 0),
            totalDeductions: filteredData.reduce((sum, p) => sum + p.deductions.reduce((ds, d) => ds + d.amount, 0), 0),
            totalBonuses: filteredData.reduce((sum, p) => sum + p.bonuses.reduce((bs, b) => bs + b.amount, 0), 0),
            status: {
              draft: filteredData.filter(p => p.status === 'draft').length,
              processed: filteredData.filter(p => p.status === 'processed').length,
              approved: filteredData.filter(p => p.status === 'approved').length,
              paid: filteredData.filter(p => p.status === 'paid').length,
            },
          };
          setSummary(userSummary);
        } else {
          setPayrollData([]);
          setSummary(null);
        }
      } else {
        setPayrollData([]);
        setSummary(null);
      }
    } catch (error) {
      console.error('Error loading payroll data:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear, user?.role, user?.employeeId]);

  useEffect(() => {
    loadPayrollData();
  }, [loadPayrollData]);

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const convertToPayslipData = (payroll: PayrollRecord) => {
    const employee = employees.find(emp => emp.id === payroll.employeeId);
    return {
      companyName: 'Madihaa Company Pvt Ltd',
      companyReg: '(C-014/1985)',
      month: months[selectedMonth - 1],
      year: selectedYear.toString(),
      sheetNo: payroll.id?.slice(-6) || 'N/A',
      employeeName: employee?.fullName || 'N/A',
      staffId: employee?.employeeId || payroll.employeeId,
      nationality: employee?.country || 'N/A',
      position: employee?.designation || 'N/A',
      basicSalary: payroll.basicSalary,
      payments: {
        basicSalary: payroll.basicSalary,
        otherAllowance: payroll.otherAllowance || 0,
        otAllowance: payroll.otAllowance || 0,
        attendanceAllowance: payroll.allowances.find(a => a.name.includes('Attendance'))?.amount || 0,
        foodAllowance: payroll.allowances.find(a => a.name.includes('Food Allowance'))?.amount || 0,
        livingAllowance: payroll.allowances.find(a => a.name.includes('Living Allowance'))?.amount || 0,
        spAllowance: payroll.allowances.find(a => a.name.includes('SP Allowance'))?.amount || 0,
        fridayAllowance: payroll.fridayAllowance || 0,
      },
      deductions: {
        absentDeductions: payroll.absentDeduction || 0,
        loanAndOthers: payroll.loans.reduce((sum, l) => sum + l.installmentAmount, 0),
        pension: payroll.pension || 0,
        absentDays: payroll.absentDays || 0,
        presentDays: payroll.daysWorked || 0,
        noOfFridays: payroll.fridays || 0,
      },
      paidDate: payroll.processedDate ? formatDate(new Date(payroll.processedDate)) : '00-Jan-00',
      accountNo: (employee as any)?.bankAccountNumber || '8000354291',
      bankName: 'Commercial Bank of Maldives',
      date: formatDate(new Date()),
      employeeSign: '',
      approvedBy: '',
      remarks: employee?.joinDate ? `D.O.J - ${formatDate(new Date(employee.joinDate))}` : '-',
    };
  };

  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

  // Filter employees by area
  const filterEmployeesByArea = (employee: Employee) => {
    if (areaFilter === 'all') {
      return (employee.status || 'active').toLowerCase() === 'active';
    }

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
  };

  // Filter payroll data based on area filter
  const filteredPayrollData = payrollData.filter(payroll => {
    const employee = employees.find(emp => emp.id === payroll.employeeId);
    return employee ? filterEmployeesByArea(employee) : false;
  });

  const generatePayslipPDF = (payroll: PayrollRecord) => {
    const employee = employees.find(emp => emp.id === payroll.employeeId);
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a5'
    });

    // Add Logo at top center with white background (scaled for A5)
    const logoWidth = 80;
    const logoHeight = 60;
    const pageWidth = doc.internal.pageSize.getWidth();
    const logoX = (pageWidth - logoWidth) / 2;
    doc.setFillColor(255, 255, 255);
    doc.rect(logoX - 2, 5, logoWidth + 4, logoHeight + 4, 'F');
    doc.addImage(madihaaLogo, 'JPEG', logoX, 7, logoWidth, logoHeight);

    // Pay Slip Title centered below logo
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 51, 102);
    doc.text('PAYSLIP', pageWidth / 2, 45, { align: 'center' });

    // Month and Company Registration
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 100);
    doc.text(`${months[selectedMonth - 1]} ${selectedYear}`, pageWidth / 2, 51, { align: 'center' });
    doc.text('(C-014/1985)', pageWidth / 2, 56, { align: 'center' });

    // Employee Details - Left Side
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text('Name:', 10, 65);
    doc.setFont('helvetica', 'normal');
    doc.text(employee?.fullName || 'N/A', 30, 65);

    doc.setFont('helvetica', 'bold');
    doc.text('Staff ID:', 10, 72);
    doc.setFont('helvetica', 'normal');
    doc.text(employee?.employeeId || payroll.employeeId, 30, 72);

    doc.setFont('helvetica', 'bold');
    doc.text('Nationality:', 10, 79);
    doc.setFont('helvetica', 'normal');
    doc.text(employee?.country || 'N/A', 30, 79);

    // Employee Details - Right Side
    doc.setFont('helvetica', 'bold');
    doc.text('Sheet Ref No:', 80, 65);
    doc.setFont('helvetica', 'normal');
    doc.text(payroll.id?.slice(-6) || 'N/A', 105, 65);

    doc.setFont('helvetica', 'bold');
    doc.text('Position:', 80, 72);
    doc.setFont('helvetica', 'normal');
    doc.text(employee?.designation || 'N/A', 105, 72);

    doc.setFont('helvetica', 'bold');
    doc.text('Basic:', 80, 79);
    doc.setFont('helvetica', 'normal');
    doc.text(`MVR ${payroll.basicSalary.toLocaleString()}`, 105, 79);

    // Payment Details Header
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 102, 204);
    doc.text('Payment Details (MVR)', 10, 90);

    // Payment Details Table
    const paymentData = [
      ['Basic Salary:', payroll.basicSalary.toLocaleString()],
      ['Other Allowance:', (payroll.otherAllowance || 0).toLocaleString()],
      ['Food Allowance:', payroll.allowances.find(a => a.name === 'Food Allowance')?.amount.toLocaleString() || '-'],
      ['Overtime Allowance:', (payroll.otAllowance || 0).toLocaleString()],
      ['SP Allowance:', payroll.allowances.find(a => a.name === 'SP Allowance')?.amount.toLocaleString() || '-'],
      ['Friday Allowance:', (payroll.fridayAllowance || 0).toLocaleString()],
      ['', ''],
      ['Total Earnings:', payroll.grossSalary.toLocaleString()]
    ];

    autoTable(doc, {
      startY: 95,
      head: [],
      body: paymentData,
      theme: 'grid',
      columnStyles: {
        0: { cellWidth: 50, fontStyle: 'bold', textColor: [0, 0, 0], fontSize: 7 },
        1: { cellWidth: 30, halign: 'right', textColor: [0, 102, 0], fontSize: 7 }
      },
      styles: { fontSize: 7 }
    });

    // Deductions Header
    const finalY = (doc as any).lastAutoTable.finalY + 5;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(204, 0, 0);
    doc.text('Deductions (MVR)', 10, finalY);

    // Deductions Table
    const totalDeductions = payroll.deductions.reduce((sum, d) => sum + d.amount, 0);
    const loanDeductions = payroll.loans.reduce((sum, l) => sum + l.installmentAmount, 0);
    const deductionsData = [
      ['Absent Deductions:', (payroll.absentDeduction || 0).toLocaleString()],
      ['Loan and others:', loanDeductions > 0 ? loanDeductions.toLocaleString() : '-'],
      ['', ''],
      ['Present days:', payroll.daysWorked?.toFixed(2) || '-'],
      ['Absent Days:', payroll.absentDays?.toFixed(2) || '-'],
      ['No. of Fridays:', payroll.fridays || '-'],
      ['', ''],
      ['Total Deduction:', totalDeductions.toLocaleString()]
    ];

    autoTable(doc, {
      startY: finalY + 3,
      head: [],
      body: deductionsData,
      theme: 'grid',
      columnStyles: {
        0: { cellWidth: 50, fontStyle: 'bold', textColor: [0, 0, 0], fontSize: 7 },
        1: { cellWidth: 30, halign: 'right', textColor: [204, 0, 0], fontSize: 7 }
      },
      styles: { fontSize: 7 }
    });

    // Net Salary
    const netY = (doc as any).lastAutoTable.finalY + 5;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 51, 102);
    doc.text(`Net Salary: MVR ${payroll.netSalary.toLocaleString()}`, 10, netY);

    // Payment Info
    const infoY = netY + 8;
    doc.setFontSize(7);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text('Paid Date:', 10, infoY);
    doc.setFont('helvetica', 'normal');
    doc.text(payroll.processedDate ? formatDate(new Date(payroll.processedDate)) : '00-Jan-00', 30, infoY);

    doc.setFont('helvetica', 'bold');
    doc.text('A/C No:', 10, infoY + 6);
    doc.setFont('helvetica', 'normal');
    doc.text((employee as any)?.bankAccountNumber || '8000354291', 25, infoY + 6);

    doc.setFont('helvetica', 'normal');
    doc.text('Commercial Bank', 60, infoY + 6);

    // Signatures
    const signY = infoY + 15;
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text('Date:', 10, signY);
    doc.setFont('helvetica', 'normal');
    doc.text('__________', 25, signY);

    doc.setFont('helvetica', 'bold');
    doc.text('Employee sign:', 10, signY + 6);
    doc.setFont('helvetica', 'normal');
    doc.text('__________', 35, signY + 6);

    doc.setFont('helvetica', 'bold');
    doc.text('Approved By:', 80, signY + 6);
    doc.setFont('helvetica', 'normal');
    doc.text('__________', 105, signY + 6);

    // Remarks
    doc.setFont('helvetica', 'bold');
    doc.text('Remarks:', 10, signY + 12);
    doc.setFont('helvetica', 'normal');
    const remarks = employee?.joinDate ? `D.O.J - ${formatDate(new Date(employee.joinDate))}` : '-';
    doc.text(remarks, 45, signY + 20);

    // Save PDF
    const fileName = `payslip_${employee?.employeeId || payroll.employeeId}_${months[selectedMonth - 1]}_${selectedYear}.pdf`;
    doc.save(fileName);
  };

  const downloadAsJPEG = async () => {
    const payslipElement = document.querySelector('.payslip') as HTMLElement;
    if (!payslipElement) return;

    try {
      const canvas = await html2canvas(payslipElement, {
        scale: 3, // High resolution
        useCORS: true,
        backgroundColor: '#ffffff',
      });

      const employee = employees.find(emp => emp.id === selectedPayroll?.employeeId);
      const link = document.createElement('a');
      link.download = `payslip_${employee?.employeeId || selectedPayroll?.employeeId}_${months[selectedMonth - 1]}_${selectedYear}.jpg`;
      link.href = canvas.toDataURL('image/jpeg', 0.95);
      link.click();
    } catch (error) {
      console.error('Error generating JPEG:', error);
    }
  };

  const handleProcessPayroll = async () => {
    if (!confirm(`Are you sure you want to process payroll for ${months[selectedMonth - 1]} ${selectedYear}?`)) {
      return;
    }

    try {
      setProcessing(true);
      const payrollIds = filteredPayrollData.map(p => p.id);
      await processPayrollRun(payrollIds, user?.id || 'system');
      await logActivity(
        'processed',
        'payroll',
        undefined,
        `Processed payroll for ${months[selectedMonth - 1]} ${selectedYear} (${payrollIds.length} employees)`
      );
      await loadPayrollData();
      alert('Payroll processed successfully!');
    } catch (error) {
      console.error('Error processing payroll:', error);
      alert('Failed to process payroll. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const handleGeneratePayroll = async () => {
    if (payrollData.length > 0) {
      if (!confirm(`Payroll data already exists for ${months[selectedMonth - 1]} ${selectedYear}. Do you want to regenerate it? This will replace existing data.`)) {
        return;
      }
    } else {
      if (!confirm(`Generate payroll for ${months[selectedMonth - 1]} ${selectedYear} from employee salary data?`)) {
        return;
      }
    }

    try {
      setGenerating(true);
      await generatePayrollFromEmployees(selectedMonth, selectedYear, areaFilter);
      await logActivity(
        'generated',
        'payroll',
        undefined,
        `Generated payroll for ${months[selectedMonth - 1]} ${selectedYear} (${areaFilter === 'all' ? 'all areas' : areaFilter})`
      );
      await loadPayrollData();
      alert('Payroll generated successfully!');
    } catch (error) {
      console.error('Error generating payroll:', error);
      alert('Failed to generate payroll. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  // Prepare data for export
  const exportData = generatePayrollReport(payrollData);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-secondary-900">Payroll</h1>
          <p className="text-secondary-600 mt-1">Manage salary processing and payments</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportButton
            data={exportData}
            filename={`payroll-${selectedYear}-${selectedMonth}`}
            title="Payroll Report"
          />
          {can(PERMISSIONS.PAYROLL_PROCESS) && (
            <Button onClick={handleGeneratePayroll} disabled={generating} variant="secondary" className="flex-1 sm:flex-none text-xs sm:text-sm">
              {generating ? (
                <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 mr-1 sm:mr-2 animate-spin" />
              ) : (
                <Send className="w-4 h-4 sm:w-5 sm:h-5 mr-1 sm:mr-2" />
              )}
              {generating ? 'Generating...' : 'Generate'}
            </Button>
          )}
          {can(PERMISSIONS.PAYROLL_PROCESS) && (
            <Button onClick={handleProcessPayroll} disabled={processing || payrollData.length === 0} className="flex-1 sm:flex-none text-xs sm:text-sm">
              {processing ? (
                <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 mr-1 sm:mr-2 animate-spin" />
              ) : (
                <Send className="w-4 h-4 sm:w-5 sm:h-5 mr-1 sm:mr-2" />
              )}
              {processing ? 'Processing...' : 'Process'}
            </Button>
          )}
        </div>
      </div>

      {/* Month/Year Selector */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-secondary-700 mb-1">Month</label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                className="w-full px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {months.map((month, index) => (
                  <option key={month} value={index + 1}>{month}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-secondary-700 mb-1">Year</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className="w-full px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {years.map(year => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-secondary-700 mb-1">Area/Position</label>
              <select
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value as any)}
                className="w-full px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="all">All Areas</option>
                <option value="local">Locals</option>
                <option value="male-junior">Male Junior</option>
                <option value="male-senior">Male Senior</option>
                <option value="hulhumale-junior">Hulhumale Junior</option>
                <option value="hulhumale-senior">Hulhumale Senior</option>
                <option value="batuta-maldives">Batuta Maldives</option>
                <option value="madi-grand">Madi Grand</option>
                <option value="bokaifushi">Bokaifushi</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards - Only show for superadmin */}
      {summary && user?.role === 'super_admin' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-secondary-600">Total Employees</p>
                  <p className="text-2xl font-bold text-secondary-900">{summary.totalEmployees}</p>
                </div>
                <div className="p-2 bg-blue-100 rounded-lg">
                  <FileText className="w-5 h-5 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-secondary-600">Total Gross Salary</p>
                  <p className="text-2xl font-bold text-green-600">MVR {summary.totalGrossSalary.toLocaleString()}</p>
                </div>
                <div className="p-2 bg-green-100 rounded-lg">
                  <DollarSign className="w-5 h-5 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-secondary-600">Total Net Salary</p>
                  <p className="text-2xl font-bold text-primary-600">MVR {summary.totalNetSalary.toLocaleString()}</p>
                </div>
                <div className="p-2 bg-primary-100 rounded-lg">
                  <DollarSign className="w-5 h-5 text-primary-600" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-secondary-600">Total Deductions</p>
                  <p className="text-2xl font-bold text-red-600">MVR {summary.totalDeductions.toLocaleString()}</p>
                </div>
                <div className="p-2 bg-red-100 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Status Overview */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-gray-100 rounded-lg">
                  <Clock className="w-5 h-5 text-gray-600" />
                </div>
                <div>
                  <p className="text-sm text-secondary-600">Draft</p>
                  <p className="text-xl font-bold text-secondary-900">{summary.status.draft}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-yellow-100 rounded-lg">
                  <Clock className="w-5 h-5 text-yellow-600" />
                </div>
                <div>
                  <p className="text-sm text-secondary-600">Processed</p>
                  <p className="text-xl font-bold text-secondary-900">{summary.status.processed}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-secondary-600">Approved</p>
                  <p className="text-xl font-bold text-secondary-900">{summary.status.approved}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-secondary-600">Paid</p>
                  <p className="text-xl font-bold text-secondary-900">{summary.status.paid}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Payroll Details */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-secondary-900">Payroll Details</h2>
        </CardHeader>
        
        {/* Mobile Cards */}
        <div className="sm:hidden space-y-4 p-4">
          {filteredPayrollData.map((payroll, index) => (
            <motion.div
              key={payroll.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: index * 0.05 }}
              className="bg-white rounded-lg shadow p-4 border border-secondary-200"
            >
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="font-bold text-secondary-900 text-sm">
                    {employees.find(e => e.id === payroll.employeeId)?.fullName || payroll.employeeId}
                  </div>
                  <div className="text-xs text-secondary-500">
                    {employees.find(e => e.id === payroll.employeeId)?.employeeId || ''}
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    payroll.status === 'paid' ? 'bg-green-100 text-green-800' :
                    payroll.status === 'approved' ? 'bg-blue-100 text-blue-800' :
                    payroll.status === 'processed' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {payroll.status}
                  </span>
                </div>
              </div>
              <div className="space-y-2 text-sm mb-4">
                <div className="flex justify-between">
                  <span className="text-secondary-600">Basic Salary:</span>
                  <span className="font-medium">MVR {payroll.basicSalary.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary-600">Allowances:</span>
                  <span className="font-medium text-green-600">+MVR {payroll.allowances.reduce((sum: number, a: any) => sum + a.amount, 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary-600">Deductions:</span>
                  <span className="font-medium text-red-600">-MVR {payroll.deductions.reduce((sum: number, d: any) => sum + d.amount, 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary-600">Days Worked:</span>
                  <span className="font-medium">{payroll.daysWorked || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary-600">Absent:</span>
                  <span className="font-medium text-red-600">{payroll.absentDays || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary-600">Fridays:</span>
                  <span className="font-medium">{payroll.fridays || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary-600">Net Salary:</span>
                  <span className="font-bold text-secondary-900">MVR {payroll.netSalary.toLocaleString()}</span>
                </div>
              </div>
              <div className="flex justify-end space-x-2">
                <button 
                  onClick={() => generatePayslipPDF(payroll)}
                  className="px-3 py-2 bg-primary-600 text-white rounded-lg text-sm flex items-center gap-1"
                >
                  <FileText className="w-4 h-4" />
                  View
                </button>
                <button 
                  onClick={() => generatePayslipPDF(payroll)}
                  className="px-3 py-2 bg-secondary-600 text-white rounded-lg text-sm flex items-center gap-1"
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full">
            <thead className="bg-secondary-50 border-b border-secondary-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  NAME
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Days Worked
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Absent Days
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Fridays
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Salary
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Other Allowances
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  OT Allowance
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Friday Allowance
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  GROSS SALARY
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Absent Deductions
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Pension
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Loan & Others
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Net Salary
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  REMARKS
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-secondary-200">
              {filteredPayrollData.map((payroll, index) => (
                <motion.tr
                  key={payroll.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.05 }}
                  className="hover:bg-secondary-50"
                >
                  <td className="px-4 py-3">
                    <div className="text-sm font-medium text-secondary-900">
                      {employees.find(e => e.id === payroll.employeeId)?.fullName || payroll.employeeId}
                    </div>
                    <div className="text-xs text-secondary-500">
                      {employees.find(e => e.id === payroll.employeeId)?.employeeId || ''}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-secondary-900">
                    {payroll.daysWorked || 0}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-red-600">
                    {payroll.absentDays || 0}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-secondary-900">
                    {payroll.fridays || 0}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-secondary-900">
                    MVR {payroll.basicSalary.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-green-600">
                    MVR {(payroll.otherAllowance || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-green-600">
                    MVR {(payroll.otAllowance || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-green-600">
                    MVR {(payroll.fridayAllowance || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-secondary-900">
                    MVR {payroll.grossSalary.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-red-600">
                    MVR {(payroll.absentDeduction || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-secondary-900">
                    MVR {(payroll.pension || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-red-600">
                    MVR {payroll.deductions
                      .filter((d: any) => d.id !== 'pension' && d.id !== 'absent_deduction')
                      .reduce((sum: number, d: any) => sum + d.amount, 0)
                      .toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-secondary-900">
                    MVR {payroll.netSalary.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-secondary-700">
                    {payroll.remarks || '-'}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      payroll.status === 'paid' ? 'bg-green-100 text-green-800' :
                      payroll.status === 'approved' ? 'bg-blue-100 text-blue-800' :
                      payroll.status === 'processed' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {payroll.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        onClick={() => {
                          setSelectedPayroll(payroll);
                          setShowPayslipModal(true);
                        }}
                        className="text-primary-600 hover:text-primary-900"
                        title="View Payslip"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => generatePayslipPDF(payroll)}
                        className="text-secondary-600 hover:text-secondary-900"
                        title="Download PDF"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      {can(PERMISSIONS.PAYROLL_PROCESS) && payroll.status !== 'paid' && (
                        <button
                          onClick={() => {
                            setSelectedPayroll(payroll);
                            setEditForm({
                              basicSalary: payroll.basicSalary,
                              allowances: payroll.allowances || [],
                              deductions: payroll.deductions || [],
                            });
                            setShowEditModal(true);
                          }}
                          className="text-blue-600 hover:text-blue-900"
                          title="Edit"
                        >
                          <Edit className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>

          {payrollData.length === 0 && (
            <div className="text-center py-12">
              <Calendar className="w-12 h-12 text-secondary-400 mx-auto mb-4" />
              <p className="text-secondary-600">No payroll data for this period</p>
            </div>
          )}
        </div>
      </Card>

      {/* Edit Payroll Modal */}
      {showEditModal && selectedPayroll && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-auto">
            <div className="sticky top-0 bg-white border-b p-4 flex items-center justify-between z-10">
              <h2 className="text-lg font-bold">Edit Payroll</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            <div className="p-4">
              <div className="mb-4">
                <p className="text-sm text-gray-600">
                  Employee: {employees.find(e => e.id === selectedPayroll.employeeId)?.fullName}
                </p>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Basic Salary</label>
                  <input
                    type="number"
                    value={editForm.basicSalary}
                    onChange={(e) => setEditForm({ ...editForm, basicSalary: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Allowances</label>
                  {editForm.allowances.map((allowance, index) => (
                    <div key={index} className="flex gap-2 mb-2">
                      <input
                        type="text"
                        value={allowance.name}
                        onChange={(e) => {
                          const newAllowances = [...editForm.allowances];
                          newAllowances[index].name = e.target.value;
                          setEditForm({ ...editForm, allowances: newAllowances });
                        }}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        placeholder="Allowance name"
                      />
                      <input
                        type="number"
                        value={allowance.amount}
                        onChange={(e) => {
                          const newAllowances = [...editForm.allowances];
                          newAllowances[index].amount = parseFloat(e.target.value) || 0;
                          setEditForm({ ...editForm, allowances: newAllowances });
                        }}
                        className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        placeholder="Amount"
                      />
                      <button
                        onClick={() => {
                          const newAllowances = editForm.allowances.filter((_, i) => i !== index);
                          setEditForm({ ...editForm, allowances: newAllowances });
                        }}
                        className="text-red-600 hover:text-red-700 px-2"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => setEditForm({
                      ...editForm,
                      allowances: [...editForm.allowances, { name: '', amount: 0, type: 'fixed' }]
                    })}
                    className="text-blue-600 hover:text-blue-700 text-sm"
                  >
                    + Add Allowance
                  </button>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Deductions</label>
                  {editForm.deductions.map((deduction, index) => (
                    <div key={index} className="flex gap-2 mb-2">
                      <input
                        type="text"
                        value={deduction.name}
                        onChange={(e) => {
                          const newDeductions = [...editForm.deductions];
                          newDeductions[index].name = e.target.value;
                          setEditForm({ ...editForm, deductions: newDeductions });
                        }}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        placeholder="Deduction name"
                      />
                      <input
                        type="number"
                        value={deduction.amount}
                        onChange={(e) => {
                          const newDeductions = [...editForm.deductions];
                          newDeductions[index].amount = parseFloat(e.target.value) || 0;
                          setEditForm({ ...editForm, deductions: newDeductions });
                        }}
                        className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        placeholder="Amount"
                      />
                      <button
                        onClick={() => {
                          const newDeductions = editForm.deductions.filter((_, i) => i !== index);
                          setEditForm({ ...editForm, deductions: newDeductions });
                        }}
                        className="text-red-600 hover:text-red-700 px-2"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => setEditForm({
                      ...editForm,
                      deductions: [...editForm.deductions, { name: '', amount: 0, type: 'fixed' }]
                    })}
                    className="text-blue-600 hover:text-blue-700 text-sm"
                  >
                    + Add Deduction
                  </button>
                </div>
                <div className="pt-4 border-t">
                  <p className="text-sm font-medium">
                    Net Salary: MVR {(editForm.basicSalary + editForm.allowances.reduce((sum, a) => sum + a.amount, 0) - editForm.deductions.reduce((sum, d) => sum + d.amount, 0)).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
            <div className="sticky bottom-0 bg-white border-t p-4 flex justify-end gap-2">
              <button
                onClick={() => setShowEditModal(false)}
                className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!selectedPayroll) return;
                  try {
                    const totalAllowances = editForm.allowances.reduce((sum, a) => sum + a.amount, 0);
                    const totalDeductions = editForm.deductions.reduce((sum, d) => sum + d.amount, 0);
                    const netSalary = editForm.basicSalary + totalAllowances - totalDeductions;

                    await updatePayroll(selectedPayroll.id, {
                      basicSalary: editForm.basicSalary,
                      allowances: editForm.allowances,
                      deductions: editForm.deductions,
                      netSalary: netSalary,
                    });

                    await logActivity(
                      'updated',
                      'payroll',
                      selectedPayroll.id,
                      `Updated payroll for ${employees.find(e => e.id === selectedPayroll.employeeId)?.fullName}`
                    );

                    await loadPayrollData();
                    setShowEditModal(false);
                    alert('Payroll updated successfully!');
                  } catch (error) {
                    console.error('Error updating payroll:', error);
                    alert('Failed to update payroll. Please try again.');
                  }
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payslip Preview Modal */}
      {showPayslipModal && selectedPayroll && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-auto">
            <div className="sticky top-0 bg-white border-b p-4 flex items-center justify-between z-10">
              <h2 className="text-lg font-bold">Payslip Preview</h2>
              <div className="flex gap-2">
                <button
                  onClick={downloadAsJPEG}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                >
                  Download JPEG HD
                </button>
                <button
                  onClick={() => setShowPayslipModal(false)}
                  className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="p-4">
              <Payslip data={convertToPayslipData(selectedPayroll)} showPrintButton={true} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
