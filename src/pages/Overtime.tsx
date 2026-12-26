import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, doc, updateDoc, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Clock, Calendar, Filter, X, MapPin } from 'lucide-react';
import { getAllWorkLocations } from '../lib/workLocation';
import { useAuth } from '../contexts/AuthContext';
import type { WorkLocation } from '../types';
import './MonthlyAttendanceExcel.css';

type LeaveRequest = {
  employeeId: string;
  startDate: Date;
  endDate: Date;
  type: string;
  status: string;
};

type Employee = {
  id: string;
  userId: string;
  name: string;
  staffType: string;
  workSite: string;
  jobLevel: string;
  status: string;
  fixedOT?: boolean;
};

type Attendance = {
  id?: string;
  employeeId: string;
  date: string;
  inTime: string;
  outTime: string;
  status: string;
  remarks: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

function getDate(value: any): string {
  if (!value) return "";

  let d: Date;

  if (value?.toDate) {
    d = value.toDate();
  } else if (value instanceof Date) {
    d = value;
  } else if (typeof value === "string") {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : "";
  } else {
    return "";
  }

  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function getTime(value: any): string {
  if (!value) return "";

  if (typeof value === "string") {
    return value.slice(0, 5);
  }

  if (value?.toDate) {
    return value.toDate().toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (value instanceof Date) {
    return value.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return "";
}

// Calculate overtime hours - work day starts at 8:30 AM, overtime after 10h30m
// If late (after 8:30), overtime start time is delayed by the same amount
// If on time or early, overtime always starts at 19:00
function calculateOvertimeHours(inTime: string, outTime: string): number {
  if (!inTime || !outTime) return 0;

  const [inHours, inMinutes] = inTime.split(':').map(Number);
  const [outHours, outMinutes] = outTime.split(':').map(Number);

  const inDate = new Date();
  inDate.setHours(inHours, inMinutes, 0, 0);

  const outDate = new Date();
  outDate.setHours(outHours, outMinutes, 0, 0);

  // Standard work day: 8:30 AM to 19:00 (10h30m)
  const standardStart = new Date();
  standardStart.setHours(8, 30, 0, 0);

  const standardEnd = new Date();
  standardEnd.setHours(19, 0, 0, 0);

  // Calculate how late the employee punched in (only if late, not early)
  const lateMs = inDate.getTime() - standardStart.getTime();
  
  // Overtime starts at 19:00 + late time (only if late)
  const cutoffDate = new Date(standardEnd);
  if (lateMs > 0) {
    cutoffDate.setMilliseconds(cutoffDate.getMilliseconds() + lateMs);
  }

  if (outDate <= cutoffDate) return 0;

  const diffMs = outDate.getTime() - cutoffDate.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  return Math.round(diffHours * 100) / 100;
}

export default function Overtime() {
  const { user } = useAuth();
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [searchTerm, setSearchTerm] = useState('');
  const [hideFixedOT, setHideFixedOT] = useState(true);
  const [showFixedOTModal, setShowFixedOTModal] = useState(false);
  const [selectedEmployeesForFixedOT, setSelectedEmployeesForFixedOT] = useState<Set<string>>(new Set());
  const [fixedOTSearchTerm, setFixedOTSearchTerm] = useState('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState<'calendar' | 'vertical'>('calendar');

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [workLocations, setWorkLocations] = useState<WorkLocation[]>([]);
  const [breakDeductions, setBreakDeductions] = useState<Record<string, number>>({});
  const [hourlyRate, setHourlyRate] = useState(10);
  const [savingSettings, setSavingSettings] = useState(false);

  const [loading, setLoading] = useState(true);

  // FIRESTORE LIVE DATA
  useEffect(() => {
    let employeeLoaded = false;
    let attendanceLoaded = false;
    let leaveLoaded = false;
    let workLocationLoaded = false;

    const employeeUnsubscribe = onSnapshot(
      collection(db, "employees"),
      (snapshot) => {
        const empData = snapshot.docs.map((doc) => {
          const d = doc.data();

          return {
            id: doc.id,
            userId: String(
              d.userId || d.employeeId || d.empId || d.staffId || ""
            ),
            name: String(
              d.name || d.fullName || d.employeeName || ""
            ),
            staffType: String(
              d.staffType || d.employeeType || d.category || d.designation || d.position || d.jobTitle || ""
            ),
            workSite: String(
              d.workSite || ""
            ),
            jobLevel: String(
              d.jobLevel || ""
            ),
            status: String(
              d.status || "active"
            ),
            fixedOT: d.fixedOT || false,
          };
        });

        setEmployees(empData);
        employeeLoaded = true;
        if (attendanceLoaded && leaveLoaded && workLocationLoaded) setLoading(false);
      },
      (err) => {
        console.error(err);
        setLoading(false);
      }
    );

    const attendanceUnsubscribe = onSnapshot(
      collection(db, "attendance"),
      (snapshot) => {
        const attendanceData = snapshot.docs.map((doc) => {
          const d = doc.data();

          return {
            id: doc.id,
            employeeId: String(
              d.employeeId || d.userId || d.empId || d.staffId || ""
            ),
            date: getDate(
              d.date || d.attendanceDate || d.createdAt
            ),
            inTime: getTime(
              d.inTime || d.checkIn || d.clockIn || d.IN || d.checkInTime
            ),
            outTime: getTime(
              d.outTime || d.checkOut || d.clockOut || d.OUT || d.checkOutTime
            ),
            status: String(
              d.status || d.attendanceStatus || d.leaveType || ""
            ).toUpperCase(),
            remarks: String(d.remarks || d.remark || ""),
          };
        });

        setAttendance(attendanceData);
        attendanceLoaded = true;
        if (employeeLoaded && leaveLoaded && workLocationLoaded) setLoading(false);
      },
      (err) => {
        console.error(err);
        setLoading(false);
      }
    );

    const leaveUnsubscribe = onSnapshot(
      collection(db, "leave_requests"),
      (snapshot) => {
        const leaves = snapshot.docs.map((doc) => {
          const d = doc.data();
          const empId = String(d.employeeId || d.userId || d.empId || d.staffId || "");
          
          const convertDate = (dateField: any): Date => {
            if (dateField?.toDate && typeof dateField.toDate === 'function') {
              return dateField.toDate();
            }
            if (dateField && typeof dateField === 'object' && 'seconds' in dateField && 'nanoseconds' in dateField) {
              return new Date(dateField.seconds * 1000 + dateField.nanoseconds / 1000000);
            }
            if (dateField instanceof Date) {
              return dateField;
            }
            return new Date();
          };

          return {
            employeeId: empId,
            startDate: convertDate(d.startDate),
            endDate: convertDate(d.endDate),
            type: String(d.type || "").toLowerCase(),
            status: String(d.status || "").toLowerCase(),
          };
        });

        setLeaveRequests(leaves);
        leaveLoaded = true;
        if (employeeLoaded && attendanceLoaded && workLocationLoaded) setLoading(false);
      },
      () => {
        leaveLoaded = true;
        if (employeeLoaded && attendanceLoaded && workLocationLoaded) setLoading(false);
      }
    );

    // Fetch work locations
    const fetchWorkLocations = async () => {
      try {
        const locations = await getAllWorkLocations();
        setWorkLocations(locations);
        
        // Load saved settings for each work location
        const settingsPromises = locations.map(async (loc) => {
          try {
            if (!loc.id) return null;
            const settingsRef = doc(db, "overtime_settings", loc.id);
            const settingsDoc = await getDoc(settingsRef);
            if (settingsDoc.exists()) {
              const data = settingsDoc.data();
              return {
                locationId: loc.id,
                breakDeduction: data.breakDeduction || 0,
                hourlyRate: data.hourlyRate || 10
              };
            }
            return null;
          } catch (error) {
            console.error(`Error loading settings for ${loc.id}:`, error);
            return null;
          }
        });
        
        // Also load settings for "unassigned"
        const unassignedSettingsPromise = (async () => {
          try {
            const settingsRef = doc(db, "overtime_settings", "unassigned");
            const settingsDoc = await getDoc(settingsRef);
            if (settingsDoc.exists()) {
              const data = settingsDoc.data();
              return {
                locationId: "unassigned",
                breakDeduction: data.breakDeduction || 0,
                hourlyRate: data.hourlyRate || 10
              };
            }
            return null;
          } catch (error) {
            console.error('Error loading settings for unassigned:', error);
            return null;
          }
        })();
        
        const settingsResults = await Promise.all([...settingsPromises, unassignedSettingsPromise]);
        const newBreakDeductions: Record<string, number> = {};
        let loadedHourlyRate = 10;
        
        settingsResults.forEach(result => {
          if (result && result.locationId) {
            newBreakDeductions[result.locationId] = result.breakDeduction;
            if (result.hourlyRate) {
              loadedHourlyRate = result.hourlyRate;
            }
          }
        });
        
        setBreakDeductions(newBreakDeductions);
        setHourlyRate(loadedHourlyRate);
        
        workLocationLoaded = true;
        if (employeeLoaded && attendanceLoaded && leaveLoaded) setLoading(false);
      } catch (error) {
        console.error('Error fetching work locations:', error);
        workLocationLoaded = true;
        if (employeeLoaded && attendanceLoaded && leaveLoaded) setLoading(false);
      }
    };
    fetchWorkLocations();

    return () => {
      employeeUnsubscribe();
      attendanceUnsubscribe();
      leaveUnsubscribe();
    };
  }, []);

  // SELECTED MONTH DATES - Payroll Cycle (26th prev month to 25th current month)
  const dates = useMemo(() => {
    const startDate = new Date(selectedYear, selectedMonth - 2, 26); // 26th of previous month
    const endDate = new Date(selectedYear, selectedMonth - 1, 25); // 25th of current month
    
    const dateArray = [];
    const current = new Date(startDate);
    
    while (current <= endDate) {
      dateArray.push({
        day: current.getDate(),
        date: `${current.getFullYear()}-${pad(current.getMonth() + 1)}-${pad(current.getDate())}`,
        month: current.toLocaleDateString("en-US", {
          month: "short",
        }),
        weekday: current.toLocaleDateString("en-US", {
          weekday: "short",
        }),
      });
      current.setDate(current.getDate() + 1);
    }
    
    return dateArray;
  }, [selectedYear, selectedMonth]);

  // ATTENDANCE INDEX
  const attendanceMap = useMemo(() => {
    const map = new Map<string, Attendance>();

    attendance.forEach((item) => {
      const employee = employees.find(e => e.userId === item.employeeId || e.id === item.employeeId);

      if (employee) {
        const key = `${employee.userId}_${item.date}`;
        map.set(key, item);
      } else {
        const key = `${item.employeeId}_${item.date}`;
        map.set(key, item);
      }
    });

    return map;
  }, [attendance, employees]);

  // Filter employees by search term and fixed OT status
  const filteredEmployees = useMemo(() => {
    let result = employees.filter(emp => (emp.status || 'active').toLowerCase() === 'active');
    
    // If user is an employee, only show their own data
    if (user?.role === 'employee' && user?.employeeId) {
      result = result.filter(emp => emp.userId === user.employeeId || emp.id === user.employeeId);
    }
    
    // Filter out fixed OT staff if hideFixedOT is enabled
    if (hideFixedOT) {
      result = result.filter(emp => !emp.fixedOT);
    }
    
    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(emp => 
        emp.name.toLowerCase().includes(term) ||
        emp.userId.toLowerCase().includes(term)
      );
    }
    
    return result;
  }, [employees, searchTerm, hideFixedOT, user]);

  // Group employees by work location
  const employeesByLocation = useMemo(() => {
    const grouped: Record<string, Employee[]> = {};
    
    // Initialize with all work locations
    workLocations.forEach(loc => {
      if (loc.id) {
        grouped[loc.id] = [];
      }
    });
    
    // Add "Unassigned" group
    grouped['unassigned'] = [];
    
    filteredEmployees.forEach(emp => {
      const location = workLocations.find(loc => loc.assignedStaff?.includes(emp.id));
      if (location && location.id) {
        grouped[location.id].push(emp);
      } else {
        grouped['unassigned'].push(emp);
      }
    });
    
    return grouped;
  }, [filteredEmployees, workLocations]);

  function getRecord(employee: Employee, date: string) {
    return attendanceMap.get(`${employee.userId}_${date}`);
  }

  function getOvertimeHours(employee: Employee, date: string): number {
    const record = getRecord(employee, date);
    if (!record) return 0;
    return calculateOvertimeHours(record.inTime, record.outTime);
  }

  function getEmployeeTotalOvertime(employee: Employee): number {
    let total = 0;
    dates.forEach((date) => {
      total += getOvertimeHours(employee, date.date);
    });
    return Math.round(total * 100) / 100;
  }

  function getEmployeeOTDays(employee: Employee): number {
    let days = 0;
    dates.forEach((date) => {
      if (getOvertimeHours(employee, date.date) > 0) {
        days++;
      }
    });
    return days;
  }

  function getLeaveStatus(employee: Employee, date: string): string {
    const checkDate = new Date(date);
    
    const leave = leaveRequests.find(l => {
      if (l.employeeId !== employee.userId && l.employeeId !== employee.id) return false;
      if (l.status !== 'approved') return false;
      
      const start = new Date(l.startDate);
      const end = new Date(l.endDate);
      
      // Reset time to midnight for date comparison
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      checkDate.setHours(12, 0, 0, 0); // Set to noon to avoid timezone issues
      
      return checkDate >= start && checkDate <= end;
    });

    if (!leave) return '';
    
    // Map leave types to codes
    const typeMap: Record<string, string> = {
      'annual': 'AL',
      'annual leave': 'AL',
      'sick': 'SL',
      'sick leave': 'SL',
      'casual': 'CL',
      'casual leave': 'CL',
      'national': 'NL',
      'national leave': 'NL',
      'unpaid': 'UL',
      'unpaid leave': 'UL',
      'maternity': 'ML',
      'maternity leave': 'ML',
      'paternity': 'PL',
      'paternity leave': 'PL',
      'off': 'OFF',
    };

    return typeMap[leave.type] || leave.type.substring(0, 2).toUpperCase();
  }

  const handleSaveFixedOT = async () => {
    if (selectedEmployeesForFixedOT.size === 0) return;

    setBulkSubmitting(true);
    try {
      const updatePromises = Array.from(selectedEmployeesForFixedOT).map(employeeId => {
        const employee = employees.find(e => e.id === employeeId);
        if (employee) {
          return updateDoc(doc(db, "employees", employee.id), { fixedOT: true });
        }
        return Promise.resolve();
      });

      await Promise.all(updatePromises);
      
      // The onSnapshot listener will automatically update the employees state
      
      setSelectedEmployeesForFixedOT(new Set());
      setShowFixedOTModal(false);
      setHideFixedOT(true); // Automatically enable the filter
      alert('Fixed OT status saved successfully! Fixed OT staff are now hidden.');
    } catch (error) {
      console.error('Error saving fixed OT status:', error);
      alert('Error saving fixed OT status');
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleSaveSettings = async (locationId: string) => {
    setSavingSettings(true);
    try {
      // Save to Firestore settings collection
      const settingsRef = doc(db, "overtime_settings", locationId);
      await setDoc(settingsRef, {
        breakDeduction: breakDeductions[locationId] || 0,
        hourlyRate: hourlyRate,
        updatedAt: new Date()
      }, { merge: true });
      alert('Settings saved successfully!');
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Error saving settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const monthName = new Date(selectedYear, selectedMonth - 1).toLocaleString(
    "en-US",
    { month: "long" }
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-secondary-600">Loading overtime data...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Overtime Management</h1>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-secondary-600" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
              className="px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {new Date(0, i).toLocaleString('default', { month: 'long' })}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              className="px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {[2025, 2026, 2027, 2028].map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1 rounded text-sm ${viewMode === 'calendar' ? 'bg-primary-600 text-white' : 'bg-gray-200 text-gray-700'}`}
            >
              Calendar View
            </button>
            <button
              onClick={() => setViewMode('vertical')}
              className={`px-3 py-1 rounded text-sm ${viewMode === 'vertical' ? 'bg-primary-600 text-white' : 'bg-gray-200 text-gray-700'}`}
            >
              Vertical View
            </button>
          </div>

          {user?.role !== 'employee' && (
            <>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="hideFixedOT"
                  checked={hideFixedOT}
                  onChange={(e) => setHideFixedOT(e.target.checked)}
                  className="rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                />
                <label htmlFor="hideFixedOT" className="text-sm text-secondary-700">
                  Hide Fixed OT Staff
                </label>
                <button
                  onClick={() => setShowFixedOTModal(true)}
                  className="px-3 py-1 bg-purple-600 text-white rounded text-sm hover:bg-purple-700"
                >
                  Mark Fixed OT
                </button>
              </div>

              <div className="flex-1 min-w-[200px]">
                <div className="relative">
                  <Filter className="w-5 h-5 text-secondary-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by name or ID..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Calendar Table */}
      {viewMode === 'calendar' && (
        <div className="excel-section">
          <h2 className="excel-title">
            OVERTIME FOR {monthName.toUpperCase()} {selectedYear}
          </h2>

          {Object.entries(employeesByLocation).map(([locationId, locationEmployees]) => {
          const location = locationId === 'unassigned' ? null : workLocations.find(loc => loc.id === locationId);
          const locationName = locationId === 'unassigned' ? 'Unassigned' : (location?.name || 'Unknown Location');
          
          if (locationEmployees.length === 0) return null;

          const breakDeduction = breakDeductions[locationId] || 0;

          return (
            <div key={locationId} className="mb-8">
              <h3 className="text-xl font-bold text-secondary-900 mb-4 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-primary-600" />
                {locationName}
                <span className="text-sm font-normal text-secondary-600">({locationEmployees.length} employees)</span>
              </h3>

              <div className="mb-4 flex items-center gap-4 bg-gray-50 p-3 rounded-lg">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-secondary-700">Break Deduction (minutes per OT day):</label>
                  {user?.role === 'employee' ? (
                    <span className="px-2 py-1 bg-white border border-secondary-300 rounded text-sm">{breakDeduction}</span>
                  ) : (
                    <input
                      type="number"
                      min="0"
                      step="5"
                      value={breakDeduction}
                      onChange={(e) => setBreakDeductions(prev => ({ ...prev, [locationId]: parseInt(e.target.value) || 0 }))}
                      className="w-24 px-2 py-1 border border-secondary-300 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  )}
                </div>
                {user?.role !== 'employee' && (
                  <>
                    <div className="flex items-center gap-2">
                      <label className="text-sm font-medium text-secondary-700">Hourly Rate:</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={hourlyRate}
                        onChange={(e) => setHourlyRate(parseFloat(e.target.value) || 0)}
                        className="w-24 px-2 py-1 border border-secondary-300 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                    <button
                      onClick={() => handleSaveSettings(locationId)}
                      disabled={savingSettings}
                      className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 disabled:opacity-50"
                    >
                      {savingSettings ? 'Saving...' : 'Save'}
                    </button>
                  </>
                )}
              </div>
              
              <div className="overflow-x-auto">
                <table className="excel-table">
                  <thead>
                    <tr className="weekday-row">
                      <th colSpan={2}>Employee</th>

                      {dates.map((date) => (
                        <th
                          key={date.date}
                          className={date.weekday === "Fri" ? "friday" : ""}
                        >
                          {date.day}
                          <br />
                          <span className="text-xs">{date.month}</span>
                          <br />
                          <span className="text-xs">{date.weekday}</span>
                        </th>
                      ))}

                      <th className="total-col">Total</th>
                      <th className="total-col">Hours After Break</th>
                      {user?.role !== 'employee' && <th className="total-col">Total Money</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {locationEmployees.map((employee, index) => {
                      const totalOvertime = getEmployeeTotalOvertime(employee);
                      const otDays = getEmployeeOTDays(employee);
                      const totalBreakDeduction = (breakDeduction / 60) * otDays;
                      const hoursAfterBreak = Math.max(0, totalOvertime - totalBreakDeduction);
                      const totalMoney = hoursAfterBreak * hourlyRate;

                      return (
                        <tr key={employee.id}>
                          <td className="number-cell">{index + 1}</td>
                          <td className="employee-cell">
                            <div className="employee-name">{employee.name}</div>
                            <div className="employee-id">{employee.userId}</div>
                          </td>

                          {dates.map((date) => {
                            const overtimeHours = getOvertimeHours(employee, date.date);
                            const isFriday = date.weekday === "Fri";
                            const record = getRecord(employee, date.date);
                            const leaveStatus = getLeaveStatus(employee, date.date);

                            let tooltip = "";
                            let cellContent = "";

                            if (leaveStatus) {
                              cellContent = leaveStatus;
                              tooltip = `Leave: ${leaveStatus}`;
                            } else if (overtimeHours > 0 && record) {
                              cellContent = overtimeHours.toFixed(2);
                              // Calculate late time and cutoff for tooltip
                              const [inHours, inMinutes] = record.inTime.split(':').map(Number);
                              const standardStart = new Date();
                              standardStart.setHours(8, 30, 0, 0);
                              const inDate = new Date();
                              inDate.setHours(inHours, inMinutes, 0, 0);
                              const lateMs = inDate.getTime() - standardStart.getTime();
                              const lateMinutes = Math.round(lateMs / (1000 * 60));
                              
                              const standardEnd = new Date();
                              standardEnd.setHours(19, 0, 0, 0);
                              const cutoffDate = new Date(standardEnd);
                              
                              // Only add late time if actually late
                              if (lateMs > 0) {
                                cutoffDate.setMilliseconds(cutoffDate.getMilliseconds() + lateMs);
                              }
                              
                              const cutoffTime = `${String(cutoffDate.getHours()).padStart(2, '0')}:${String(cutoffDate.getMinutes()).padStart(2, '0')}`;
                              
                              let lateText = "";
                              if (lateMinutes > 0) {
                                lateText = ` (${lateMinutes} min late)`;
                              }
                              
                              tooltip = `${record.inTime}${lateText} -> ${cutoffTime} to ${record.outTime} = ${overtimeHours.toFixed(2)} hrs`;
                            }

                            return (
                              <td
                                key={date.date}
                                className={`data-cell ${isFriday ? "friday-cell" : ""} ${overtimeHours > 0 ? "overtime-cell" : ""} ${leaveStatus ? "leave-cell" : ""}`}
                                title={tooltip}
                              >
                                {cellContent}
                              </td>
                            );
                          })}

                          <td className="total-cell">
                            {totalOvertime.toFixed(2)}
                          </td>
                          <td className="total-cell">
                            {hoursAfterBreak.toFixed(2)}
                          </td>
                          {user?.role !== 'employee' && (
                            <td className="total-cell">
                              {totalMoney.toFixed(2)}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        {Object.values(employeesByLocation).every(employees => employees.length === 0) && (
          <div className="text-center py-12 text-secondary-500">
            <Clock className="w-12 h-12 mx-auto mb-3 text-secondary-300" />
            <p>No active employees found</p>
          </div>
        )}
        </div>
      )}

      {/* Vertical View */}
      {viewMode === 'vertical' && (
        <div className="excel-section">
          <h2 className="excel-title">
            OVERTIME FOR {monthName.toUpperCase()} {selectedYear}
          </h2>

          {Object.entries(employeesByLocation).map(([locationId, locationEmployees]) => {
            const location = locationId === 'unassigned' ? null : workLocations.find(loc => loc.id === locationId);
            const locationName = locationId === 'unassigned' ? 'Unassigned' : (location?.name || 'Unknown Location');
            
            if (locationEmployees.length === 0) return null;

            const breakDeduction = breakDeductions[locationId] || 0;

            return (
              <div key={locationId} className="mb-8">
                <h3 className="text-xl font-bold text-secondary-900 mb-4 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary-600" />
                  {locationName}
                  <span className="text-sm font-normal text-secondary-600">({locationEmployees.length} employees)</span>
                </h3>

                <div className="mb-4 flex items-center gap-4 bg-gray-50 p-3 rounded-lg">
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-secondary-700">Break Deduction (minutes per OT day):</label>
                    {user?.role === 'employee' ? (
                      <span className="px-2 py-1 bg-white border border-secondary-300 rounded text-sm">{breakDeduction}</span>
                    ) : (
                      <input
                        type="number"
                        min="0"
                        step="5"
                        value={breakDeduction}
                        onChange={(e) => setBreakDeductions(prev => ({ ...prev, [locationId]: parseInt(e.target.value) || 0 }))}
                        className="w-24 px-2 py-1 border border-secondary-300 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    )}
                  </div>
                  {user?.role !== 'employee' && (
                    <>
                      <div className="flex items-center gap-2">
                        <label className="text-sm font-medium text-secondary-700">Hourly Rate:</label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={hourlyRate}
                          onChange={(e) => setHourlyRate(parseFloat(e.target.value) || 0)}
                          className="w-24 px-2 py-1 border border-secondary-300 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
                        />
                      </div>
                      <button
                        onClick={() => handleSaveSettings(locationId)}
                        disabled={savingSettings}
                        className="px-4 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 disabled:opacity-50"
                      >
                        {savingSettings ? 'Saving...' : 'Save'}
                      </button>
                    </>
                  )}
                </div>

                {locationEmployees.map((employee) => {
                  const totalOvertime = getEmployeeTotalOvertime(employee);
                  const otDays = getEmployeeOTDays(employee);
                  const totalBreakDeduction = (breakDeduction / 60) * otDays;
                  const hoursAfterBreak = Math.max(0, totalOvertime - totalBreakDeduction);
                  const totalMoney = hoursAfterBreak * hourlyRate;

                  return (
                    <div key={employee.id} className="mb-6 bg-white rounded-lg shadow p-4">
                      <h4 className="text-lg font-semibold text-secondary-900 mb-3">
                        {employee.name} ({employee.userId})
                      </h4>
                      
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse">
                          <thead>
                            <tr className="bg-gray-50">
                              <th className="px-4 py-2 text-left border">Date</th>
                              <th className="px-4 py-2 text-left border">In Time</th>
                              <th className="px-4 py-2 text-left border">Out Time</th>
                              <th className="px-4 py-2 text-left border">OT Hours</th>
                              <th className="px-4 py-2 text-left border">Leave Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dates.map((date) => {
                              const overtimeHours = getOvertimeHours(employee, date.date);
                              const record = getRecord(employee, date.date);
                              const leaveStatus = getLeaveStatus(employee, date.date);

                              return (
                                <tr key={date.date} className="border-b">
                                  <td className="px-4 py-2 border">
                                    {date.day} {date.month} ({date.weekday})
                                  </td>
                                  <td className="px-4 py-2 border">
                                    {record?.inTime || '--:--'}
                                  </td>
                                  <td className="px-4 py-2 border">
                                    {record?.outTime || '--:--'}
                                  </td>
                                  <td className="px-4 py-2 border font-semibold">
                                    {overtimeHours > 0 ? overtimeHours.toFixed(2) : '-'}
                                  </td>
                                  <td className="px-4 py-2 border">
                                    {leaveStatus ? (
                                      <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded text-sm font-semibold">
                                        {leaveStatus}
                                      </span>
                                    ) : '-'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr className="bg-gray-100 font-semibold">
                              <td colSpan={3} className="px-4 py-2 border text-right">
                                Total:
                              </td>
                              <td className="px-4 py-2 border">
                                {totalOvertime.toFixed(2)} hrs
                              </td>
                              <td className="px-4 py-2 border">
                                {otDays} days
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>

                      <div className={`mt-4 grid gap-4 ${user?.role !== 'employee' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                        <div className="bg-blue-50 p-3 rounded-lg">
                          <p className="text-sm text-secondary-600">Total OT Hours</p>
                          <p className="text-xl font-bold text-secondary-900">{totalOvertime.toFixed(2)}</p>
                        </div>
                        <div className="bg-green-50 p-3 rounded-lg">
                          <p className="text-sm text-secondary-600">Hours After Break</p>
                          <p className="text-xl font-bold text-secondary-900">{hoursAfterBreak.toFixed(2)}</p>
                        </div>
                        {user?.role !== 'employee' && (
                          <div className="bg-purple-50 p-3 rounded-lg">
                            <p className="text-sm text-secondary-600">Total Money</p>
                            <p className="text-xl font-bold text-secondary-900">{totalMoney.toFixed(2)}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}

          {Object.values(employeesByLocation).every(employees => employees.length === 0) && (
            <div className="text-center py-12 text-secondary-500">
              <Clock className="w-12 h-12 mx-auto mb-3 text-secondary-300" />
              <p>No active employees found</p>
            </div>
          )}
        </div>
      )}

      {/* Fixed OT Modal */}
      {showFixedOTModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-secondary-900">Mark Employees as Fixed OT</h2>
              <button
                onClick={() => {
                  setShowFixedOTModal(false);
                  setSelectedEmployeesForFixedOT(new Set());
                }}
                className="text-secondary-600 hover:text-secondary-900"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-4">
              <div className="mb-4 flex flex-wrap gap-2 items-center">
                <div className="flex-1 min-w-[200px]">
                  <input
                    type="text"
                    placeholder="Search by name or ID..."
                    value={fixedOTSearchTerm}
                    onChange={(e) => setFixedOTSearchTerm(e.target.value)}
                    className="w-full px-3 py-1 border border-secondary-300 rounded text-sm"
                  />
                </div>
                <button
                  onClick={() => setSelectedEmployeesForFixedOT(new Set(employees.filter(emp => 
                    !emp.fixedOT &&
                    (emp.name.toLowerCase().includes(fixedOTSearchTerm.toLowerCase()) ||
                    emp.userId.toLowerCase().includes(fixedOTSearchTerm.toLowerCase()))
                  ).map(e => e.id)))}
                  className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                >
                  Select All
                </button>
                <button
                  onClick={() => setSelectedEmployeesForFixedOT(new Set())}
                  className="px-3 py-1 bg-gray-600 text-white rounded text-sm hover:bg-gray-700"
                >
                  Clear Selection
                </button>
                <button
                  onClick={handleSaveFixedOT}
                  disabled={bulkSubmitting || selectedEmployeesForFixedOT.size === 0}
                  className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 disabled:opacity-50"
                >
                  {bulkSubmitting ? 'Saving...' : `Save (${selectedEmployeesForFixedOT.size} selected)`}
                </button>
              </div>
              <div className="overflow-x-auto max-h-[60vh]">
                <table className="w-full border-collapse">
                  <thead className="bg-secondary-50 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left">
                        <input
                          type="checkbox"
                          checked={selectedEmployeesForFixedOT.size === employees.filter(emp => 
                            !emp.fixedOT &&
                            (emp.name.toLowerCase().includes(fixedOTSearchTerm.toLowerCase()) ||
                            emp.userId.toLowerCase().includes(fixedOTSearchTerm.toLowerCase()))
                          ).length && selectedEmployeesForFixedOT.size > 0}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedEmployeesForFixedOT(new Set(employees.filter(emp => 
                                !emp.fixedOT &&
                                (emp.name.toLowerCase().includes(fixedOTSearchTerm.toLowerCase()) ||
                                emp.userId.toLowerCase().includes(fixedOTSearchTerm.toLowerCase()))
                              ).map(e => e.id)));
                            } else {
                              setSelectedEmployeesForFixedOT(new Set());
                            }
                          }}
                          className="rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                        />
                      </th>
                      <th className="px-3 py-2 text-left">Employee ID</th>
                      <th className="px-3 py-2 text-left">Name</th>
                      <th className="px-3 py-2 text-left">Fixed OT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees
                      .filter(emp => 
                        emp.name.toLowerCase().includes(fixedOTSearchTerm.toLowerCase()) ||
                        emp.userId.toLowerCase().includes(fixedOTSearchTerm.toLowerCase())
                      )
                      .map(employee => (
                      <tr key={employee.id} className="border-t border-secondary-200 hover:bg-secondary-50">
                        <td className="px-3 py-2">
                          {employee.fixedOT ? (
                            <span className="text-secondary-400">-</span>
                          ) : (
                            <input
                              type="checkbox"
                              checked={selectedEmployeesForFixedOT.has(employee.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedEmployeesForFixedOT(prev => new Set([...prev, employee.id]));
                                } else {
                                  setSelectedEmployeesForFixedOT(prev => {
                                    const newSet = new Set(prev);
                                    newSet.delete(employee.id);
                                    return newSet;
                                  });
                                }
                              }}
                              className="rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                            />
                          )}
                        </td>
                        <td className="px-3 py-2">{employee.userId}</td>
                        <td className="px-3 py-2">{employee.name}</td>
                        <td className="px-3 py-2">
                          {employee.fixedOT ? (
                            <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded text-xs">Yes</span>
                          ) : (
                            <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded text-xs">No</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
