import React, { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  updateDoc,
  doc,
  query,
  where,
  getDocs,
  addDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { Download, Edit2, Save, X } from "lucide-react";
import { exportMonthlyAttendanceExcel } from "../utils/exportAttendanceExcel";
import type { StaffAttendance } from "../utils/exportAttendanceExcel";
import "./MonthlyAttendanceExcel.css";

const STATUS_CODES = [
  "OFF", "MC", "EL", "AL", "SUS", "FL",
  "SICK", "HD", "AB", "NL", "SP",
] as const;

type StatusCode = typeof STATUS_CODES[number];

type Employee = {
  id: string;
  userId: string;
  name: string;
  staffType: string;
  workSite: string;
  jobLevel: string;
  country: string;
  status: string;
};

type Attendance = {
  employeeId: string;
  date: string;
  inTime: string;
  outTime: string;
  status: string;
  remarks: string;
};

type LeaveRequest = {
  employeeId: string;
  startDate: Date;
  endDate: Date;
  type: string;
  status: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

function getDate(value: any): string {
  if (!value) return "";

  let d: Date;

  if (value?.toDate) {
    d = value.toDate();
    console.log('getDate: from Timestamp.toDate()', value.toDate(), 'UTC:', d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  } else if (value instanceof Date) {
    d = value;
    console.log('getDate: from Date instance', d);
  } else if (typeof value === "string") {
    // Supports YYYY-MM-DD and ISO date strings
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : "";
  } else {
    return "";
  }

  // Use UTC to avoid timezone shifts
  const result = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  console.log('getDate result:', result);
  return result;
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

function classifyStaff(value: string): "senior" | "junior" | null {
  if (!value) return null;
  const v = value.toLowerCase();

  if (v.includes("senior")) return "senior";
  if (v.includes("junior")) return "junior";

  return null;
}

function isStatus(value: string): value is StatusCode {
  return STATUS_CODES.includes(value.toUpperCase() as StatusCode);
}

export default function MonthlyAttendanceExcel() {
  const now = new Date();

  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [dateRange, setDateRange] = useState<'full' | 'first-half' | 'second-half'>('full');
  const [areaFilter, setAreaFilter] = useState<'all' | 'male-junior' | 'hulhumale-junior' | 'male-senior' | 'hulhumale-senior' | 'local'>('all');

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingCell, setEditingCell] = useState<{ employeeId: string; date: string; type: 'IN' | 'OUT' | 'STATUS' } | null>(null);
  const [editedValue, setEditedValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingChanges, setPendingChanges] = useState<Array<{ employeeId: string; date: string; type: 'IN' | 'OUT' | 'STATUS'; value: string }>>([]);

  // FIRESTORE LIVE DATA
  useEffect(() => {
    let employeeLoaded = false;
    let attendanceLoaded = false;
    let leaveLoaded = false;

    const employeeUnsubscribe = onSnapshot(
      collection(db, "employees"),
      (snapshot) => {
        setEmployees(
          snapshot.docs.map((doc) => {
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
              country: String(
                d.country || ""
              ),
              status: String(
                d.status || "active"
              ),
            };
          })
        );

        employeeLoaded = true;
        if (attendanceLoaded && leaveLoaded) setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    const attendanceUnsubscribe = onSnapshot(
      collection(db, "attendance"),
      (snapshot) => {
        const attendanceData = snapshot.docs.map((doc) => {
          const d = doc.data();

          return {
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

        console.log('Attendance snapshot received:', attendanceData.length, 'records');
        console.log('Sample attendance record:', attendanceData[0]);

        setAttendance(attendanceData);

        attendanceLoaded = true;
        if (employeeLoaded && leaveLoaded) setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    const leaveUnsubscribe = onSnapshot(
      collection(db, "leave_requests"),
      (snapshot) => {
        const leaves = snapshot.docs.map((doc) => {
          const d = doc.data();
          return {
            employeeId: String(d.employeeId || ""),
            startDate: d.startDate?.toDate?.() || d.startDate || new Date(),
            endDate: d.endDate?.toDate?.() || d.endDate || new Date(),
            type: String(d.type || "").toLowerCase(),
            status: String(d.status || "").toLowerCase(),
          };
        });

        setLeaveRequests(leaves);

        leaveLoaded = true;
        if (employeeLoaded && attendanceLoaded) setLoading(false);
      },
      (err) => {
        console.error("Error loading leave requests:", err);
        leaveLoaded = true;
        if (employeeLoaded && attendanceLoaded) setLoading(false);
      }
    );

    return () => {
      employeeUnsubscribe();
      attendanceUnsubscribe();
      leaveUnsubscribe();
    };
  }, []);

  // SELECTED MONTH DATES
  const days = new Date(year, month, 0).getDate();

  const dates = useMemo(() => {
    let startDay = 1;
    let endDay = days;

    if (dateRange === 'first-half') {
      endDay = 15;
    } else if (dateRange === 'second-half') {
      startDay = 16;
    }

    return Array.from({ length: endDay - startDay + 1 }, (_, index) => {
      const day = startDay + index;
      const date = new Date(year, month - 1, day);

      return {
        day,
        date: `${year}-${pad(month)}-${pad(day)}`,
        weekday: date.toLocaleDateString("en-US", {
          weekday: "short",
        }),
      };
    });
  }, [year, month, days, dateRange]);

  // ATTENDANCE INDEX
  const attendanceMap = useMemo(() => {
    const map = new Map<string, Attendance>();

    attendance.forEach((item) => {
      // Try to find matching employee by employeeId from attendance record
      // Match by userId first, then by document id
      const employee = employees.find(e => e.userId === item.employeeId || e.id === item.employeeId);

      if (employee) {
        // Use the employee's userId as the key to ensure consistency
        map.set(`${employee.userId}_${item.date}`, item);
      } else {
        // Fallback: use the original employeeId if no match found
        map.set(`${item.employeeId}_${item.date}`, item);
        console.log('No employee found for attendance:', item.employeeId, item.date);
      }
    });

    console.log('Attendance map size:', map.size);
    console.log('Checking for MAD0697_2026-11-01:', map.get('MAD0697_2026-11-01'));

    return map;
  }, [attendance, employees]);

  // LEAVE INDEX
  const leaveMap = useMemo(() => {
    const map = new Map<string, LeaveRequest[]>();

    leaveRequests.forEach((request) => {
      // Include both approved and pending leave requests
      if (request.status !== 'approved' && request.status !== 'pending') return;

      const start = new Date(request.startDate);
      const end = new Date(request.endDate);
      const current = new Date(start);

      while (current <= end) {
        const dateStr = `${current.getFullYear()}-${pad(current.getMonth() + 1)}-${pad(current.getDate())}`;

        // Try to match by userId or document id
        const employee = employees.find(e =>
          e.userId === request.employeeId ||
          e.id === request.employeeId
        );
        if (employee) {
          const key = `${employee.userId}_${dateStr}`;

          if (!map.has(key)) {
            map.set(key, []);
          }
          map.get(key)!.push(request);
        } else {
          console.log('Employee not found for leave request:', request.employeeId);
        }

        current.setDate(current.getDate() + 1);
      }
    });

    return map;
  }, [leaveRequests, employees]);

  // Check if employee is on leave for a specific date
  function getLeaveStatus(employeeId: string, date: string): string | null {
    const leaves = leaveMap.get(`${employeeId}_${date}`);
    if (!leaves || leaves.length === 0) return null;

    const leave = leaves[0];
    const type = leave.type.toLowerCase();

    // Map leave types to status codes
    const typeMap: Record<string, string> = {
      'annual': 'AL',
      'medical': 'MC',
      'emergency': 'EL',
      'duty': 'OFF',
      'family': 'FL',
      'sick': 'SICK',
      'special': 'SP',
      'no pay': 'NL',
      'unpaid': 'NL',
      'off day': 'OFF',
      'off_day': 'OFF',
      'suspended': 'SUS',
      'half_day': 'HD',
      'maternity': 'AL',
      'paternity': 'AL',
      'compassionate': 'FL',
    };

    return typeMap[type] || type.toUpperCase();
  }

  // EMPLOYEE ATTENDANCE SUMMARY
  function getEmployeeSummary(employee: Employee) {
    const counts: Record<StatusCode, number> = {
      OFF: 0,
      MC: 0,
      EL: 0,
      AL: 0,
      SUS: 0,
      FL: 0,
      SICK: 0,
      HD: 0,
      AB: 0,
      NL: 0,
      SP: 0,
    };

    let presentDays = 0;
    let fridays = 0;

    dates.forEach((date) => {
      const record = attendanceMap.get(
        `${employee.userId}_${date.date}`
      );
      const leaveStatus = getLeaveStatus(employee.userId, date.date);

      // Check for leave status first (only from approved leave records)
      if (leaveStatus && isStatus(leaveStatus)) {
        counts[leaveStatus]++;
        return;
      }

      if (!record) return;

      if (isStatus(record.status)) {
        counts[record.status]++;

        // Only a recorded clock-in/out counts as present.
        // Status-only days are not counted as present.
        if (record.inTime || record.outTime) {
          presentDays++;
          if (date.weekday === "Fri") fridays++;
        }
      } else if (record.inTime || record.outTime) {
        presentDays++;

        if (date.weekday === "Fri") {
          fridays++;
        }
      }
    });

    return { presentDays, fridays, counts };
  }

  // Filter employees based on area selection
  const filteredEmployees = useMemo(() => {
    if (areaFilter === 'all') {
      return employees.filter(emp => (emp.status || 'active').toLowerCase() === 'active');
    }

    return employees.filter((e) => {
      const isActive = (e.status || 'active').toLowerCase() === 'active';
      const jobLevel = e.jobLevel?.toLowerCase() || '';
      const workSite = e.workSite?.toLowerCase() || '';
      const country = e.country?.toLowerCase() || '';

      switch (areaFilter) {
        case 'male-junior':
          return isActive && workSite.includes('male') && jobLevel.includes('junior');
        case 'hulhumale-junior':
          return isActive && workSite.includes('hulhumale') && jobLevel.includes('junior');
        case 'male-senior':
          return isActive && workSite.includes('male') && jobLevel.includes('senior');
        case 'hulhumale-senior':
          return isActive && workSite.includes('hulhumale') && jobLevel.includes('senior');
        case 'local':
          return isActive && (country.includes('maldives') || country.includes('mv'));
        default:
          return isActive;
      }
    });
  }, [employees, areaFilter]);

  // Group filtered employees by senior/junior for display
  const seniorEmployees = filteredEmployees.filter(
    (e) => classifyStaff(e.staffType) === "senior" || e.jobLevel?.toLowerCase().includes('senior')
  );

  const juniorEmployees = filteredEmployees.filter(
    (e) => classifyStaff(e.staffType) === "junior" || e.jobLevel?.toLowerCase().includes('junior')
  );

  const otherEmployeesFiltered = filteredEmployees.filter(
    (e) => !classifyStaff(e.staffType) && !e.jobLevel?.toLowerCase().includes('senior') && !e.jobLevel?.toLowerCase().includes('junior')
  );

  const monthName = new Date(year, month - 1).toLocaleString(
    "en-US",
    { month: "long" }
  );

  function getRecord(employee: Employee, date: string) {
    return attendanceMap.get(`${employee.userId}_${date}`);
  }

  function getDailyValue(
    employee: Employee,
    date: string,
    type: "IN" | "OUT"
  ) {
    const record = getRecord(employee, date);
    const leaveStatus = getLeaveStatus(employee.userId, date);

    // Check leave status first (only from approved leave records)
    if (leaveStatus && isStatus(leaveStatus)) {
      return leaveStatus;
    }

    if (!record) return "";

    // Status appears in both IN and OUT columns
    if (isStatus(record.status)) {
      return record.status;
    }

    if (type === "IN") return record.inTime;
    return record.outTime;
  }

  function printReport() {
    window.print();
  }

  const handleEditCell = (employeeId: string, date: string, type: 'IN' | 'OUT' | 'STATUS', currentValue: string) => {
    console.log('handleEditCell called with:', { employeeId, date, type, currentValue });

    // If there's an existing edit, save it to pending changes first
    if (editingCell) {
      const newValue = editedValue.trim();
      const existingIndex = pendingChanges.findIndex(
        c => c.employeeId === editingCell.employeeId && c.date === editingCell.date && c.type === editingCell.type
      );

      if (existingIndex >= 0) {
        const updated = [...pendingChanges];
        updated[existingIndex] = { ...editingCell, value: newValue };
        setPendingChanges(updated);
      } else {
        setPendingChanges([...pendingChanges, { ...editingCell, value: newValue }]);
      }
    }

    setEditingCell({ employeeId, date, type });
    setEditedValue(currentValue);
  };

  const handleCancelEdit = () => {
    setEditingCell(null);
    setEditedValue('');
  };

  const handleSaveCell = async (saveImmediate: boolean = false) => {
    if (!editingCell) return;

    const { employeeId, date, type } = editingCell;
    const newValue = editedValue.trim();

    console.log('Saving attendance:', { employeeId, date, type, newValue, saveImmediate });

    if (saveImmediate) {
      setSaving(true);
      try {
        const employee = employees.find(e => e.userId === employeeId);
        if (!employee) {
          alert('Employee not found');
          setSaving(false);
          return;
        }

        const q = query(
          collection(db, 'attendance'),
          where('employeeId', '==', employeeId),
          where('date', '==', Timestamp.fromDate(new Date(date + 'T00:00:00')))
        );
        const querySnapshot = await getDocs(q);

        console.log('Query result count:', querySnapshot.size);

        const isStatus = STATUS_CODES.includes(newValue.toUpperCase() as StatusCode);

        if (querySnapshot.empty) {
          const newDoc = await addDoc(collection(db, 'attendance'), {
            employeeId: employeeId,
            userId: employeeId,
            date: Timestamp.fromDate(new Date(date + 'T00:00:00')),
            inTime: type === 'IN' && !isStatus ? newValue : '',
            outTime: type === 'OUT' && !isStatus ? newValue : '',
            status: isStatus ? newValue.toUpperCase() : '',
            remarks: '',
            createdAt: Timestamp.now(),
          });
          console.log('Created new doc:', newDoc.id);
        } else {
          const docRef = doc(db, 'attendance', querySnapshot.docs[0].id);
          const existingData = querySnapshot.docs[0].data();
          console.log('Updating existing doc:', querySnapshot.docs[0].id, existingData);

          if (type === 'IN') {
            await updateDoc(docRef, {
              inTime: isStatus ? '' : newValue,
              status: isStatus ? newValue.toUpperCase() : existingData.status || '',
            });
          } else if (type === 'OUT') {
            await updateDoc(docRef, {
              outTime: isStatus ? '' : newValue,
              status: isStatus ? newValue.toUpperCase() : existingData.status || '',
            });
          } else {
            await updateDoc(docRef, {
              status: newValue.toUpperCase(),
            });
          }
        }

        setEditingCell(null);
        setEditedValue('');
        alert('Attendance updated successfully');

        // Update local state immediately to reflect the change
        setAttendance(prevAttendance => {
          return prevAttendance.map(att => {
            if (att.employeeId === employeeId && att.date === date) {
              const updated = { ...att };
              if (type === 'IN') {
                updated.inTime = isStatus ? '' : newValue;
                if (isStatus) updated.status = newValue.toUpperCase();
              } else if (type === 'OUT') {
                updated.outTime = isStatus ? '' : newValue;
                if (isStatus) updated.status = newValue.toUpperCase();
              } else {
                updated.status = newValue.toUpperCase();
              }
              console.log('Updated local attendance record:', updated);
              return updated;
            }
            return att;
          });
        });
      } catch (error) {
        console.error('Error saving attendance:', error);
        alert('Error saving attendance');
      } finally {
        setSaving(false);
      }
    } else {
      // Add to pending changes
      const existingIndex = pendingChanges.findIndex(
        c => c.employeeId === employeeId && c.date === date && c.type === type
      );

      if (existingIndex >= 0) {
        const updated = [...pendingChanges];
        updated[existingIndex] = { employeeId, date, type, value: newValue };
        setPendingChanges(updated);
      } else {
        setPendingChanges([...pendingChanges, { employeeId, date, type, value: newValue }]);
      }

      setEditingCell(null);
      setEditedValue('');
    }
  };

  const handleSaveAllChanges = async () => {
    if (pendingChanges.length === 0) {
      alert('No pending changes to save');
      return;
    }

    setSaving(true);
    try {
      for (const change of pendingChanges) {
        const { employeeId, date, type, value } = change;
        const employee = employees.find(e => e.userId === employeeId);
        if (!employee) continue;

        const q = query(
          collection(db, 'attendance'),
          where('employeeId', '==', employeeId),
          where('date', '==', Timestamp.fromDate(new Date(date + 'T00:00:00')))
        );
        const querySnapshot = await getDocs(q);

        const isStatus = STATUS_CODES.includes(value.toUpperCase() as StatusCode);

        if (querySnapshot.empty) {
          await addDoc(collection(db, 'attendance'), {
            employeeId: employeeId,
            userId: employeeId,
            date: Timestamp.fromDate(new Date(date)),
            inTime: type === 'IN' && !isStatus ? value : '',
            outTime: type === 'OUT' && !isStatus ? value : '',
            status: isStatus ? value.toUpperCase() : '',
            remarks: '',
            createdAt: Timestamp.now(),
          });
        } else {
          const docRef = doc(db, 'attendance', querySnapshot.docs[0].id);
          const existingData = querySnapshot.docs[0].data();

          if (type === 'IN') {
            await updateDoc(docRef, {
              inTime: isStatus ? '' : value,
              status: isStatus ? value.toUpperCase() : existingData.status || '',
            });
          } else if (type === 'OUT') {
            await updateDoc(docRef, {
              outTime: isStatus ? '' : value,
              status: isStatus ? value.toUpperCase() : existingData.status || '',
            });
          } else {
            await updateDoc(docRef, {
              status: value.toUpperCase(),
            });
          }
        }
      }

      setPendingChanges([]);
      alert(`${pendingChanges.length} attendance records updated successfully`);
    } catch (error) {
      console.error('Error saving all changes:', error);
      alert('Error saving all changes');
    } finally {
      setSaving(false);
    }
  };

  // Map Firestore data to Excel export structure
  function mapToExportFormat(employees: Employee[]): StaffAttendance[] {
    return employees.map((employee) => {
      const attendance: Record<number, { inTime?: string; outTime?: string; status?: string }> = {};
      const summary = getEmployeeSummary(employee);

      dates.forEach((date) => {
        const record = getRecord(employee, date.date);
        const leaveStatus = getLeaveStatus(employee.userId, date.date);

        if (leaveStatus && isStatus(leaveStatus)) {
          attendance[date.day] = {
            status: leaveStatus,
          };
        } else if (record) {
          attendance[date.day] = {
            inTime: record.inTime || undefined,
            outTime: record.outTime || undefined,
            status: isStatus(record.status) ? record.status : undefined,
          };
        }
      });

      return {
        userId: employee.userId,
        name: employee.name,
        attendance,
        summary: {
          presentDays: summary.presentDays,
          fridays: summary.fridays,
          OFF: summary.counts.OFF,
          MC: summary.counts.MC,
          EL: summary.counts.EL,
          AL: summary.counts.AL,
          SUS: summary.counts.SUS,
          FL: summary.counts.FL,
          SICK: summary.counts.SICK,
          HD: summary.counts.HD,
          AB: summary.counts.AB,
          NL: summary.counts.NL,
          SP: summary.counts.SP,
          remarks: "",
        },
      };
    });
  }

  async function handleDownloadExcel() {
    const seniorStaff = mapToExportFormat(seniorEmployees);
    const juniorStaff = mapToExportFormat(juniorEmployees);

    await exportMonthlyAttendanceExcel({
      month: month - 1, // Convert to 0-indexed month
      year,
      seniorStaff,
      juniorStaff,
    });
  }

  function renderSection(
    title: string,
    list: Employee[],
    startingNumber: number
  ) {
    return (
      <section className="excel-section">
        <h2 className="excel-title">
          ATTENDANCE FOR {monthName.toUpperCase()} {year}
          {" - "}{title}
        </h2>

        <table className="excel-table">
          <thead>
            <tr className="weekday-row">
              <th colSpan={3}>{title}</th>

              {dates.map((date) => (
                <th
                  colSpan={2}
                  key={date.date}
                  className={date.weekday === "Fri" ? "friday" : ""}
                >
                  {date.weekday}
                </th>
              ))}

              <th colSpan={2}>Attendance Summary</th>
              <th colSpan={STATUS_CODES.length + 1}>Status Summary</th>
            </tr>

            <tr className="date-row">
              <th rowSpan={2}>S NO</th>
              <th rowSpan={2}>User ID</th>
              <th rowSpan={2}>Name</th>

              {dates.map((date) => (
                <th colSpan={2} key={date.date}>
                  {pad(date.day)}
                  <br />
                  {pad(month)}-{year}
                </th>
              ))}

              <th rowSpan={2}>Present Days</th>
              <th rowSpan={2}>Fridays</th>

              {STATUS_CODES.map((code) => (
                <th rowSpan={2} key={code}>{code}</th>
              ))}

              <th rowSpan={2}>Remarks</th>
            </tr>

            <tr className="inout-row">
              {dates.map((date) => (
                <React.Fragment key={date.date}>
                  <th>IN</th>
                  <th>OUT</th>
                </React.Fragment>
              ))}
            </tr>
          </thead>

          <tbody>
            {list.map((employee, index) => {
              const summary = getEmployeeSummary(employee);

              return (
                <tr key={employee.id}>
                  <td>{startingNumber + index}</td>
                  <td>{employee.userId}</td>
                  <td className="name-cell">{employee.name}</td>

                  {dates.map((date) => {
                    const inValue = getDailyValue(
                      employee, date.date, "IN"
                    );
                    const outValue = getDailyValue(
                      employee, date.date, "OUT"
                    );

                    const isEditingIn = editingCell?.employeeId === employee.userId && editingCell?.date === date.date && editingCell?.type === 'IN';
                    const isEditingOut = editingCell?.employeeId === employee.userId && editingCell?.date === date.date && editingCell?.type === 'OUT';

                    return (
                      <React.Fragment key={date.date}>
                        <td className={
                          isStatus(inValue) ? "status-cell" : ""
                        }>
                          {isEditingIn ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editedValue}
                                onChange={(e) => setEditedValue(e.target.value)}
                                className="w-16 px-1 py-0.5 border border-gray-300 rounded text-xs"
                                autoFocus
                              />
                              <button
                                onClick={() => handleSaveCell(true)}
                                disabled={saving}
                                className="text-green-600 hover:text-green-700"
                              >
                                <Save size={14} />
                              </button>
                              <button
                                onClick={handleCancelEdit}
                                className="text-red-600 hover:text-red-700"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 group">
                              <span className="cursor-pointer hover:bg-gray-100 px-1 rounded" onClick={() => handleEditCell(employee.userId, date.date, 'IN', inValue)}>
                                {inValue}
                              </span>
                              <Edit2 size={12} className="opacity-0 group-hover:opacity-100 text-gray-400 cursor-pointer" onClick={() => handleEditCell(employee.userId, date.date, 'IN', inValue)} />
                            </div>
                          )}
                        </td>
                        <td>
                          {isEditingOut ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editedValue}
                                onChange={(e) => setEditedValue(e.target.value)}
                                className="w-16 px-1 py-0.5 border border-gray-300 rounded text-xs"
                                autoFocus
                              />
                              <button
                                onClick={() => handleSaveCell(true)}
                                disabled={saving}
                                className="text-green-600 hover:text-green-700"
                              >
                                <Save size={14} />
                              </button>
                              <button
                                onClick={handleCancelEdit}
                                className="text-red-600 hover:text-red-700"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 group">
                              <span className="cursor-pointer hover:bg-gray-100 px-1 rounded" onClick={() => handleEditCell(employee.userId, date.date, 'OUT', outValue)}>
                                {outValue}
                              </span>
                              <Edit2 size={12} className="opacity-0 group-hover:opacity-100 text-gray-400 cursor-pointer" onClick={() => handleEditCell(employee.userId, date.date, 'OUT', outValue)} />
                            </div>
                          )}
                        </td>
                      </React.Fragment>
                    );
                  })}

                  <td className="summary-cell">
                    {summary.presentDays}
                  </td>
                  <td className="summary-cell">
                    {summary.fridays}
                  </td>

                  {STATUS_CODES.map((code) => (
                    <td key={code} className="summary-cell">
                      {summary.counts[code]}
                    </td>
                  ))}

                  <td className="remarks-cell">
                    {dates.map((date) => {
                      const record = getRecord(employee, date.date);
                      return record?.remarks
                        ? `${date.day}: ${record.remarks}; ` 
                        : "";
                    }).join("")}
                  </td>
                </tr>
              );
            })}

            {list.length === 0 && (
              <tr>
                <td colSpan={3 + days * 2 + 2 + STATUS_CODES.length + 1}>
                  No employees found in this staff category.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="approval-section">
          <div>
            <strong>Prepared By:</strong>
            <p>Lila Ibrahim</p>
            <span>HR Executive</span>
          </div>

          <div>
            <strong>Checked By:</strong>
            <p>Hussain Mahir</p>
            <span>Office Manager</span>
          </div>

          <div>
            <strong>Approved By:</strong>
            <p>Moosa Ahmed</p>
            <span>Chairman</span>
          </div>
        </div>

        <div className="status-legend">
          <strong>Attendance Status Legend</strong>
          <div>
            {[
              ["OFF", "Off Day"],
              ["MC", "Medical Certificate"],
              ["EL", "Emergency Leave"],
              ["AL", "Annual Leave"],
              ["SUS", "Suspended"],
              ["FL", "Family Leave"],
              ["SICK", "Sick Leave"],
              ["HD", "Half Day"],
              ["AB", "Absent"],
              ["NL", "No Pay Leave"],
              ["SP", "Special Leave"],
            ].map(([code, label]) => (
              <span key={code}>
                {label} — <b>{code}</b>
              </span>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="excel-report">
      <div className="report-controls no-print">
        <div>
          <h2 className="text-xl sm:text-2xl">Monthly Attendance Excel Report</h2>
          <p>Foreign senior and junior staff attendance</p>
        </div>

        <div className="report-actions flex flex-col sm:flex-row gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option value={i + 1} key={i}>
                {new Date(2000, i).toLocaleString("en-US", {
                  month: "long",
                })}
              </option>
            ))}
          </select>

          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          />

          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as 'full' | 'first-half' | 'second-half')}
          >
            <option value="full">Full Month</option>
            <option value="first-half">1 - 15</option>
            <option value="second-half">16 - End</option>
          </select>

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value as 'all' | 'male-junior' | 'hulhumale-junior' | 'male-senior' | 'hulhumale-senior' | 'local')}
          >
            <option value="all">All Areas</option>
            <option value="male-junior">Male Junior</option>
            <option value="hulhumale-junior">Hulhumale Junior</option>
            <option value="male-senior">Male Senior</option>
            <option value="hulhumale-senior">Hulhumale Senior</option>
            <option value="local">Local (Maldives)</option>
          </select>

          <button onClick={printReport}>
            Print / Save PDF
          </button>

          <button onClick={handleDownloadExcel} disabled={loading}>
            <Download size={18} />
            Download Excel
          </button>

          {pendingChanges.length > 0 && (
            <button
              onClick={handleSaveAllChanges}
              disabled={saving}
              className="bg-green-600 text-white hover:bg-green-700"
            >
              <Save size={18} />
              Save All ({pendingChanges.length})
            </button>
          )}
        </div>
      </div>

      {loading && <p className="no-print">Loading Firestore records...</p>}
      {error && <p className="no-print error">{error}</p>}

      {!loading && !error && (
        <div className="no-print">
          <p>
            Senior foreign staff: {seniorEmployees.length}
            {" | "}
            Junior foreign staff: {juniorEmployees.length}
            {" | "}
            Other staff: {otherEmployeesFiltered.length}
          </p>
        </div>
      )}

      {!loading && !error && (
        <div className="excel-preview">
          {renderSection(
            "MALE SENIOR FOREIGN STAFFS",
            seniorEmployees,
            1
          )}

          {renderSection(
            "MALE JUNIOR FOREIGN STAFFS",
            juniorEmployees,
            seniorEmployees.length + 1
          )}

          {renderSection(
            "OTHER STAFF",
            otherEmployeesFiltered,
            seniorEmployees.length + juniorEmployees.length + 1
          )}
        </div>
      )}
    </div>
  );
}
