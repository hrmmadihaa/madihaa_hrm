import React, { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  addDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import "./MonthlyAttendanceExcel.css";

console.log('=== ATTENDANCE HISTORY REPORT LOADED - NEW CODE VERSION ===');

const STATUS_CODES = [
  "OFF", "MC", "EL", "AL", "SUS", "FL",
  "SICK", "HD", "AB", "NL", "SP", "N/A",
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
  joinDate?: Date;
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

export default function AttendanceHistoryReport() {
  const now = new Date();

  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [dateRange, setDateRange] = useState<'full' | 'first-half' | 'second-half'>('full');
  const [areaFilter, setAreaFilter] = useState<'all' | 'male-junior' | 'hulhumale-junior' | 'male-senior' | 'hulhumale-senior' | 'local'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // FIRESTORE LIVE DATA
  useEffect(() => {
    let employeeLoaded = false;
    let attendanceLoaded = false;
    let leaveLoaded = false;

    const employeeUnsubscribe = onSnapshot(
      collection(db, "employees"),
      (snapshot) => {
        const empData = snapshot.docs.map((doc) => {
          const d = doc.data();

          // Helper function to convert date from Firestore Timestamp or plain object
          const convertDate = (dateField: any): Date | undefined => {
            if (!dateField) return undefined;
            if (dateField?.toDate && typeof dateField.toDate === 'function') {
              return dateField.toDate();
            }
            if (dateField && typeof dateField === 'object' && 'seconds' in dateField && 'nanoseconds' in dateField) {
              return new Date(dateField.seconds * 1000 + dateField.nanoseconds / 1000000);
            }
            if (dateField instanceof Date) {
              return dateField;
            }
            if (typeof dateField === 'string') {
              return new Date(dateField);
            }
            return undefined;
          };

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
            joinDate: convertDate(d.joinDate || d.hireDate || d.dateOfJoining || d.joinedAt),
          };
        });

        console.log('Employees loaded:', empData.length);
        const mad0632 = empData.find(e => e.userId === 'MAD0632');
        const mad0809 = empData.find(e => e.userId === 'MAD0809');
        const mad0806 = empData.find(e => e.userId === 'MAD0806');
        const mad0813 = empData.find(e => e.userId === 'MAD0813');
        console.log('MAD0632 employee:', mad0632);
        console.log('MAD0809 employee:', mad0809);
        console.log('MAD0806 employee:', mad0806);
        console.log('MAD0813 employee:', mad0813);
        // Search for any employee with "Shalini" in the name
        const shalini = empData.find(e => e.name?.toLowerCase().includes('shalini'));
        console.log('Shalini employee:', shalini);
        if (mad0813) {
          console.log('MAD0813 joinDate:', mad0813.joinDate);
          console.log('MAD0813 staffType:', mad0813.staffType);
          console.log('MAD0813 jobLevel:', mad0813.jobLevel);
          console.log('MAD0813 workSite:', mad0813.workSite);
          // Check classification
          const staffTypeLower = mad0813.staffType?.toLowerCase() || '';
          const jobLevelLower = mad0813.jobLevel?.toLowerCase() || '';
          console.log('MAD0813 classification check:', {
            staffTypeLower,
            jobLevelLower,
            staffTypeIncludesSenior: staffTypeLower.includes('senior'),
            jobLevelIncludesSenior: jobLevelLower.includes('senior'),
            classifyStaffResult: classifyStaff(mad0813.staffType),
            status: mad0813.status,
            isActive: mad0813.status === 'active',
            workSite: mad0813.workSite
          });
        }
        if (mad0806) {
          console.log('MAD0806 joinDate:', mad0806.joinDate);
          console.log('MAD0806 staffType:', mad0806.staffType);
          console.log('MAD0806 jobLevel:', mad0806.jobLevel);
          console.log('MAD0806 workSite:', mad0806.workSite);
          // Check classification
          const staffTypeLower = mad0806.staffType?.toLowerCase() || '';
          const jobLevelLower = mad0806.jobLevel?.toLowerCase() || '';
          console.log('MAD0806 classification check:', {
            staffTypeLower,
            jobLevelLower,
            staffTypeIncludesSenior: staffTypeLower.includes('senior'),
            jobLevelIncludesSenior: jobLevelLower.includes('senior'),
            classifyStaffResult: classifyStaff(mad0806.staffType),
            status: mad0806.status,
            isActive: (mad0806.status || 'active').toLowerCase() === 'active',
            workSite: mad0806.workSite
          });
        } else {
          console.log('MAD0806 not found in employee list');
        }
        if (mad0809) {
          console.log('MAD0809 joinDate:', mad0809.joinDate);
          console.log('MAD0809 staffType:', mad0809.staffType);
          console.log('MAD0809 jobLevel:', mad0809.jobLevel);
          console.log('MAD0809 workSite:', mad0809.workSite);
          // Check classification
          const staffTypeLower = mad0809.staffType?.toLowerCase() || '';
          const jobLevelLower = mad0809.jobLevel?.toLowerCase() || '';
          console.log('MAD0809 classification check:', {
            staffTypeLower,
            jobLevelLower,
            staffTypeIncludesSenior: staffTypeLower.includes('senior'),
            jobLevelIncludesSenior: jobLevelLower.includes('senior'),
            classifyStaffResult: classifyStaff(mad0809.staffType),
            status: mad0809.status,
            isActive: (mad0809.status || 'active').toLowerCase() === 'active',
            workSite: mad0809.workSite
          });
          // Check filtering status
          console.log('MAD0809 filtering check:', {
            inFiltered: empData.includes(mad0809),
            inSenior: empData.filter(e => classifyStaff(e.staffType) === "senior" || e.jobLevel?.toLowerCase().includes('senior')).includes(mad0809),
            inJunior: empData.filter(e => classifyStaff(e.staffType) === "junior" || e.jobLevel?.toLowerCase().includes('junior')).includes(mad0809),
            inOther: empData.filter(e => !classifyStaff(e.staffType) && !e.jobLevel?.toLowerCase().includes('senior') && !e.jobLevel?.toLowerCase().includes('junior')).includes(mad0809)
          });
        } else {
          console.log('MAD0809 not found in employee list');
        }
        if (mad0806) {
          // Check filtering status
          console.log('MAD0806 filtering check:', {
            inFiltered: empData.includes(mad0806),
            inSenior: empData.filter(e => classifyStaff(e.staffType) === "senior" || e.jobLevel?.toLowerCase().includes('senior')).includes(mad0806),
            inJunior: empData.filter(e => classifyStaff(e.staffType) === "junior" || e.jobLevel?.toLowerCase().includes('junior')).includes(mad0806),
            inOther: empData.filter(e => !classifyStaff(e.staffType) && !e.jobLevel?.toLowerCase().includes('senior') && !e.jobLevel?.toLowerCase().includes('junior')).includes(mad0806)
          });
        }
        if (mad0813) {
          // Check filtering status
          console.log('MAD0813 filtering check:', {
            inFiltered: empData.includes(mad0813),
            inSenior: empData.filter(e => classifyStaff(e.staffType) === "senior" || e.jobLevel?.toLowerCase().includes('senior')).includes(mad0813),
            inJunior: empData.filter(e => classifyStaff(e.staffType) === "junior" || e.jobLevel?.toLowerCase().includes('junior')).includes(mad0813),
            inOther: empData.filter(e => !classifyStaff(e.staffType) && !e.jobLevel?.toLowerCase().includes('senior') && !e.jobLevel?.toLowerCase().includes('junior')).includes(mad0813)
          });
        }
        setEmployees(empData);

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
        let attendanceData: Attendance[] = [];
        attendanceData = snapshot.docs.map((doc) => {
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
          const empId = String(d.employeeId || d.userId || d.empId || d.staffId || "");
          if (empId === 'GDu3JJvaoLwFARemh4lW') {
            console.log('MAD0632 leave request found - RAW DATA:', {
              docId: doc.id,
              type: d.type,
              status: d.status,
              startDate: d.startDate,
              startDateStringified: JSON.stringify(d.startDate),
              startDateType: typeof d.startDate,
              startDateHasToDate: typeof d.startDate?.toDate === 'function',
              endDate: d.endDate,
              endDateStringified: JSON.stringify(d.endDate),
              endDateType: typeof d.endDate,
              endDateHasToDate: typeof d.endDate?.toDate === 'function'
            });
          }
          // Helper function to convert date from Firestore Timestamp or plain object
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

        console.log('Leave requests_loaded:', leaves.length);
        const mad0632Leaves = leaves.filter(l => l.employeeId === 'GDu3JJvaoLwFARemh4lW');
        console.log('MAD0632 leaves (by doc ID):', mad0632Leaves);
        if (mad0632Leaves.length > 0) {
          mad0632Leaves.forEach(l => {
            console.log('MAD0632 leave details:', {
              type: l.type,
              status: l.status,
              startDate: l.startDate,
              endDate: l.endDate
            });
          });
        }
        setLeaveRequests(leaves);

        leaveLoaded = true;
        if (employeeLoaded && attendanceLoaded) setLoading(false);
      },
      () => {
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

  // LEAVE INDEX
  const leaveMap = useMemo(() => {
    const map = new Map<string, LeaveRequest[]>();

    // Create a mapping from employee document ID to userId
    const empDocIdToUserId = new Map<string, string>();
    employees.forEach(e => {
      empDocIdToUserId.set(e.id, e.userId);
    });

    console.log('Employee doc ID to userId map:', Array.from(empDocIdToUserId.entries()).slice(0, 5));

    leaveRequests.forEach((request) => {
      if (request.status !== 'approved' && request.status !== 'pending') return;

      const start = new Date(request.startDate);
      const end = new Date(request.endDate);
      const current = new Date(start);

      while (current <= end) {
        const dateStr = `${current.getFullYear()}-${pad(current.getMonth() + 1)}-${pad(current.getDate())}`;

        // Try to find employee by userId first
        let employee = employees.find(e => e.userId === request.employeeId);

        // If not found, the employeeId might be the employee document ID
        if (!employee) {
          const actualUserId = empDocIdToUserId.get(request.employeeId);
          console.log('Looking up employeeId:', request.employeeId, '-> actualUserId:', actualUserId);
          if (actualUserId) {
            employee = employees.find(e => e.userId === actualUserId);
          }
        }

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

  function getLeaveStatus(employeeId: string, date: string): string | null {
    const leaves = leaveMap.get(`${employeeId}_${date}`);
    if (!leaves || leaves.length === 0) return null;

    const leave = leaves[0];
    const type = leave.type.toLowerCase();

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
      "N/A": 0,
    };

    let presentDays = 0;
    let fridays = 0;

    dates.forEach((date) => {
      // Check if date is before employee's join date
      if (employee.joinDate) {
        const cellDate = new Date(date.date);
        const joinDate = new Date(employee.joinDate);
        joinDate.setHours(0, 0, 0, 0);
        cellDate.setHours(0, 0, 0, 0);

        if (cellDate < joinDate) {
          counts["N/A"]++;
          return;
        }
      }

      const record = attendanceMap.get(
        `${employee.userId}_${date.date}`
      );
      const leaveStatus = getLeaveStatus(employee.userId, date.date);

      if (leaveStatus && isStatus(leaveStatus)) {
        counts[leaveStatus]++;
        return;
      }

      if (!record) return;

      if (isStatus(record.status)) {
        counts[record.status]++;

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

  const filteredEmployees = useMemo(() => {
    let result = employees;

    if (areaFilter !== 'all') {
      result = result.filter((e) => {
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
    } else {
      result = result.filter(emp => (emp.status || 'active').toLowerCase() === 'active');
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(emp => 
        emp.name.toLowerCase().includes(term) ||
        emp.userId.toLowerCase().includes(term)
      );
    }

    return result;
  }, [employees, areaFilter, searchTerm]);

  const seniorEmployees = filteredEmployees.filter(
    (e) => classifyStaff(e.staffType) === "senior" || e.jobLevel?.toLowerCase().includes('senior')
  );

  const juniorEmployees = filteredEmployees.filter(
    (e) => classifyStaff(e.staffType) === "junior" || e.jobLevel?.toLowerCase().includes('junior')
  );

  const otherEmployeesFiltered = filteredEmployees.filter(
    (e) => !classifyStaff(e.staffType) && !e.jobLevel?.toLowerCase().includes('senior') && !e.jobLevel?.toLowerCase().includes('junior')
  );

  // MAD0809 debug - direct logging
  console.log('DEBUG: Body check - employees.length =', employees.length);
  if (employees.length > 0) {
    const mad0809 = employees.find(e => e.userId === 'MAD0809');
    if (mad0809) {
      console.log('=== MAD0809 DEBUG (BODY) ===');
      console.log('Employee:', mad0809.userId, mad0809.name);
      console.log('joinDate:', mad0809.joinDate);
      console.log('staffType:', mad0809.staffType);
      console.log('jobLevel:', mad0809.jobLevel);
      console.log('inFiltered:', filteredEmployees.includes(mad0809));
      console.log('inSenior:', seniorEmployees.includes(mad0809));
      console.log('inJunior:', juniorEmployees.includes(mad0809));
      console.log('inOther:', otherEmployeesFiltered.includes(mad0809));
      console.log('=== END MAD0809 DEBUG ===');
    }
    const mad0806 = employees.find(e => e.userId === 'MAD0806');
    if (mad0806) {
      console.log('=== MAD0806 DEBUG (BODY) ===');
      console.log('Employee:', mad0806.userId, mad0806.name);
      console.log('joinDate:', mad0806.joinDate);
      console.log('staffType:', mad0806.staffType);
      console.log('jobLevel:', mad0806.jobLevel);
      console.log('inFiltered:', filteredEmployees.includes(mad0806));
      console.log('inSenior:', seniorEmployees.includes(mad0806));
      console.log('inJunior:', juniorEmployees.includes(mad0806));
      console.log('inOther:', otherEmployeesFiltered.includes(mad0806));
      console.log('=== END MAD0806 DEBUG ===');
    }
    const mad0813 = employees.find(e => e.userId === 'MAD0813');
    if (mad0813) {
      console.log('=== MAD0813 DEBUG (BODY) ===');
      console.log('Employee:', mad0813.userId, mad0813.name);
      console.log('joinDate:', mad0813.joinDate);
      console.log('staffType:', mad0813.staffType);
      console.log('jobLevel:', mad0813.jobLevel);
      console.log('inFiltered:', filteredEmployees.includes(mad0813));
      console.log('inSenior:', seniorEmployees.includes(mad0813));
      console.log('inJunior:', juniorEmployees.includes(mad0813));
      console.log('inOther:', otherEmployeesFiltered.includes(mad0813));
      console.log('=== END MAD0813 DEBUG ===');
    }
  }

  // Full MAD0809 debug - run after employees are loaded
  useEffect(() => {
    console.log('=== USEEFFECT TRIGGERED ===', employees.length);
    console.log('DEBUG: employees.length =', employees.length);
    const mad0809 = employees.find(e => e.userId === 'MAD0809');
    console.log('DEBUG: mad0809 found =', !!mad0809);
    if (mad0809) {
      console.log('=== MAD0809 FULL DEBUG ===');
      console.log('1. Employee loaded:', {
        userId: mad0809.userId,
        name: mad0809.name,
        staffType: mad0809.staffType,
        jobLevel: mad0809.jobLevel,
        workSite: mad0809.workSite,
        hasJoinDate: !!mad0809.joinDate,
        joinDate: mad0809.joinDate?.toISOString()
      });
      console.log('2. Classification:', {
        classifyResult: classifyStaff(mad0809.staffType),
        staffTypeLower: mad0809.staffType?.toLowerCase(),
        jobLevelLower: mad0809.jobLevel?.toLowerCase()
      });
      console.log('3. Filtering status:', {
        totalEmployees: employees.length,
        filteredCount: filteredEmployees.length,
        inFiltered: filteredEmployees.includes(mad0809),
        areaFilter,
        searchTerm
      });
      console.log('4. Category assignment:', {
        inSenior: seniorEmployees.includes(mad0809),
        inJunior: juniorEmployees.includes(mad0809),
        inOther: otherEmployeesFiltered.includes(mad0809),
        seniorCount: seniorEmployees.length,
        juniorCount: juniorEmployees.length,
        otherCount: otherEmployeesFiltered.length
      });
      console.log('5. Date range:', {
        month,
        year,
        dateRange,
        monthName: new Date(year, month - 1).toLocaleString('en-US', { month: 'long' })
      });
      console.log('=== END MAD0809 DEBUG ===');
    }
    const mad0813 = employees.find(e => e.userId === 'MAD0813');
    if (mad0813) {
      console.log('=== MAD0813 FULL DEBUG ===');
      console.log('1. Employee loaded:', {
        userId: mad0813.userId,
        name: mad0813.name,
        staffType: mad0813.staffType,
        jobLevel: mad0813.jobLevel,
        workSite: mad0813.workSite,
        hasJoinDate: !!mad0813.joinDate,
        joinDate: mad0813.joinDate?.toISOString()
      });
      console.log('2. Classification:', {
        classifyResult: classifyStaff(mad0813.staffType),
        staffTypeLower: mad0813.staffType?.toLowerCase(),
        jobLevelLower: mad0813.jobLevel?.toLowerCase()
      });
      console.log('3. Filtering status:', {
        totalEmployees: employees.length,
        filteredCount: filteredEmployees.length,
        inFiltered: filteredEmployees.includes(mad0813),
        areaFilter,
        searchTerm
      });
      console.log('4. Category assignment:', {
        inSenior: seniorEmployees.includes(mad0813),
        inJunior: juniorEmployees.includes(mad0813),
        inOther: otherEmployeesFiltered.includes(mad0813),
        seniorCount: seniorEmployees.length,
        juniorCount: juniorEmployees.length,
        otherCount: otherEmployeesFiltered.length
      });
      console.log('5. Date range:', {
        month,
        year,
        dateRange,
        monthName: new Date(year, month - 1).toLocaleString('en-US', { month: 'long' })
      });
      console.log('=== END MAD0813 DEBUG ===');
    }
  }, [employees]);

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
    // Check if date is before employee's join date
    if (employee.joinDate) {
      // Parse the date string (format: "2026-12-01") in local timezone
      const [yearStr, monthStr, dayStr] = date.split('-');
      const cellDate = new Date(parseInt(yearStr), parseInt(monthStr) - 1, parseInt(dayStr));
      const joinDate = new Date(employee.joinDate);
      // Set joinDate to start of day for accurate comparison
      joinDate.setHours(0, 0, 0, 0);
      cellDate.setHours(0, 0, 0, 0);

      if (employee.userId === 'MAD0813') {
        console.log('MAD0813 date check:', {
          date,
          cellDate: cellDate.toISOString(),
          joinDate: joinDate.toISOString(),
          cellDateBeforeJoin: cellDate < joinDate,
          result: cellDate < joinDate ? 'N/A' : 'continue'
        });
      }

      if (cellDate < joinDate) {
        return "N/A";
      }
    }

    const record = getRecord(employee, date);
    const leaveStatus = getLeaveStatus(employee.userId, date);

    if (leaveStatus && isStatus(leaveStatus)) {
      return leaveStatus;
    }

    if (!record) return "";

    if (isStatus(record.status)) {
      return record.status;
    }

    if (type === "IN") return record.inTime;
    return record.outTime;
  }

  function printReport() {
    window.print();
  }

  // Handle cell edit
  const handleCellEdit = async (
    employee: Employee,
    date: string,
    type: "IN" | "OUT",
    value: string
  ) => {
    const record = getRecord(employee, date);
    const leaveStatus = getLeaveStatus(employee.userId, date);

    // Don't edit if it's a leave status
    if (leaveStatus && isStatus(leaveStatus)) {
      showSaveMessage("Cannot edit leave status");
      return;
    }

    try {
      if (record && record.id) {
        // Update existing record
        const updateData: any = {};
        if (type === "IN") {
          updateData.inTime = value;
          updateData.checkInTime = value;
        } else {
          updateData.outTime = value;
          updateData.checkOutTime = value;
        }
        updateData.lastUpdated = new Date();

        await updateDoc(doc(db, "attendance", record.id), updateData);
        showSaveMessage("Updated successfully");
      } else {
        // Create new record
        const newRecord: any = {
          employeeId: employee.userId,
          date: date,
          lastUpdated: new Date(),
        };
        if (type === "IN") {
          newRecord.inTime = value;
          newRecord.checkInTime = value;
        } else {
          newRecord.outTime = value;
          newRecord.checkOutTime = value;
        }
        await addDoc(collection(db, "attendance"), newRecord);
        showSaveMessage("Created successfully");
      }
    } catch (error) {
      console.error("Error saving record:", error);
      showSaveMessage("Error saving record");
    }
  };

  const showSaveMessage = (msg: string) => {
    setSaveMessage(msg);
    setTimeout(() => setSaveMessage(null), 3000);
  };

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

              if (employee.userId === 'MAD0809') {
                console.log('MAD0809 being rendered in table:', {
                  userId: employee.userId,
                  name: employee.name,
                  hasJoinDate: !!employee.joinDate,
                  joinDate: employee.joinDate?.toISOString()
                });
              }
              if (employee.userId === 'MAD0806') {
                console.log('MAD0806 being rendered in table:', {
                  userId: employee.userId,
                  name: employee.name,
                  hasJoinDate: !!employee.joinDate,
                  joinDate: employee.joinDate?.toISOString()
                });
              }
              if (employee.userId === 'MAD0813') {
                console.log('MAD0813 being rendered in table:', {
                  userId: employee.userId,
                  name: employee.name,
                  hasJoinDate: !!employee.joinDate,
                  joinDate: employee.joinDate?.toISOString()
                });
              }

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
                    const leaveStatus = getLeaveStatus(employee.userId, date.date);
                    const isLeave = leaveStatus && isStatus(leaveStatus);

                    return (
                      <React.Fragment key={date.date}>
                        <td className={
                          isStatus(inValue) ? "status-cell" : ""
                        }>
                          {isLeave ? (
                            inValue
                          ) : (
                            <input
                              type="time"
                              value={inValue}
                              onChange={(e) => handleCellEdit(employee, date.date, "IN", e.target.value)}
                              className="editable-cell"
                              step="60"
                            />
                          )}
                        </td>
                        <td>
                          {isLeave ? (
                            outValue
                          ) : (
                            <input
                              type="time"
                              value={outValue}
                              onChange={(e) => handleCellEdit(employee, date.date, "OUT", e.target.value)}
                              className="editable-cell"
                              step="60"
                            />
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
                <td colSpan={3 + days * 2 + 2 + 1}>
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
              ["N/A", "Before Join Date"],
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
          <h2 className="text-xl sm:text-2xl">Attendance History Report (Editable)</h2>
          <p>Edit attendance directly in the table</p>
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

          <input
            type="text"
            placeholder="Search name or ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-48"
          />

          <button onClick={printReport}>
            Print / Save PDF
          </button>

          {saveMessage && (
            <div className={`save-message ${saveMessage.includes("Error") ? "error" : "success"}`}>
              {saveMessage}
            </div>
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
