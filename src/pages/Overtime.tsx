import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Clock, Plus, Filter, Download, Check, X, Eye, Calendar, Printer } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ExportButton } from '../components/ExportButton';
import {
  getOvertimeRequests,
  getOvertimeSummary,
  createOvertimeRequest,
  validateOvertimeRequest,
  approveOvertimeRequest,
  rejectOvertimeRequest,
  deleteOvertimeRequest,
  fixOvertimeEmployeeIds,
  deleteAllOvertimeRequests,
  getOvertimeFromAttendance
} from '../lib/overtime';
import { getEmployees } from '../lib/employees';
import { useAuth } from '../contexts/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { PERMISSIONS } from '../lib/permissions';
import { generateOvertimeReport } from '../lib/reports';
import type { OvertimeRequest, OvertimeSummary, Employee } from '../types';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { logActivity } from '../lib/activityLog';
import { formatDate } from '../lib/dateUtils';

export const Overtime = () => {
  const { user } = useAuth();
  const { can } = usePermissions();
  const [overtimeRequests, setOvertimeRequests] = useState<OvertimeRequest[]>([]);
  const [summary, setSummary] = useState<OvertimeSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [dailyEntries, setDailyEntries] = useState<Record<string, { startTime: string; finishTime: string; breakMinutes: number; purpose: string }>>({});
  const [bulkStartTime, setBulkStartTime] = useState('');
  const [bulkBreakTime, setBulkBreakTime] = useState('30');
  const [bulkFinishTime, setBulkFinishTime] = useState('');
  const [newRequestType, setNewRequestType] = useState<'planned' | 'emergency' | 'public_holiday'>('planned');
  const [overtimeErrors, setOvertimeErrors] = useState<string[]>([]);
  const [submittingOvertime, setSubmittingOvertime] = useState(false);
  const [selectedRequests, setSelectedRequests] = useState<Set<string>>(new Set());
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'manual' | 'biometric' | 'individual'>('manual');
  const [biometricData, setBiometricData] = useState<any[]>([]);
  const [migrating, setMigrating] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [biometricSearchTerm, setBiometricSearchTerm] = useState('');
  const [hasSelectedDateRange, setHasSelectedDateRange] = useState(false);
  const [individualOTEmployeeId, setIndividualOTEmployeeId] = useState('');
  const [individualOTMonth, setIndividualOTMonth] = useState<number>(new Date().getMonth());
  const [individualOTYear, setIndividualOTYear] = useState<number>(new Date().getFullYear());
  const [individualOTSearchTerm, setIndividualOTSearchTerm] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const hasApprovePermission = can(PERMISSIONS.OVERTIME_APPROVE);

      const [requests, empData] = await Promise.all([
        getOvertimeRequests(hasApprovePermission ? undefined : user?.employeeId),
        getEmployees()
      ]);
      setOvertimeRequests(requests);
      setEmployees(empData.filter(e => e.status === 'active'));

      // Load biometric data from attendance history
      try {
        // For admins, load all data; for employees, load all data and filter client-side
        const bioData = await getOvertimeFromAttendance(undefined);

        // Filter biometric data by selected payroll cycle (only if user has explicitly selected a date range)
        let filteredBioData = bioData;
        if (hasSelectedDateRange) {
          const payrollCycle = getPayrollCycleDates(selectedMonth, selectedYear);
          filteredBioData = bioData.filter((r: any) => {
            const recordDate = r.date instanceof Date ? r.date : new Date(r.date);
            const recordDateStr = recordDate.toISOString().split('T')[0];
            const startDateStr = payrollCycle.start.toISOString().split('T')[0];
            const endDateStr = payrollCycle.end.toISOString().split('T')[0];
            return recordDateStr >= startDateStr && recordDateStr <= endDateStr;
          });
        }

        // Employees see only their own data (match by employeeId)
        const finalBioData = hasApprovePermission
          ? filteredBioData
          : filteredBioData.filter((r: any) => {
              // Try exact match first
              if (r.employeeId === user?.employeeId) {
                return true;
              }
              // Try matching with the employee's Firebase document ID
              const employee = empData.find(e => e.id === user?.id);
              if (employee && r.employeeId === employee.employeeId) {
                return true;
              }
              return false;
            });

        setBiometricData(finalBioData);
      } catch (bioError) {
        setBiometricData([]);
      }

      const payrollCycle = getPayrollCycleDates();
      // Admins see all-time data, employees see current payroll cycle
      const summaryStartDate = hasApprovePermission ? new Date('2020-01-01') : payrollCycle.start;
      const summaryEndDate = hasApprovePermission ? new Date('2030-12-31') : payrollCycle.end;
      const summaryData = await getOvertimeSummary(summaryStartDate, summaryEndDate, hasApprovePermission ? undefined : user?.employeeId);
      setSummary(summaryData);
    } catch (error) {
      if (error instanceof Error) {
        console.error('Error message:', error.message);
      }
      console.error('Error details:', JSON.stringify(error, null, 2));
    } finally {
      setLoading(false);
    }
  }, [user?.employeeId, user?.id, hasSelectedDateRange, selectedMonth, selectedYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reload data when month/year changes for biometric tab
  useEffect(() => {
    if (activeTab === 'biometric') {
      setHasSelectedDateRange(true);
      loadData();
    }
  }, [selectedMonth, selectedYear, activeTab]);

  // Calculate payroll cycle dates (26th of previous month to 25th of selected month)
  const getPayrollCycleDates = (month?: number, year?: number) => {
    const targetMonth = month !== undefined ? month : new Date().getMonth();
    const targetYear = year !== undefined ? year : new Date().getFullYear();

    // Previous month 26th - use UTC to avoid timezone issues
    const cycleStart = new Date(Date.UTC(targetYear, targetMonth - 1, 26, 0, 0, 0, 0));

    // Selected month 25th - use UTC to avoid timezone issues
    const cycleEnd = new Date(Date.UTC(targetYear, targetMonth, 25, 23, 59, 59, 999));


    return {
      start: cycleStart,
      end: cycleEnd,
      startFormatted: formatDate(cycleStart),
      endFormatted: formatDate(cycleEnd)
    };
  };

  const payrollCycle = getPayrollCycleDates();

  const filteredRequests = overtimeRequests.filter(request => {
    // Exclude biometric overtime requests from manual tab
    if (request.reason === 'Biometric overtime') return false;
    if (filterStatus === 'all') return true;
    return request.status === filterStatus;
  });

  const toggleRequestForm = () => {
    setShowRequestForm(!showRequestForm);
    setOvertimeErrors([]);
  };

  // Generate all dates in the payroll cycle
  const getPayrollCycleDatesList = () => {
    const dates = [];
    const current = new Date(payrollCycle.start);
    const end = new Date(payrollCycle.end);

    while (current <= end) {
      // Use UTC date to avoid timezone issues
      const year = current.getUTCFullYear();
      const month = String(current.getUTCMonth() + 1).padStart(2, '0');
      const day = String(current.getUTCDate()).padStart(2, '0');
      dates.push(`${year}-${month}-${day}`);
      current.setUTCDate(current.getUTCDate() + 1);
    }

    return dates;
  };

  const cycleDates = getPayrollCycleDatesList();

  const handleOvertimeSubmit = async () => {
    const employeeId = can(PERMISSIONS.OVERTIME_APPROVE) ? selectedEmployeeId : user?.employeeId;
    if (!employeeId) return;

    // Filter entries with actual overtime hours
    const entriesWithHours = Object.entries(dailyEntries).filter(([_, entry]) => {
      const hours = calculateOvertime(entry.startTime, entry.finishTime, entry.breakMinutes.toString());
      return hours > 0;
    });

    if (entriesWithHours.length === 0) {
      setOvertimeErrors(['No overtime entries to save. Please enter start/finish times.']);
      return;
    }

    setSubmittingOvertime(true);
    try {
      // Create overtime request for each date with hours
      for (const [date, entry] of entriesWithHours) {
        const hours = calculateOvertime(entry.startTime, entry.finishTime, entry.breakMinutes.toString());
        const request: Partial<OvertimeRequest> = {
          employeeId,
          date: new Date(date),
          startTime: entry.startTime,
          endTime: entry.finishTime,
          hours,
          reason: entry.purpose,
          requestType: newRequestType,
        };

        const validationErrors = validateOvertimeRequest(request);
        if (validationErrors.length > 0) {
          setOvertimeErrors(validationErrors);
          return;
        }

        const result = await createOvertimeRequest(request);
        await logActivity(
          'created',
          'overtime_request',
          result || request.employeeId,
          `Created overtime request for ${request.date}`
        );
      }

      setDailyEntries({});
      setBulkBreakTime('30');
      setBulkFinishTime('');
      setNewRequestType('planned');
      setSelectedEmployeeId('');
      setShowRequestForm(false);
      setOvertimeErrors([]);
      loadData();
    } catch (error) {
      console.error('Error requesting overtime:', error);
      setOvertimeErrors(['Unable to submit overtime request. Please try again.']);
    } finally {
      setSubmittingOvertime(false);
    }
  };

  const calculateOvertime = (startTime: string, finishTime: string, breakMinutes: string) => {
    if (!startTime || !finishTime) return 0;
    const start = new Date(`1970-01-01T${startTime}:00`);
    const finish = new Date(`1970-01-01T${finishTime}:00`);
    if (finish <= start) finish.setDate(finish.getDate() + 1);
    let diff = finish.getTime() - start.getTime();
    const breakMs = (parseInt(breakMinutes, 10) || 0) * 60 * 1000;
    diff -= breakMs;
    return diff > 0 ? diff / (1000 * 60 * 60) : 0;
  };

  const handleEntryChange = (date: string, field: string, value: string | number) => {
    setDailyEntries(prev => ({
      ...prev,
      [date]: {
        ...prev[date],
        [field]: value,
        startTime: prev[date]?.startTime || '',
        finishTime: prev[date]?.finishTime || '',
        breakMinutes: prev[date]?.breakMinutes || 30,
        purpose: prev[date]?.purpose || ''
      }
    }));
  };

  const handleBulkApprove = async () => {
    if (!user?.employeeId || selectedRequests.size === 0) return;
    setBulkSubmitting(true);
    try {
      for (const requestId of selectedRequests) {
        await approveOvertimeRequest(requestId, user.employeeId, user.email || 'Admin');
      }
      await logActivity(
        'approved',
        'overtime_request',
        undefined,
        `Approved ${selectedRequests.size} overtime requests`
      );
      setSelectedRequests(new Set());
      await loadData();
      alert('Overtime requests approved successfully!');
    } catch (error) {
      console.error('Error approving overtime requests:', error);
      alert('Failed to approve overtime requests. Please try again.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleBulkReject = async () => {
    if (!user?.employeeId || selectedRequests.size === 0) return;
    setBulkSubmitting(true);
    try {
      for (const requestId of selectedRequests) {
        await rejectOvertimeRequest(requestId, user.employeeId, user.email || 'Admin');
      }
      await logActivity(
        'rejected',
        'overtime_request',
        undefined,
        `Rejected ${selectedRequests.size} overtime requests`
      );
      setSelectedRequests(new Set());
      await loadData();
      alert('Overtime requests rejected successfully!');
    } catch (error) {
      console.error('Error rejecting overtime requests:', error);
      alert('Failed to reject overtime requests. Please try again.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleSelectAll = () => {
    const canDelete = can(PERMISSIONS.OVERTIME_DELETE);
    const requestsToSelect = canDelete ? filteredRequests : filteredRequests.filter(r => r.status === 'pending');
    if (selectedRequests.size === requestsToSelect.length) {
      setSelectedRequests(new Set());
    } else {
      setSelectedRequests(new Set(requestsToSelect.map(r => r.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (!can(PERMISSIONS.OVERTIME_DELETE) || selectedRequests.size === 0) return;
    if (!confirm(`Are you sure you want to delete ${selectedRequests.size} overtime request(s)? This action cannot be undone.`)) return;

    setBulkSubmitting(true);
    try {
      for (const requestId of selectedRequests) {
        await deleteOvertimeRequest(requestId);
      }
      setSelectedRequests(new Set());
      await loadData();
      alert('Overtime requests deleted successfully!');
    } catch (error) {
      console.error('Error deleting overtime requests:', error);
      alert('Failed to delete overtime requests. Please try again.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleFixEmployeeIds = async () => {
    if (!can(PERMISSIONS.OVERTIME_DELETE)) return;
    if (!confirm('This will update all overtime requests to use correct employee IDs. Continue?')) return;

    setMigrating(true);
    try {
      await fixOvertimeEmployeeIds();
      alert('Migration completed! Check console for details.');
      await loadData();
    } catch (error) {
      console.error('Migration error:', error);
      alert('Migration failed. Check console for details.');
    } finally {
      setMigrating(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!can(PERMISSIONS.OVERTIME_DELETE)) return;
    if (!confirm('WARNING: This will PERMANENTLY delete ALL overtime requests. This action cannot be undone. Continue?')) return;

    setMigrating(true);
    try {
      const deletedCount = await deleteAllOvertimeRequests();
      alert(`Deleted ${deletedCount} overtime requests. Check console for details.`);
      await loadData();
    } catch (error) {
      console.error('Deletion error:', error);
      alert('Deletion failed. Check console for details.');
    } finally {
      setMigrating(false);
    }
  };

  const applyBulkEdit = () => {
    const updatedEntries = { ...dailyEntries };
    let appliedCount = 0;

    cycleDates.forEach(date => {
      const entry = updatedEntries[date] || { startTime: '', finishTime: '', breakMinutes: 30, purpose: '' };
      if (bulkStartTime) {
        entry.startTime = bulkStartTime;
        appliedCount++;
      }
      if (bulkFinishTime) {
        entry.finishTime = bulkFinishTime;
        appliedCount++;
      }
      if (bulkBreakTime) {
        entry.breakMinutes = parseInt(bulkBreakTime);
        appliedCount++;
      }
      updatedEntries[date] = entry;
    });

    setDailyEntries(updatedEntries);
    alert(`Bulk changes applied to ${appliedCount} entries.`);
  };

  const handleCreateBiometricOvertime = async () => {
    const selectedRecords = biometricData.filter(r => r.selected);
    if (selectedRecords.length === 0) {
      alert('Please select at least one record to create overtime requests.');
      return;
    }

    if (!confirm(`Create ${selectedRecords.length} overtime request(s)?`)) return;

    setBulkSubmitting(true);
    try {
      for (const record of selectedRecords) {
        await createOvertimeRequest({
          employeeId: record.employeeId,
          date: record.date,
          startTime: '19:00',
          endTime: record.finishTime,
          hours: record.overtimeHours,
          reason: 'Biometric overtime',
          status: 'pending',
          requestedDate: new Date(),
        });
      }

      alert('Overtime requests created successfully!');
      setBiometricData([]);
      await loadData();
    } catch (error) {
      console.error('Error creating overtime requests:', error);
      alert('Failed to create overtime requests. Please try again.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  const generateOTForm = () => {
    const employee = employees.find(e => e.id === selectedEmployeeId);
    if (!employee) {
      alert('Please select an employee first.');
      return;
    }

    const doc = new jsPDF('p', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header
    doc.setFontSize(16);
    doc.text('OVERTIME FORM', pageWidth / 2, 15, { align: 'center' });

    // Employee details
    doc.setFontSize(10);
    doc.text(`Name: ${employee.fullName}`, 20, 30);
    doc.text(`ID: ${employee.employeeId}`, 20, 38);
    doc.text(`Department: ${employee.department || 'N/A'}`, 20, 46);
    doc.text(`Period: ${payrollCycle.startFormatted} to ${payrollCycle.endFormatted}`, 20, 54);

    // Table headers
    const tableData = cycleDates.map(date => {
      const entry = dailyEntries[date] || { startTime: '', finishTime: '', breakMinutes: 30, purpose: '' };
      const hours = calculateOvertime(entry.startTime, entry.finishTime, entry.breakMinutes.toString());
      return [
formatDate(new Date(date)),
        entry.startTime,
        entry.finishTime,
        entry.breakMinutes,
        hours > 0 ? hours.toFixed(2) : '',
        entry.purpose
      ];
    });

    autoTable(doc, {
      startY: 65,
      head: [['Date', 'Start Time', 'Finish Time', 'Break (min)', 'Total OT (hrs)', 'Purpose']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [59, 130, 246], fontSize: 8 },
      styles: { fontSize: 7, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 25 },
        2: { cellWidth: 25 },
        3: { cellWidth: 25 },
        4: { cellWidth: 25 },
        5: { cellWidth: 35 }
      }
    });

    // Signature section
    const finalY = (doc as any).lastAutoTable.finalY + 20;
    doc.setFontSize(10);
    doc.text('______________________', 30, finalY);
    doc.text('Employee Signature', 30, finalY + 8);
    doc.text('______________________', 120, finalY);
    doc.text('Date', 120, finalY + 8);

    doc.text('______________________', 30, finalY + 25);
    doc.text('Supervisor Signature', 30, finalY + 33);
    doc.text('______________________', 120, finalY + 25);
    doc.text('Date', 120, finalY + 33);

    doc.save(`OT_Form_${employee.employeeId}_${payrollCycle.startFormatted}.pdf`);
  };

  const exportSummaryToPDF = () => {
    const doc = new jsPDF('l', 'mm', 'a4');

    doc.setFontSize(14);
    doc.text(`Overtime Summary - ${payrollCycle.startFormatted} to ${payrollCycle.endFormatted}`, 14, 15);

    const headers = ['Employee', 'ID', ...cycleDates.map(d => formatDate(new Date(d))), 'Total'];
    const body = employees.map(employee => {
      const employeeRequests = overtimeRequests.filter(r => r.employeeId === employee.id);
      let totalHours = 0;
      const dateHours = cycleDates.map(date => {
        const request = employeeRequests.find(r => {
          const reqDate = new Date(r.date).toISOString().split('T')[0];
          return reqDate === date;
        });
        const hours = request?.hours || 0;
        totalHours += hours;
        return hours > 0 ? hours.toFixed(2) : '-';
      });

      return [employee.fullName, employee.employeeId, ...dateHours, totalHours.toFixed(2)];
    });

    autoTable(doc, {
      startY: 25,
      head: [headers],
      body,
      theme: 'grid',
      headStyles: { fillColor: [59, 130, 246], fontSize: 6 },
      styles: { fontSize: 5, cellPadding: 1 },
      columnStyles: { 0: { cellWidth: 25 }, 1: { cellWidth: 12 } }
    });

    doc.save(`OT_Summary_${payrollCycle.startFormatted}.pdf`);
  };

  const exportSummaryToExcel = () => {
    const headers = ['Employee', 'ID', ...cycleDates.map(d => formatDate(new Date(d))), 'Total'];
    const body = employees.map(employee => {
      const employeeRequests = overtimeRequests.filter(r => r.employeeId === employee.id);
      let totalHours = 0;
      const dateHours = cycleDates.map(date => {
        const request = employeeRequests.find(r => {
          const reqDate = new Date(r.date).toISOString().split('T')[0];
          return reqDate === date;
        });
        const hours = request?.hours || 0;
        totalHours += hours;
        return hours > 0 ? hours.toFixed(2) : '-';
      });

      return [employee.fullName, employee.employeeId, ...dateHours, totalHours.toFixed(2)];
    });

    const csvContent = [headers, ...body].map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `OT_Summary_${payrollCycle.startFormatted}.csv`;
    link.click();
  };

  const statusColors = {
    pending: 'bg-yellow-100 text-yellow-800',
    approved: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
    completed: 'bg-blue-100 text-blue-800',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  // Prepare data for export
  const exportData = generateOvertimeReport(overtimeRequests);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-secondary-900">Overtime Management</h1>
          <p className="text-secondary-600 mt-1">Track and approve overtime requests</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <ExportButton
            data={exportData}
            filename={`overtime-${new Date().toISOString().split('T')[0]}`}
            title="Overtime Report"
          />
          {activeTab === 'manual' && can(PERMISSIONS.OVERTIME_REQUEST) && (
            <Button onClick={toggleRequestForm} className="sm:w-auto w-full">
              <Plus className="w-5 h-5 mr-2" />
              Request Overtime
            </Button>
          )}
          {activeTab === 'manual' && can(PERMISSIONS.OVERTIME_APPROVE) && (
            <Button variant="secondary" onClick={() => setShowSummary(!showSummary)} className="sm:w-auto w-full">
              <Download className="w-5 h-5 mr-2" />
              Monthly Summary
            </Button>
          )}
        </div>
        {can(PERMISSIONS.OVERTIME_DELETE) && (
          <div className="flex gap-2 sm:w-auto w-full">
            <Button variant="danger" onClick={handleFixEmployeeIds} disabled={migrating} className="flex-1">
              {migrating ? 'Fixing...' : 'Fix Employee IDs'}
            </Button>
            <Button variant="danger" onClick={handleDeleteAll} disabled={migrating} className="flex-1">
              {migrating ? 'Deleting...' : 'Delete All'}
            </Button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-secondary-200 overflow-x-auto">
        <button
          onClick={() => setActiveTab('manual')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'manual'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-secondary-600 hover:text-secondary-900'
          }`}
        >
          Manual Overtime
        </button>
        <button
          onClick={() => setActiveTab('biometric')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'biometric'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-secondary-600 hover:text-secondary-900'
          }`}
        >
          Biometric Overtime
        </button>
        <button
          onClick={() => setActiveTab('individual')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'individual'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-secondary-600 hover:text-secondary-900'
          }`}
        >
          Individual OT
        </button>
      </div>

      {activeTab === 'manual' && showRequestForm && (
        <Card>
          <CardContent className="p-4">
            <div className="mb-4 p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Payroll Cycle:</strong> {payrollCycle.startFormatted} to {payrollCycle.endFormatted}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              {can(PERMISSIONS.OVERTIME_APPROVE) && (
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-1">Employee</label>
                  <select
                    value={selectedEmployeeId}
                    onChange={(e) => setSelectedEmployeeId(e.target.value)}
                    className="w-full px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">Select Employee</option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id}>{emp.fullName} ({emp.employeeId})</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Request Type</label>
                <select
                  value={newRequestType}
                  onChange={(e) => setNewRequestType(e.target.value as 'planned' | 'emergency' | 'public_holiday')}
                  className="w-full px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="planned">Planned</option>
                  <option value="emergency">Emergency</option>
                  <option value="public_holiday">Public Holiday</option>
                </select>
              </div>
            </div>

            {/* Bulk Edit Section */}
            <div className="mb-4 p-3 bg-secondary-50 rounded-lg">
              <p className="text-sm font-medium text-secondary-700 mb-2">Bulk Edit (apply to all dates)</p>
              <div className="flex flex-wrap gap-4">
                <div>
                  <label className="block text-xs text-secondary-600 mb-1">Start Time</label>
                  <input
                    type="text"
                    placeholder="HH:MM"
                    value={bulkStartTime}
                    onChange={(e) => setBulkStartTime(e.target.value)}
                    className="px-3 py-1 border border-secondary-300 rounded text-sm w-24"
                    maxLength={5}
                  />
                </div>
                <div>
                  <label className="block text-xs text-secondary-600 mb-1">Finish Time</label>
                  <input
                    type="text"
                    placeholder="HH:MM"
                    value={bulkFinishTime}
                    onChange={(e) => setBulkFinishTime(e.target.value)}
                    className="px-3 py-1 border border-secondary-300 rounded text-sm w-24"
                    maxLength={5}
                  />
                </div>
                <div>
                  <label className="block text-xs text-secondary-600 mb-1">Break (min)</label>
                  <input
                    type="number"
                    value={bulkBreakTime}
                    onChange={(e) => setBulkBreakTime(e.target.value)}
                    className="px-3 py-1 border border-secondary-300 rounded text-sm w-20"
                  />
                </div>
                <button
                  onClick={applyBulkEdit}
                  className="px-3 py-1 bg-primary-600 text-white rounded text-sm hover:bg-primary-700"
                >
                  Apply
                </button>
              </div>
            </div>

            {/* Daily Entry Table */}
            <div className="overflow-x-auto max-h-96 overflow-y-auto border border-secondary-300 rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-secondary-50 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left">Date</th>
                    <th className="px-3 py-2 text-left">Start</th>
                    <th className="px-3 py-2 text-left">Finish</th>
                    <th className="px-3 py-2 text-left">Break (min)</th>
                    <th className="px-3 py-2 text-left">Hours</th>
                    <th className="px-3 py-2 text-left">Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  {cycleDates.map(date => {
                    const entry = dailyEntries[date] || { startTime: '', finishTime: '', breakMinutes: 30, purpose: '' };
                    const hours = calculateOvertime(entry.startTime, entry.finishTime, entry.breakMinutes.toString());
                    return (
                      <tr key={date} className="border-t border-secondary-200">
                        <td className="px-3 py-2 whitespace-nowrap">
                          {formatDate(new Date(date))}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            placeholder="HH:MM"
                            value={entry.startTime}
                            onChange={(e) => handleEntryChange(date, 'startTime', e.target.value)}
                            className="w-full px-2 py-1 border border-secondary-300 rounded"
                            maxLength={5}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            placeholder="HH:MM"
                            value={entry.finishTime}
                            onChange={(e) => handleEntryChange(date, 'finishTime', e.target.value)}
                            className="w-full px-2 py-1 border border-secondary-300 rounded"
                            maxLength={5}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            value={entry.breakMinutes}
                            onChange={(e) => handleEntryChange(date, 'breakMinutes', parseInt(e.target.value))}
                            className="w-full px-2 py-1 border border-secondary-300 rounded w-16"
                          />
                        </td>
                        <td className="px-3 py-2 font-medium">{hours.toFixed(2)}</td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={entry.purpose}
                            onChange={(e) => handleEntryChange(date, 'purpose', e.target.value)}
                            className="w-full px-2 py-1 border border-secondary-300 rounded"
                            placeholder="Purpose"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {overtimeErrors.length > 0 && (
              <div className="mt-4 space-y-2 text-sm text-red-600">
                {overtimeErrors.map((error, index) => (
                  <p key={index}>{error}</p>
                ))}
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              <Button onClick={handleOvertimeSubmit} loading={submittingOvertime}>
                Save Overtime Entries
              </Button>
              {can(PERMISSIONS.OVERTIME_APPROVE) && (
                <Button variant="secondary" onClick={generateOTForm}>
                  <Printer className="w-4 h-4 mr-2" />
                  Print OT Form
                </Button>
              )}
              <Button variant="secondary" onClick={toggleRequestForm}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Monthly Summary */}
      {activeTab === 'manual' && showSummary && can(PERMISSIONS.OVERTIME_APPROVE) && (
        <Card>
          <CardContent className="p-4">
            <div className="mb-4 p-3 bg-blue-50 rounded-lg flex justify-between items-center">
              <p className="text-sm text-blue-800">
                <strong>Payroll Cycle:</strong> {payrollCycle.startFormatted} to {payrollCycle.endFormatted}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={exportSummaryToPDF}>
                  <Download className="w-4 h-4 mr-2" />
                  PDF
                </Button>
                <Button variant="secondary" size="sm" onClick={exportSummaryToExcel}>
                  <Download className="w-4 h-4 mr-2" />
                  Excel
                </Button>
              </div>
            </div>
            <div className="overflow-x-auto max-h-96 overflow-y-auto border border-secondary-300 rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-secondary-50 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left">Employee</th>
                    {cycleDates.map(date => (
                      <th key={date} className="px-2 py-2 text-center text-xs">
                        {formatDate(new Date(date))}
                      </th>
                    ))}
                    <th className="px-3 py-2 text-center">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map(employee => {
                    const employeeRequests = overtimeRequests.filter(r => r.employeeId === employee.id);
                    let totalHours = 0;

                    return (
                      <tr key={employee.id} className="border-t border-secondary-200">
                        <td className="px-3 py-2 whitespace-nowrap font-medium">
                          {employee.fullName}
                          <span className="text-xs text-secondary-500 block">{employee.employeeId}</span>
                        </td>
                        {cycleDates.map(date => {
                          const request = employeeRequests.find(r => {
                            const reqDate = new Date(r.date).toISOString().split('T')[0];
                            return reqDate === date;
                          });
                          const hours = request?.hours || 0;
                          totalHours += hours;
                          return (
                            <td key={date} className="px-2 py-2 text-center">
                              {hours > 0 ? hours.toFixed(2) : '-'}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-center font-bold">{totalHours.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Cards */}
      {activeTab === 'manual' && summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-secondary-600">Total Requests</p>
                  <p className="text-2xl font-bold text-secondary-900">{summary.totalRequests}</p>
                </div>
                <div className="p-2 bg-secondary-100 rounded-lg">
                  <Clock className="w-5 h-5 text-secondary-600" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-secondary-600">Total Hours</p>
                  <p className="text-2xl font-bold text-primary-600">{summary.totalHours.toFixed(2)}</p>
                  <p className="text-xs text-secondary-500">hours</p>
                </div>
                <div className="p-2 bg-primary-100 rounded-lg">
                  <Clock className="w-5 h-5 text-primary-600" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-secondary-600">Approved</p>
                  <p className="text-2xl font-bold text-green-600">{summary.approvedHours.toFixed(2)}</p>
                  <p className="text-xs text-secondary-500">hours</p>
                </div>
                <div className="p-2 bg-green-100 rounded-lg">
                  <Check className="w-5 h-5 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-secondary-600">Pending</p>
                  <p className="text-2xl font-bold text-yellow-600">{summary.pendingHours.toFixed(2)}</p>
                  <p className="text-xs text-secondary-500">hours</p>
                </div>
                <div className="p-2 bg-yellow-100 rounded-lg">
                  <Clock className="w-5 h-5 text-yellow-600" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-secondary-600">Completed</p>
                  <p className="text-2xl font-bold text-blue-600">{summary.completedHours.toFixed(2)}</p>
                  <p className="text-xs text-secondary-500">hours</p>
                </div>
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Check className="w-5 h-5 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Biometric Overtime Section */}
      {activeTab === 'biometric' && (
        <Card>
          <CardContent className="p-4">
            <div className="mb-4">
              <h3 className="text-lg font-semibold text-secondary-900 mb-2">Overtime from Attendance History</h3>
              <p className="text-sm text-secondary-600 mb-4">
                Overtime calculated from attendance check-out times after 19:00.
              </p>

              {/* Month/Year Selector */}
              <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                <div className="flex flex-wrap gap-3 items-center">
                  <div>
                    <label className="block text-xs text-secondary-600 mb-1">Month</label>
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                      className="px-3 py-1 border border-secondary-300 rounded text-sm"
                    >
                      <option value={0}>January</option>
                      <option value={1}>February</option>
                      <option value={2}>March</option>
                      <option value={3}>April</option>
                      <option value={4}>May</option>
                      <option value={5}>June</option>
                      <option value={6}>July</option>
                      <option value={7}>August</option>
                      <option value={8}>September</option>
                      <option value={9}>October</option>
                      <option value={10}>November</option>
                      <option value={11}>December</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-secondary-600 mb-1">Year</label>
                    <select
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                      className="px-3 py-1 border border-secondary-300 rounded text-sm"
                    >
                      {[2025, 2026, 2027, 2028].map(year => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs text-secondary-600 mb-1">Search Employee</label>
                    <input
                      type="text"
                      placeholder="Name or ID..."
                      value={biometricSearchTerm}
                      onChange={(e) => setBiometricSearchTerm(e.target.value)}
                      className="w-full px-3 py-1 border border-secondary-300 rounded text-sm"
                    />
                  </div>
                  <div className="text-xs text-secondary-600">
                    <strong>Payroll Cycle:</strong> {getPayrollCycleDates(selectedMonth, selectedYear).startFormatted} to {getPayrollCycleDates(selectedMonth, selectedYear).endFormatted}
                  </div>
                </div>
              </div>

              {/* Calendar View for Superadmin - Shows all employees */}
              {can(PERMISSIONS.OVERTIME_APPROVE) && (
                <div className="mb-4 overflow-x-auto border border-secondary-300 rounded-lg">
                  <table className="w-full text-xs">
                    <thead className="bg-secondary-50 sticky top-0">
                      <tr>
                        <th className="px-2 py-2 text-left font-medium sticky left-0 bg-secondary-50">Employee</th>
                        {(() => {
                          const payrollCycle = getPayrollCycleDates(selectedMonth, selectedYear);
                          const dates = [];
                          const current = new Date(payrollCycle.start);
                          const end = new Date(payrollCycle.end);
                          while (current <= end) {
                            dates.push(new Date(current));
                            current.setUTCDate(current.getUTCDate() + 1);
                          }
                          return dates.map((date, idx) => (
                            <th key={idx} className="px-1 py-2 text-center font-medium min-w-[35px]">
                              <div>{date.getUTCDate()}</div>
                              <div className="text-[10px] text-secondary-500">{formatDate(date).split('/')[1]}</div>
                            </th>
                          ));
                        })()}
                        <th className="px-2 py-2 text-center font-bold bg-primary-100">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employees
                        .filter(employee => {
                          if (!biometricSearchTerm) return true;
                          const searchLower = biometricSearchTerm.toLowerCase();
                          return (
                            employee.fullName.toLowerCase().includes(searchLower) ||
                            employee.employeeId.toLowerCase().includes(searchLower)
                          );
                        })
                        .map(employee => {
                        const payrollCycle = getPayrollCycleDates(selectedMonth, selectedYear);
                        const dates = [];
                        const current = new Date(payrollCycle.start);
                        const end = new Date(payrollCycle.end);
                        while (current <= end) {
                          dates.push(new Date(current));
                          current.setUTCDate(current.getUTCDate() + 1);
                        }

                        const employeeRecords = biometricData.filter(r => r.employeeId === employee.employeeId);
                        let totalHours = 0;

                        return (
                          <tr key={employee.id} className="border-t border-secondary-200">
                            <td className="px-2 py-1 whitespace-nowrap font-medium sticky left-0 bg-white">
                              <div className="text-xs font-semibold">{employee.fullName}</div>
                              <div className="text-[10px] text-secondary-500">{employee.employeeId}</div>
                            </td>
                            {dates.map((date, idx) => {
                              const dateStr = date.toISOString().split('T')[0];
                              const record = employeeRecords.find(r => {
                                const recordDate = new Date(r.date).toISOString().split('T')[0];
                                return recordDate === dateStr;
                              });
                              const hours = record?.overtimeHours || 0;
                              totalHours += hours;
                              return (
                                <td key={idx} className="px-1 py-1 text-center">
                                  {hours > 0 ? (
                                    <span className="inline-block bg-primary-100 text-primary-700 px-1 rounded text-[10px] font-medium">
                                      {hours.toFixed(1)}
                                    </span>
                                  ) : (
                                    <span className="text-secondary-300">-</span>
                                  )}
                                </td>
                              );
                            })}
                            <td className="px-2 py-1 text-center font-bold bg-primary-50">
                              {totalHours.toFixed(1)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Calendar View for Individual Employee - Shows only their own data */}
              {!can(PERMISSIONS.OVERTIME_APPROVE) && user?.employeeId && (
                <div className="mb-4 overflow-x-auto border border-secondary-300 rounded-lg">
                  <div className="p-3 bg-green-50 rounded-lg mb-3">
                    <p className="text-sm font-medium text-green-800">
                      Your Overtime Summary for {getPayrollCycleDates(selectedMonth, selectedYear).startFormatted} to {getPayrollCycleDates(selectedMonth, selectedYear).endFormatted}
                    </p>
                  </div>
                  <table className="w-full text-sm">
                    <thead className="bg-secondary-50">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Date</th>
                        <th className="px-3 py-2 text-center font-medium">Check-in</th>
                        <th className="px-3 py-2 text-center font-medium">Check-out</th>
                        <th className="px-3 py-2 text-center font-medium bg-primary-100">Overtime Hours</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const employeeRecords = biometricData.filter(r => {
                          // Try exact match first
                          if (r.employeeId === user.employeeId) return true;
                          // Try matching with the employee's Firebase document ID
                          const employee = employees.find(e => e.id === user?.id);
                          if (employee && r.employeeId === employee.employeeId) return true;
                          return false;
                        });
                        
                        // Sort records by date
                        employeeRecords.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                        
                        // Deduplicate records by date (keep the first one)
                        const uniqueRecords = employeeRecords.filter((record, index, self) =>
                          index === self.findIndex(r => new Date(r.date).toDateString() === new Date(record.date).toDateString())
                        );
                        
                        let totalHours = uniqueRecords.reduce((sum, r) => sum + (r.overtimeHours || 0), 0);

                        return uniqueRecords.map((record, idx) => {
                          const hours = record.overtimeHours || 0;
                          const date = new Date(record.date);

                          return (
                            <tr key={idx} className="border-t border-secondary-200">
                              <td className="px-3 py-2 whitespace-nowrap">
                                {formatDate(date)}
                              </td>
                              <td className="px-3 py-2 text-center">
                                {record.checkInTime ? new Date(record.checkInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) : '-'}
                              </td>
                              <td className="px-3 py-2 text-center">
                                {record?.finishTime || '-'}
                              </td>
                              <td className="px-3 py-2 text-center font-medium bg-primary-50">
                                {hours > 0 ? (
                                  <span className="text-primary-700 font-bold">{hours.toFixed(2)}</span>
                                ) : (
                                  <span className="text-secondary-300">-</span>
                                )}
                              </td>
                            </tr>
                          );
                        }).concat(
                          <tr key="total" className="border-t-2 border-secondary-400 bg-primary-100 font-bold">
                            <td className="px-3 py-2 whitespace-nowrap" colSpan={3}>
                              Total Overtime Hours
                            </td>
                            <td className="px-3 py-2 text-center font-bold text-primary-700 bg-primary-50">
                              {totalHours.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              )}
              {biometricData.length > 0 && can(PERMISSIONS.OVERTIME_APPROVE) && (
                <div className="flex gap-2 flex-wrap">
                  <Button variant="secondary" onClick={() => setBiometricData(biometricData.map(r => ({ ...r, selected: true })))}>
                    Select All
                  </Button>
                  <Button variant="secondary" onClick={() => setBiometricData(biometricData.map(r => ({ ...r, selected: false })))}>
                    Clear Selection
                  </Button>
                  <Button onClick={handleCreateBiometricOvertime} loading={bulkSubmitting}>
                    <Check className="w-5 h-5 mr-2" />
                    Create Overtime Requests ({biometricData.filter(r => r.selected).length})
                  </Button>
                </div>
              )}
            </div>

            {biometricData.length === 0 ? (
              <div className="text-center py-8 text-secondary-500">
                <Clock className="w-12 h-12 mx-auto mb-3 text-secondary-300" />
                <p>No overtime records found in attendance history.</p>
                <p className="text-sm mt-1">Overtime is calculated from check-out times after 19:00.</p>
              </div>
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="sm:hidden space-y-4 p-4">
                  {biometricData.map((record) => (
                    <div key={record.id} className="bg-white rounded-lg shadow-md p-4 border border-secondary-200">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-2">
                          {can(PERMISSIONS.OVERTIME_APPROVE) && (
                            <input
                              type="checkbox"
                              checked={record.selected}
                              onChange={(e) => {
                                const selected = e.target.checked;
                                setBiometricData(prev => {
                                  const updated = [...prev];
                                  const recordIndex = updated.findIndex(r => r.id === record.id);
                                  if (recordIndex !== -1) {
                                    updated[recordIndex].selected = selected;
                                  }
                                  return updated;
                                });
                              }}
                              className="rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                            />
                          )}
                          <span className="font-bold text-secondary-900 text-sm">
                            {formatDate(new Date(record.date))}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-primary-600 bg-primary-50 px-2 py-1 rounded">
                          {record.overtimeHours}h
                        </span>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-secondary-600">Employee ID:</span>
                          <span className="text-secondary-900 font-medium">{record.employeeId}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-secondary-600">Name:</span>
                          <span className="text-secondary-900 font-medium">{record.employeeName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-secondary-600">Check-in:</span>
                          <span className="text-secondary-900">{record.checkInTime ? new Date(record.checkInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) : 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-secondary-600">Check-out:</span>
                          <span className="text-secondary-900">{record.finishTime}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto border border-secondary-300 rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-secondary-50">
                      <tr>
                        {can(PERMISSIONS.OVERTIME_APPROVE) && (
                          <th className="px-4 py-3 text-left">
                            <input
                              type="checkbox"
                              checked={biometricData.every(r => r.selected)}
                              onChange={(e) => {
                                const selected = e.target.checked;
                                setBiometricData(prev => prev.map(r => ({ ...r, selected })));
                              }}
                              className="rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                            />
                          </th>
                        )}
                        <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">Employee ID</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">Name</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">Date</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">Check-in</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">Check-out</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">Overtime Hours</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-secondary-200">
                      {biometricData.map((record) => (
                        <tr key={record.id} className="hover:bg-secondary-50">
                          {can(PERMISSIONS.OVERTIME_APPROVE) && (
                            <td className="px-4 py-4 whitespace-nowrap">
                              <input
                                type="checkbox"
                                checked={record.selected}
                                onChange={(e) => {
                                  const selected = e.target.checked;
                                  setBiometricData(prev => {
                                    const updated = [...prev];
                                    const recordIndex = updated.findIndex(r => r.id === record.id);
                                    if (recordIndex !== -1) {
                                      updated[recordIndex].selected = selected;
                                    }
                                    return updated;
                                  });
                                }}
                                className="rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                              />
                            </td>
                          )}
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                            {record.employeeId}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                            {record.employeeName}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                            {formatDate(new Date(record.date))}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                            {record.checkInTime ? new Date(record.checkInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) : 'N/A'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                            {record.finishTime}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-primary-600">
                            {record.overtimeHours}h
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Individual OT Section */}
      {activeTab === 'individual' && (
        <Card>
          <CardContent className="p-4">
            <div className="mb-4">
              <h3 className="text-lg font-semibold mb-4">Individual Overtime</h3>
              <div className="flex flex-col sm:flex-row gap-4">
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-1">Month</label>
                  <select
                    value={individualOTMonth}
                    onChange={(e) => setIndividualOTMonth(parseInt(e.target.value))}
                    className="px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i} value={i}>
                        {new Date(0, i).toLocaleString('default', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-1">Year</label>
                  <select
                    value={individualOTYear}
                    onChange={(e) => setIndividualOTYear(parseInt(e.target.value))}
                    className="px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    {Array.from({ length: 5 }, (_, i) => (
                      <option key={i} value={new Date().getFullYear() - i}>
                        {new Date().getFullYear() - i}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-secondary-700 mb-1">Employee</label>
                  <input
                    type="text"
                    placeholder="Search employee name..."
                    value={individualOTSearchTerm}
                    onChange={(e) => setIndividualOTSearchTerm(e.target.value)}
                    className="px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 w-full mb-2"
                  />
                  <select
                    value={individualOTEmployeeId}
                    onChange={(e) => setIndividualOTEmployeeId(e.target.value)}
                    className="px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 w-full"
                  >
                    <option value="">Select Employee</option>
                    {employees
                      .filter(emp => 
                        emp.fullName.toLowerCase().includes(individualOTSearchTerm.toLowerCase()) ||
                        (emp.employeeId && emp.employeeId.toLowerCase().includes(individualOTSearchTerm.toLowerCase()))
                      )
                      .map(emp => (
                        <option key={emp.id} value={emp.employeeId || emp.id}>
                          {emp.fullName} ({emp.employeeId || emp.id})
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>

            {individualOTEmployeeId && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-secondary-50">
                    <tr>
                      <th className="px-4 py-2 text-left">Date</th>
                      <th className="px-4 py-2 text-left">Check In</th>
                      <th className="px-4 py-2 text-left">Check Out</th>
                      <th className="px-4 py-2 text-left">Break</th>
                      <th className="px-4 py-2 text-left">Overtime Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const payrollCycle = getPayrollCycleDates(individualOTMonth, individualOTYear);
                      const employeeRecords = biometricData.filter(r => {
                        if (r.employeeId !== individualOTEmployeeId) return false;
                        const recordDate = r.date instanceof Date ? r.date : new Date(r.date);
                        const recordDateStr = recordDate.toISOString().split('T')[0];
                        const startDateStr = payrollCycle.start.toISOString().split('T')[0];
                        const endDateStr = payrollCycle.end.toISOString().split('T')[0];
                        return recordDateStr >= startDateStr && recordDateStr <= endDateStr;
                      });
                      
                      if (employeeRecords.length === 0) {
                        return (
                          <tr>
                            <td colSpan={5} className="px-4 py-8 text-center text-secondary-500">
                              No overtime records found for this employee in the selected month
                            </td>
                          </tr>
                        );
                      }

                      const totalHours = employeeRecords.reduce((sum: number, r: any) => sum + (r.overtimeHours || 0), 0);

                      return employeeRecords.map((record, idx) => (
                        <tr key={idx} className="border-t border-secondary-200">
                          <td className="px-4 py-2 whitespace-nowrap">
                            {formatDate(record.date)}
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap">
                            {record.checkInTime ? new Date(record.checkInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) : 'N/A'}
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap">
                            {record.finishTime}
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap text-secondary-600">
                            {record.overtimeHours > 0 ? '30 min' : '-'}
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap font-medium text-primary-600">
                            {record.overtimeHours}h
                          </td>
                        </tr>
                      )).concat(
                        <tr key="total" className="border-t-2 border-secondary-300 bg-secondary-50 font-semibold">
                          <td className="px-4 py-2" colSpan={4}>Total</td>
                          <td className="px-4 py-2 text-primary-600">{totalHours.toFixed(2)}h</td>
                        </tr>
                      );
                    })()}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      {activeTab === 'manual' && (
        <Card>
          <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex gap-4">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="completed">Completed</option>
              </select>
              {can(PERMISSIONS.OVERTIME_APPROVE) && filteredRequests.some(r => r.status === 'pending') && (
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={handleSelectAll}>
                    Select All
                  </Button>
                  <Button onClick={handleBulkApprove} loading={bulkSubmitting} disabled={selectedRequests.size === 0}>
                    <Check className="w-4 h-4 mr-2" />
                    Approve ({selectedRequests.size})
                  </Button>
                  <Button variant="secondary" onClick={handleBulkReject} loading={bulkSubmitting} disabled={selectedRequests.size === 0}>
                    <X className="w-4 h-4 mr-2" />
                    Reject ({selectedRequests.size})
                  </Button>
                </div>
              )}
              {can(PERMISSIONS.OVERTIME_DELETE) && selectedRequests.size > 0 && (
                <Button variant="danger" onClick={handleBulkDelete} loading={bulkSubmitting}>
                  <X className="w-4 h-4 mr-2" />
                  Delete ({selectedRequests.size})
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="secondary">
                <Filter className="w-5 h-5 mr-2" />
                More Filters
              </Button>
              <Button variant="secondary">
                <Download className="w-5 h-5 mr-2" />
                Export
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      )}

      {/* Overtime Requests */}
      {activeTab === 'manual' && (
        <Card>
        {/* Mobile Cards */}
        <div className="sm:hidden space-y-4 p-4">
          {filteredRequests.map((request, index) => (
            <motion.div
              key={request.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: index * 0.05 }}
              className="p-4"
            >
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-secondary-400" />
                  <span className="font-bold text-secondary-900 text-sm">
                    {formatDate(new Date(request.date))}
                  </span>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors[request.status]}`}>
                  {request.status}
                </span>
              </div>
              <div className="space-y-2 text-sm mb-4">
                <div className="flex justify-between">
                  <span className="text-secondary-600">Time:</span>
                  <span className="font-medium">{request.startTime} - {request.endTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary-600">Hours:</span>
                  <span className="font-medium">{request.hours}h</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary-600">Requested:</span>
                  <span className="font-medium">{formatDate(new Date(request.requestedDate))}</span>
                </div>
                <div className="text-secondary-600">
                  <span className="font-medium">Reason:</span> {request.reason}
                </div>
              </div>
              <div className="flex justify-end space-x-2">
                <button className="px-3 py-2 bg-primary-600 text-white rounded-lg text-sm flex items-center gap-1">
                  <Eye className="w-4 h-4" />
                  View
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
                {(can(PERMISSIONS.OVERTIME_APPROVE) && filteredRequests.some(r => r.status === 'pending')) || can(PERMISSIONS.OVERTIME_DELETE) && (
                  <th className="px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={selectedRequests.size === (can(PERMISSIONS.OVERTIME_DELETE) ? filteredRequests.length : filteredRequests.filter(r => r.status === 'pending').length) && (can(PERMISSIONS.OVERTIME_DELETE) ? filteredRequests.length : filteredRequests.filter(r => r.status === 'pending').length) > 0}
                      onChange={handleSelectAll}
                      className="rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                    />
                  </th>
                )}
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Employee
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Time
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Hours
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Reason
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Requested Date
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-secondary-600 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-secondary-200">
              {filteredRequests.map((request, index) => (
                <motion.tr
                  key={request.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.05 }}
                  className="hover:bg-secondary-50"
                >
                  {(can(PERMISSIONS.OVERTIME_APPROVE) && filteredRequests.some(r => r.status === 'pending')) || can(PERMISSIONS.OVERTIME_DELETE) && (
                    <td className="px-4 py-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={selectedRequests.has(request.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedRequests(prev => new Set([...prev, request.id]));
                          } else {
                            setSelectedRequests(prev => {
                              const newSet = new Set(prev);
                              newSet.delete(request.id);
                              return newSet;
                            });
                          }
                        }}
                        className="rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                      />
                    </td>
                  )}
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                    {employees.find(e => e.id === request.employeeId)?.fullName || request.employeeId}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <Calendar className="w-4 h-4 text-secondary-400 mr-2" />
                      <span className="text-sm text-secondary-900">
                        {formatDate(new Date(request.date))}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                    {request.startTime} - {request.endTime}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-secondary-900">{request.hours}h</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-600 max-w-xs truncate">
                    {request.reason}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${statusColors[request.status]}`}>
                      {request.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-600">
                    {formatDate(new Date(request.requestedDate))}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end space-x-2">
                      <button className="text-primary-600 hover:text-primary-900">
                        <Eye className="w-5 h-5" />
                      </button>
                      {request.status === 'pending' && can(PERMISSIONS.OVERTIME_APPROVE) && (
                        <>
                          <button className="text-green-600 hover:text-green-900">
                            <Check className="w-5 h-5" />
                          </button>
                          {can(PERMISSIONS.OVERTIME_REJECT) && (
                            <button className="text-red-600 hover:text-red-900">
                              <X className="w-5 h-5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>

          {filteredRequests.length === 0 && (
            <div className="text-center py-12">
              <Clock className="w-12 h-12 text-secondary-400 mx-auto mb-4" />
              <p className="text-secondary-600">No overtime requests found</p>
            </div>
          )}
        </div>
      </Card>
      )}
    </div>
  );
};
