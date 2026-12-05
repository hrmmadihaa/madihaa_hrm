import React, { useState, useEffect } from 'react';
import { Button } from '../components/ui/Button';
import { Printer, Download, Search, Save } from 'lucide-react';
import { getEmployees } from '../lib/employees';
import { getLeaveRequests } from '../lib/leave';
import { collection, addDoc, query, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatDate } from '../lib/dateUtils';

interface ProbationExtensionLetterProps {
  readOnlyData?: any;
}

export const ProbationExtensionLetter: React.FC<ProbationExtensionLetterProps> = ({ readOnlyData }) => {
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [joinDate, setJoinDate] = useState('');
  const [probationEndDate, setProbationEndDate] = useState('');
  const [extensionEndDate, setExtensionEndDate] = useState('');
  const [showPreview, setShowPreview] = useState(!!readOnlyData);
  const [employees, setEmployees] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSignatory, setSelectedSignatory] = useState('operation-manager');
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [absencesCount, setAbsencesCount] = useState(0);
  const [sickLeavesCount, setSickLeavesCount] = useState(0);
  const [emergencyLeavesCount, setEmergencyLeavesCount] = useState(0);
  const [attendancePercentage, setAttendancePercentage] = useState(0);
  const [customSummary, setCustomSummary] = useState('');
  const [editingSummary, setEditingSummary] = useState(false);
  const [customReasoning, setCustomReasoning] = useState('');
  const [customDecision, setCustomDecision] = useState('');
  const [customNotice, setCustomNotice] = useState('');
  const [editingReasoning, setEditingReasoning] = useState(false);
  const [editingDecision, setEditingDecision] = useState(false);
  const [editingNotice, setEditingNotice] = useState(false);
  const [lateDaysCount, setLateDaysCount] = useState(0);

  const signatories = [
    { id: 'operation-manager', name: 'Abdul Rahman Gasim', title: 'Operation Manager' },
    { id: 'general-manager', name: 'Iqbal Mohamed', title: 'General Manager' },
    { id: 'office-manager', name: 'Hussain Mahir', title: 'Office Manager' }
  ];

  // Populate data from readOnlyData if provided
  useEffect(() => {
    if (readOnlyData) {
      const data = readOnlyData;
      setSelectedEmployee(data.employeeId || '');
      setJoinDate(data.joinDate || '');
      setProbationEndDate(data.probationEndDate || '');
      setExtensionEndDate(data.extensionEndDate || '');
      setAbsencesCount(data.absencesCount || 0);
      setSickLeavesCount(data.sickLeavesCount || 0);
      setEmergencyLeavesCount(data.emergencyLeavesCount || 0);
      setAttendancePercentage(data.attendancePercentage || 0);
      setLateDaysCount(data.lateDaysCount || 0);
      setSelectedSignatory(data.signatoryId || 'operation-manager');
      setCustomSummary(data.customSummary || '');
      setCustomReasoning(data.customReasoning || '');
      setCustomDecision(data.customDecision || '');
      setCustomNotice(data.customNotice || '');
    }
  }, [readOnlyData]);

  React.useEffect(() => {
    loadEmployees();
    loadLeaveRequests();
  }, []);

  const loadEmployees = async () => {
    const data = await getEmployees();
    setEmployees(data);
  };

  const loadLeaveRequests = async () => {
    const data = await getLeaveRequests();
    setLeaveRequests(data);
  };

  const loadPunctualityData = async (employeeId: string, joinDateStr: string) => {
    try {
      // Try multiple possible employee ID fields
      const attendanceQuery = query(collection(db, 'attendance'));
      const attendanceSnapshot = await getDocs(attendanceQuery);

      const joinDate = new Date(joinDateStr);
      joinDate.setHours(0, 0, 0, 0); // Set to start of day
      const probationEnd = new Date(joinDate);
      probationEnd.setMonth(probationEnd.getMonth() + 3);
      probationEnd.setHours(23, 59, 59, 999); // Set to end of day

      let lateCount = 0;
      let totalRecords = 0;
      let matchedRecords = 0;

      attendanceSnapshot.forEach(doc => {
        const data = doc.data();
        totalRecords++;

        // Match employee by multiple possible ID fields
        const recordEmployeeId = String(data.employeeId || data.userId || data.empId || data.staffId || '');

        if (recordEmployeeId !== employeeId) return;
        matchedRecords++;

        // Parse attendance date - try multiple possible date fields
        let attendanceDate: Date | null = null;
        if (data.date?.toDate) {
          attendanceDate = data.date.toDate();
        } else if (data.date instanceof Date) {
          attendanceDate = data.date;
        } else if (typeof data.date === 'string') {
          attendanceDate = new Date(data.date);
        } else if (data.attendanceDate?.toDate) {
          attendanceDate = data.attendanceDate.toDate();
        } else if (data.attendanceDate instanceof Date) {
          attendanceDate = data.attendanceDate;
        } else if (typeof data.attendanceDate === 'string') {
          attendanceDate = new Date(data.attendanceDate);
        } else if (data.createdAt?.toDate) {
          attendanceDate = data.createdAt.toDate();
        } else if (data.createdAt instanceof Date) {
          attendanceDate = data.createdAt;
        }

        if (!attendanceDate || isNaN(attendanceDate.getTime())) {
          console.log('Invalid attendance date for record:', doc.id, data.date);
          return;
        }

        attendanceDate.setHours(0, 0, 0, 0);

        // Only count late days within probation period
        if (attendanceDate >= joinDate && attendanceDate <= probationEnd) {
          const inTime = data.inTime || data.checkIn || data.clockIn || data.checkInTime || data.IN;

          if (inTime) {
            let timeString = '';
            
            // Handle different time formats
            if (typeof inTime === 'string') {
              timeString = inTime;
            } else if (inTime?.toDate) {
              // Firestore Timestamp
              const date = inTime.toDate();
              timeString = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
            } else if (inTime instanceof Date) {
              timeString = inTime.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
            } else {
              timeString = String(inTime);
            }

            const timeParts = timeString.split(':');
            const hours = parseInt(timeParts[0]);
            const minutes = parseInt(timeParts[1]) || 0;

            // Consider late if after 9:00 AM
            if (hours > 9 || (hours === 9 && minutes > 0)) {
              lateCount++;
              console.log('Late day found:', formatDate(attendanceDate), 'at', timeString, '(raw:', inTime, ')');
            }
          }
        }
      });

      setLateDaysCount(lateCount);
      console.log('Total attendance records:', totalRecords);
      console.log('Matched employee records:', matchedRecords);
      console.log('Late days count:', lateCount, 'for employee:', employeeId);
      console.log('Probation period:', formatDate(joinDate), 'to', formatDate(probationEnd));
    } catch (error) {
      console.error('Error loading punctuality data:', error);
    }
  };

  const handleEmployeeSelect = (employeeId: string) => {
    setSelectedEmployee(employeeId);
    
    const employee = employees.find(e => e.id === employeeId);
    
    // Auto-fill join date if available
    if (employee?.joinDate) {
      const joinDate = new Date(employee.joinDate);
      const formatDate = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };
      setJoinDate(formatDate(joinDate));
      
      // Calculate probation end date (3 months after join date)
      const probationEnd = new Date(joinDate);
      probationEnd.setMonth(probationEnd.getMonth() + 3);
      setProbationEndDate(formatDate(probationEnd));

      // Calculate extension end date (1 month after probation end)
      const extensionEnd = new Date(probationEnd);
      extensionEnd.setMonth(extensionEnd.getMonth() + 1);
      setExtensionEndDate(formatDate(extensionEnd));

      // Load punctuality data
      const employeeIdForAttendance = employee?.employeeId || employee?.userId || employee?.staffId || employeeId;
      loadPunctualityData(employeeIdForAttendance, formatDate(joinDate));
    }

    // Fetch absences and sick leaves for this employee
    const employeeLeaves = leaveRequests.filter(req => req.employeeId === employeeId);
    
    // Count total days of sick/medical leaves
    const sickLeaves = employeeLeaves.filter(req => 
      req.type === 'medical' || 
      (req.type && req.type.toLowerCase() === 'medical')
    );
    const totalSickDays = sickLeaves.reduce((sum, leave) => sum + (leave.days || 0), 0);
    setSickLeavesCount(totalSickDays);
    
    // Count total days of emergency leaves
    const emergencyLeaves = employeeLeaves.filter(req => 
      req.type === 'emergency' || 
      (req.type && req.type.toLowerCase() === 'emergency')
    );
    const totalEmergencyDays = emergencyLeaves.reduce((sum, leave) => sum + (leave.days || 0), 0);
    setEmergencyLeavesCount(totalEmergencyDays);
    
    // Count total days of absences (rejected leaves)
    const absences = employeeLeaves.filter(req =>
      req.status === 'rejected'
    );
    const totalAbsenceDays = absences.reduce((sum, leave) => sum + (leave.days || 0), 0);
    setAbsencesCount(totalAbsenceDays);

    // Calculate attendance percentage based on actual date range
    if (employee?.joinDate && probationEndDate) {
      const joinDateObj = new Date(employee.joinDate);
      const probationEndDateObj = new Date(probationEndDate);

      // Calculate total days between join date and probation end date
      const totalDays = Math.ceil((probationEndDateObj.getTime() - joinDateObj.getTime()) / (1000 * 60 * 60 * 24));

      // Calculate working days (excluding weekends - Friday and Saturday for Maldives)
      let workingDays = 0;
      let currentDate = new Date(joinDateObj);
      const endDate = new Date(probationEndDateObj);

      while (currentDate <= endDate) {
        const dayOfWeek = currentDate.getDay();
        // 0 = Sunday, 5 = Friday, 6 = Saturday
        // In Maldives, Friday and Saturday are weekends
        if (dayOfWeek !== 5 && dayOfWeek !== 6) {
          workingDays++;
        }
        currentDate.setDate(currentDate.getDate() + 1);
      }

      const totalLeaveDays = totalSickDays + totalEmergencyDays;
      const presentDays = Math.max(0, workingDays - totalLeaveDays);
      const percentage = workingDays > 0 ? Math.round((presentDays / workingDays) * 100) : 0;
      setAttendancePercentage(percentage);

      console.log('Attendance calculation:', { totalDays, workingDays, totalLeaveDays, presentDays, percentage });
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    window.print();
  };

  const handleSaveToFirebase = async () => {
    try {
      const signatory = signatories.find(s => s.id === selectedSignatory);
      const employee = employees.find(e => e.id === selectedEmployee);
      
      await addDoc(collection(db, 'probation_extensions'), {
        employeeId: selectedEmployee,
        employeeName: employee?.fullName,
        joinDate: joinDate ? new Date(joinDate) : null,
        probationEndDate: probationEndDate ? new Date(probationEndDate) : null,
        extensionEndDate: extensionEndDate ? new Date(extensionEndDate) : null,
        absencesCount,
        sickLeavesCount,
        emergencyLeavesCount,
        lateDaysCount,
        attendancePercentage,
        signatoryName: signatory?.name,
        signatoryTitle: signatory?.title,
        signatoryId: selectedSignatory,
        customSummary,
        customReasoning,
        customDecision,
        customNotice,
        createdAt: new Date(),
        status: 'sent'
      });
      
      alert('Probation extension notice saved successfully!');
    } catch (error) {
      console.error('Error saving to Firebase:', error);
      alert('Failed to save notice. Please try again.');
    }
  };

  const selectedEmployeeData = employees.find(e => e.id === selectedEmployee);

  const filteredEmployees = employees.filter(employee =>
    employee.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    employee.employeeId?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Probation Extension Letter</h1>
        <p className="text-gray-600 mt-2">Generate official letters for employees whose probation is being extended to a specific date before extending to a 1-year contract</p>
      </div>

      {!showPreview ? (
        <div className="bg-white rounded-lg shadow p-6 max-w-2xl">
          <h2 className="text-xl font-semibold mb-6">Letter Details</h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Employee
              </label>
              <div className="relative mb-2">
                <input
                  type="text"
                  placeholder="Search by name or ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 pl-10"
                />
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              </div>
              <div className="border border-gray-300 rounded-lg max-h-60 overflow-y-auto p-3">
                {filteredEmployees.map((employee) => (
                  <label key={employee.id} className="flex items-center space-x-3 py-2 cursor-pointer hover:bg-gray-50 px-2 rounded">
                    <input
                      type="radio"
                      name="employee"
                      checked={selectedEmployee === employee.id}
                      onChange={() => handleEmployeeSelect(employee.id)}
                      className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">
                      {employee.fullName} ({employee.employeeId})
                    </span>
                  </label>
                ))}
                {filteredEmployees.length === 0 && (
                  <p className="text-sm text-gray-500 text-center py-4">
                    No employees found
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Join Date
                </label>
                <input
                  type="date"
                  value={joinDate}
                  onChange={(e) => setJoinDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Probation End Date
                </label>
                <input
                  type="date"
                  value={probationEndDate}
                  onChange={(e) => setProbationEndDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Extension End Date
                </label>
                <input
                  type="date"
                  value={extensionEndDate}
                  onChange={(e) => setExtensionEndDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold text-blue-900 mb-2">Leave Record Summary</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Attendance (3 months)</p>
                  <p className="text-2xl font-bold text-green-600">{attendancePercentage}%</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Leave Days</p>
                  <p className="text-2xl font-bold text-red-600">{sickLeavesCount + emergencyLeavesCount} days</p>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-blue-200 grid grid-cols-3 gap-4">
                {sickLeavesCount > 0 && (
                  <div>
                    <p className="text-xs text-gray-600">Sick Leaves</p>
                    <p className="text-lg font-bold text-blue-600">{sickLeavesCount} days</p>
                  </div>
                )}
                {emergencyLeavesCount > 0 && (
                  <div>
                    <p className="text-xs text-gray-600">Emergency Leaves</p>
                    <p className="text-lg font-bold text-orange-600">{emergencyLeavesCount} days</p>
                  </div>
                )}
                {absencesCount > 0 && (
                  <div>
                    <p className="text-xs text-gray-600">Unapproved Absences</p>
                    <p className="text-lg font-bold text-red-600">{absencesCount} days</p>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Signatory
              </label>
              <select
                value={selectedSignatory}
                onChange={(e) => setSelectedSignatory(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                {signatories.map(signatory => (
                  <option key={signatory.id} value={signatory.id}>
                    {signatory.name} - {signatory.title}
                  </option>
                ))}
              </select>
            </div>

            <Button
              onClick={() => setShowPreview(true)}
              disabled={!selectedEmployee || !joinDate || !probationEndDate || !extensionEndDate}
              className="w-full"
            >
              Generate Letter
            </Button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow p-8 max-w-4xl mx-auto">
          <div className="flex justify-between items-center mb-6 no-print">
            <Button variant="secondary" onClick={() => setShowPreview(false)}>
              ← Back to Edit
            </Button>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setEditingSummary(!editingSummary)}>
                {editingSummary ? 'Cancel Edit' : 'Edit Summary'}
              </Button>
              <Button variant="secondary" onClick={() => setEditingReasoning(!editingReasoning)}>
                {editingReasoning ? 'Cancel Edit' : 'Edit Reasoning'}
              </Button>
              <Button variant="secondary" onClick={() => setEditingDecision(!editingDecision)}>
                {editingDecision ? 'Cancel Edit' : 'Edit Decision'}
              </Button>
              <Button variant="secondary" onClick={() => setEditingNotice(!editingNotice)}>
                {editingNotice ? 'Cancel Edit' : 'Edit Notice'}
              </Button>
              <Button onClick={handleSaveToFirebase}>
                <Save className="w-4 h-4 mr-2" />
                Save to Firebase
              </Button>
              <Button onClick={handlePrint}>
                <Printer className="w-4 h-4 mr-2" />
                Print
              </Button>
              <Button variant="secondary" onClick={handleDownloadPDF}>
                <Download className="w-4 h-4 mr-2" />
                Download PDF
              </Button>
            </div>
          </div>

          {/* Letter */}
          <div id="letter-content" className="border border-gray-300 p-6 bg-white">
            {/* Letterhead */}
            <div className="text-center mb-3 pb-3 border-b-2 border-gray-300">
              <div className="flex items-center justify-center mb-1">
                <img src="/Madihaa 2026 (1).png" alt="Madihaa Logo" className="h-14 w-14 object-contain" />
              </div>
              <h1 className="text-xl font-bold text-gray-900">Madihaa Pvt Ltd</h1>
              <p className="text-xs text-gray-600">Human Resource Management System</p>
              <p className="text-xs text-gray-500 mt-0">Official Probation Extension Notice</p>
            </div>

            {/* Date */}
            <div className="text-right text-xs text-gray-600 mb-3">
              Date: {formatDate(new Date())}
            </div>

            {/* Employee Details */}
            <div className="mb-3">
              <p className="font-semibold text-sm">To,</p>
              <p className="font-semibold text-base">{selectedEmployeeData?.fullName}</p>
              <p className="text-sm text-gray-600">Employee ID: {selectedEmployeeData?.employeeId}</p>
            </div>

            {/* Subject */}
            <div className="mb-3">
              <p className="font-semibold text-sm mb-1">Subject: Notice of Probation Extension</p>
            </div>

            {/* Letter Body */}
            <div className="space-y-2 text-xs leading-relaxed">
              <p>Dear {selectedEmployeeData?.fullName?.split(' ')[0] || 'Employee'},</p>

              <p>
                This letter serves as formal notification that Madihaa Pvt Ltd has decided to extend your probationary period until {extensionEndDate ? formatDate(new Date(extensionEndDate)) : 'the extended date'} before considering you for a one-year employment contract.
              </p>

              <p>
                <strong>Employment Details:</strong><br />
                Join Date: {joinDate ? formatDate(new Date(joinDate)) : 'N/A'}<br />
                Original Probation End Date: {probationEndDate ? formatDate(new Date(probationEndDate)) : 'N/A'}<br />
                Extended Probation End Date: {extensionEndDate ? formatDate(new Date(extensionEndDate)) : 'N/A'}
              </p>

              <p>
                <strong>Leave Record Summary:</strong><br />
                {editingSummary ? (
                  <textarea
                    value={customSummary || `Attendance During Probation: ${attendancePercentage}%\n${sickLeavesCount > 0 ? `Sick Leaves Taken: ${sickLeavesCount} days\n` : ''}${emergencyLeavesCount > 0 ? `Emergency Leaves Taken: ${emergencyLeavesCount} days\n` : ''}${absencesCount > 0 ? `Unapproved Absences: ${absencesCount} days\n` : ''}${lateDaysCount > 0 ? `Late Arrivals: ${lateDaysCount} days\n` : ''}${sickLeavesCount === 0 && emergencyLeavesCount === 0 && absencesCount === 0 && lateDaysCount === 0 ? 'No significant leave records during probation period' : ''}`}
                    onChange={(e) => setCustomSummary(e.target.value)}
                    className="w-full border border-gray-300 rounded p-2 text-xs mt-1 no-print"
                    rows={4}
                  />
                ) : null}
                <div className={editingSummary ? 'hidden' : ''}>
                  {customSummary || (
                    <>
                      Attendance During Probation: {attendancePercentage}%<br />
                      {sickLeavesCount > 0 && <>Sick Leaves Taken: {sickLeavesCount} days<br /></>}
                      {emergencyLeavesCount > 0 && <>Emergency Leaves Taken: {emergencyLeavesCount} days<br /></>}
                      {absencesCount > 0 && <>Unapproved Absences: {absencesCount} days<br /></>}
                      Late Arrivals: {lateDaysCount} days<br />
                      {sickLeavesCount === 0 && emergencyLeavesCount === 0 && absencesCount === 0 && lateDaysCount === 0 && <>No significant leave records during probation period</>}
                    </>
                  )}
                </div>
              </p>

              {editingReasoning ? (
                <textarea
                  value={customReasoning || 'After careful review of your performance and attendance during the initial probationary period, management believes that additional time is needed to fully assess your suitability for the role. While you have shown potential, we would like to see continued improvement in attendance and performance consistency before making a final decision on your long-term employment.'}
                  onChange={(e) => setCustomReasoning(e.target.value)}
                  className="w-full border border-gray-300 rounded p-2 text-xs mt-1 no-print"
                  rows={3}
                />
              ) : null}
              <p className={editingReasoning ? 'hidden' : ''}>
                {customReasoning || 'After careful review of your performance and attendance during the initial probationary period, management believes that additional time is needed to fully assess your suitability for the role. While you have shown potential, we would like to see continued improvement in attendance and performance consistency before making a final decision on your long-term employment.'}
              </p>

              {editingDecision ? (
                <textarea
                  value={customDecision || `Based on this assessment, your probation is being extended by one month until ${extensionEndDate ? formatDate(new Date(extensionEndDate)) : 'the extended date'}. During this extension period, your performance, attendance, and overall suitability for the role will be closely monitored. Upon successful completion of this extension period, management will review your case for potential extension to a one-year employment contract.`}
                  onChange={(e) => setCustomDecision(e.target.value)}
                  className="w-full border border-gray-300 rounded p-2 text-xs mt-1 no-print"
                  rows={2}
                />
              ) : null}
              <p className={editingDecision ? 'hidden' : ''}>
                {customDecision || `Based on this assessment, your probation is being extended by one month until ${extensionEndDate ? formatDate(new Date(extensionEndDate)) : 'the extended date'}. During this extension period, your performance, attendance, and overall suitability for the role will be closely monitored. Upon successful completion of this extension period, management will review your case for potential extension to a one-year employment contract.`}
              </p>

              {editingNotice ? (
                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 no-print">
                  <strong>IMPORTANT NOTICE:</strong><br />
                  <textarea
                    value={customNotice || `- Your extended probation period will end on ${extensionEndDate ? formatDate(new Date(extensionEndDate)) : 'the extended date'}\n- Maintain regular attendance and punctuality throughout the extension period\n- Demonstrate consistent performance in your assigned duties\n- Any further absences or performance issues may impact the final decision on your employment\n- HR department will schedule a review meeting at the end of the extension period`}
                    onChange={(e) => setCustomNotice(e.target.value)}
                    className="w-full border border-gray-300 rounded p-2 text-xs mt-1"
                    rows={4}
                  />
                </div>
              ) : null}
              <p className={`bg-yellow-50 border-l-4 border-yellow-400 p-4 ${editingNotice ? 'hidden' : ''}`}>
                <strong>IMPORTANT NOTICE:</strong><br />
                {customNotice || (
                  <>
                    - Your extended probation period will end on {extensionEndDate ? formatDate(new Date(extensionEndDate)) : 'the extended date'}<br />
                    - Maintain regular attendance and punctuality throughout the extension period<br />
                    - Demonstrate consistent performance in your assigned duties<br />
                    - Any further absences or performance issues may impact the final decision on your employment<br />
                    - HR department will schedule a review meeting at the end of the extension period
                  </>
                )}
              </p>

              <p>
                We encourage you to use this extension period to demonstrate your full potential and commitment to the role. We look forward to seeing your continued improvement.
              </p>

              <p className="mt-4">
                Sincerely,<br />
                Management<br />
                Madihaa Pvt Ltd
              </p>
            </div>

            {/* Signatures */}
            <div className="mt-4 pt-4 border-t border-gray-300">
              <div className="grid grid-cols-2 gap-8">
                <div className="text-center">
                  <div className="mb-8">
                    <p className="font-semibold">{selectedEmployeeData?.fullName}</p>
                    <p className="text-sm text-gray-600">Employee</p>
                  </div>
                  <div className="border-t border-gray-400 pt-1 inline-block min-w-40">
                    <p className="text-xs text-gray-500">Employee Signature</p>
                  </div>
                </div>
                <div className="text-center">
                  <div className="mb-8">
                    <p className="font-semibold">{signatories.find(s => s.id === selectedSignatory)?.name}</p>
                    <p className="text-sm text-gray-600">{signatories.find(s => s.id === selectedSignatory)?.title}</p>
                  </div>
                  <div className="border-t border-gray-400 pt-1 inline-block min-w-40">
                    <p className="text-xs text-gray-500">Company Signature</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 10mm;
          }
          body * {
            visibility: hidden;
          }
          #letter-content, #letter-content * {
            visibility: visible;
          }
          #letter-content {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            font-size: 11pt;
            line-height: 1.25;
          }
          #letter-content p {
            margin-bottom: 0.25em;
          }
          #letter-content strong {
            text-decoration: underline;
            color: #000 !important;
          }
          #letter-content textarea {
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            resize: none !important;
            font-size: 11pt !important;
            line-height: 1.25 !important;
            background: transparent !important;
            color: black !important;
            overflow: visible !important;
            height: auto !important;
            min-height: auto !important;
            max-height: none !important;
            white-space: pre-wrap !important;
            display: inline !important;
          }
          #letter-content .space-y-2 > * + * {
            margin-top: 0.4em;
          }
          #letter-content .mb-3 {
            margin-bottom: 0.4em !important;
          }
          #letter-content .mt-4 {
            margin-top: 0.4em !important;
          }
          #letter-content .pt-4 {
            padding-top: 0.4em !important;
          }
          #letter-content .mb-8 {
            margin-bottom: 1.2em !important;
          }
          #letter-content .text-base {
            font-size: 1.05em !important;
          }
          #letter-content .text-xl {
            font-size: 1.25em !important;
          }
          #letter-content .h-14 {
            height: 2.8rem !important;
          }
          #letter-content .w-14 {
            width: 2.8rem !important;
          }
          #letter-content .text-xs {
            font-size: 0.85em !important;
          }
          #letter-content .border-b-2 {
            border-bottom-width: 2px !important;
            border-bottom-color: #000 !important;
          }
          #letter-content .bg-yellow-50 {
            background: #fff9e6 !important;
            border: 1px solid #000 !important;
          }
          #letter-content .border-l-4 {
            border-left-width: 4px !important;
            border-left-color: #000 !important;
          }
          #letter-content .font-semibold {
            font-weight: bold !important;
          }
        }
      `}</style>
    </div>
  );
};
