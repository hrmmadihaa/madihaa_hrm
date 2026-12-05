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

    leaveRequests.forEach((request) => {
      if (request.status !== 'approved' && request.status !== 'pending') return;

      const start = new Date(request.startDate);
      const end = new Date(request.endDate);
      const current = new Date(start);

      while (current <= end) {
        const dateStr = `${current.getFullYear()}-${pad(current.getMonth() + 1)}-${pad(current.getDate())}`;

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
    };

    let presentDays = 0;
    let fridays = 0;

    dates.forEach((date) => {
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
