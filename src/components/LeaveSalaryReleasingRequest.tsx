import React, { useEffect, useMemo, useState } from "react";
import { collection, getDocs, addDoc, Timestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { formatDate } from "../lib/dateUtils";
import { getLeaveRequests } from "../lib/leave";

type Employee = {
  id: string;
  staffId: string;
  name: string;
  occupation: string;
  site: string;
  wpNo?: string;
  employeeId?: string;
  nationality?: string;
  joinDate?: Date;
};

type YearMonth = {
  year: string;
  month: string;
};

type RequestData = {
  requestType: 'upon_return' | 'leave_salary_advance';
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
  selectedYearMonths?: YearMonth[]; // Array of year-month pairs (e.g., [{ year: "2024", month: "January" }])
};

type LeaveSalaryRequest = {
  id?: string;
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
  selectedYearMonths?: YearMonth[]; // Array of year-month pairs
  status: 'applied' | 'submitted_for_approval' | 'approved' | 'handed_over_to_account' | 'paid' | 'rejected';
  createdAt: Date;
};

const initialRequest: RequestData = {
  requestType: 'upon_return',
  startDate: "",
  returnedDate: "",
  noOfDays: "",
  remarks: "",
  preparedBy: "Abdul Rahman Gasim",
  preparedByDesignation: "Acting HR Manager",
  checkedBy: "Iqbal Mohamed",
  checkedByDesignation: "General Manager",
  approvedBy: "Moosa Ahmed",
  approvedByDesignation: "Chairman",
  selectedYearMonths: [],
};

const readText = (...values: unknown[]): string => {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") {
      if (typeof value === "object" && value && "toDate" in value) {
        return (value as { toDate: () => Date }).toDate().toISOString().slice(0, 10);
      }
      return String(value);
    }
  }
  return "";
};

const displayDate = (value: string) => {
  if (!value) return "________________";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : formatDate(date);
};

const calculateDays = (start: string, end: string) => {
  if (!start || !end) return "";
  const first = new Date(`${start}T00:00:00`);
  const last = new Date(`${end}T00:00:00`);
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime()) || last < first) return "";
  return String(Math.floor((last.getTime() - first.getTime()) / 86400000) + 1);
};

const formatDaysToYearsMonths = (days: number): string => {
  const years = Math.floor(days / 365);
  const remainingDays = days % 365;
  const months = Math.floor(remainingDays / 30);
  
  const parts = [];
  if (years > 0) {
    parts.push(`${years} year${years > 1 ? 's' : ''}`);
  }
  if (months > 0) {
    parts.push(`${months} month${months > 1 ? 's' : ''}`);
  }
  
  if (parts.length === 0) {
    return `${days} days`;
  }
  
  return parts.join(' ');
};

interface LeaveSalaryReleaseProps {
  prefillData?: LeaveSalaryRequest;
}

export default function LeaveSalaryRelease({ prefillData }: LeaveSalaryReleaseProps = {}) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [request, setRequest] = useState<RequestData>(initialRequest);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showEditor, setShowEditor] = useState(true);
  const [requestNo] = useState(() => prefillData?.requestNo || `LSR-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    let active = true;
    const loadEmployees = async () => {
      setLoading(true);
      setError("");
      try {
        // Change "employees" if your HRMS uses a different Firestore collection name.
        const snapshot = await getDocs(collection(db, "employees"));
        const rows: Employee[] = snapshot.docs.map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            staffId: readText(data.employeeId, data.staffId, data.empId, data.employeeCode, doc.id),
            name: readText(data.name, data.fullName, data.employeeName, data.staffName),
            occupation: readText(data.occupation, data.designation, data.position, data.jobTitle),
            site: readText(data.site, data.location, data.workSite, data.branch, data.shop),
            wpNo: readText(data.wpNo, data.workPermitNo, data.workPermit),
            employeeId: readText(data.employeeId, data.staffId, data.empId, data.employeeCode, doc.id),
            nationality: readText(data.nationality, data.country, data.nationality),
            joinDate: data.joinDate?.toDate() || data.dateOfJoining?.toDate() || null,
          };
        });
        if (active) setEmployees(rows.filter((row) => row.name || row.staffId));
      } catch (err) {
        console.error("Unable to load employees", err);
        if (active) setError("Could not load employees. Check the Firestore collection name and permissions.");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadEmployees();
    return () => { active = false; };
  }, []);

  // Prefill data when provided (for printing existing requests)
  useEffect(() => {
    if (prefillData) {
      setSelectedEmployeeId(prefillData.employeeId);
      setEmployee({
        id: prefillData.employeeId,
        staffId: prefillData.staffId,
        name: prefillData.employeeName,
        occupation: prefillData.occupation,
        site: prefillData.site,
        wpNo: prefillData.wpNo,
        employeeId: prefillData.employeeId,
      });
      setRequest({
        requestType: prefillData.requestType || 'upon_return',
        startDate: prefillData.startDate,
        returnedDate: prefillData.returnedDate,
        noOfDays: prefillData.noOfDays,
        remarks: prefillData.remarks,
        preparedBy: prefillData.preparedBy,
        preparedByDesignation: prefillData.preparedByDesignation || '',
        checkedBy: prefillData.checkedBy,
        checkedByDesignation: prefillData.checkedByDesignation || '',
        approvedBy: prefillData.approvedBy,
        approvedByDesignation: prefillData.approvedByDesignation || '',
        lastLeaveReturnDate: prefillData.lastLeaveReturnDate || '',
        totalDaysCompleted: prefillData.totalDaysCompleted || '',
        accumulatedDays: prefillData.accumulatedDays || '',
        salaryMonths: prefillData.salaryMonths || '',
        selectedYearMonths: prefillData.selectedYearMonths || [],
      });
      setShowEditor(false); // Hide editor when viewing/printing
    }
  }, [prefillData]);

  // Fetch leave history when request type changes to leave_salary_advance (only for new requests, not editing)
  useEffect(() => {
    if (request.requestType === 'leave_salary_advance' && employee?.id && !prefillData) {
      fetchLeaveHistory(employee.id);
    }
  }, [request.requestType, employee?.id]);

  const days = useMemo(
    () => request.noOfDays.trim() || calculateDays(request.startDate, request.returnedDate),
    [request.noOfDays, request.startDate, request.returnedDate]
  );

  const update = (key: keyof RequestData, value: string | string[] | YearMonth[]) => {
    setRequest((current) => ({ ...current, [key]: value }));
  };

  const chooseEmployee = (id: string) => {
    setSelectedEmployeeId(id);
    setEmployee(employees.find((item) => item.id === id) ?? null);
    // If leave salary advance is selected, fetch leave history
    if (request.requestType === 'leave_salary_advance') {
      fetchLeaveHistory(id);
    }
  };

  const fetchLeaveHistory = async (employeeId: string) => {
    try {
      const today = new Date();
      const joinDate = employee?.joinDate || null;
      const nationality = employee?.nationality?.toLowerCase() || '';

      // Fetch all leave requests using the same function as Annual Leave Plan
      const allLeaveRequests = await getLeaveRequests();

      // First filter by employeeId
      const employeeLeaveRequests = allLeaveRequests.filter(r => r.employeeId === employeeId);

      // Find last COMPLETED annual leave return date (must be in the past)
      const annualLeaveRequestsWithDates = employeeLeaveRequests
        .map(req => {
          const endDate = req.endDate;
          let endDateDate: Date;

          // Handle Firestore Timestamp or Date object
          if ((endDate as any)?.toDate) {
            endDateDate = (endDate as any).toDate();
          } else if (endDate instanceof Date) {
            endDateDate = endDate;
          } else if (typeof endDate === 'object' && endDate !== null) {
            // Try to handle Firestore Timestamp-like object
            const seconds = (endDate as any).seconds;
            const nanoseconds = (endDate as any).nanoseconds;
            if (seconds !== undefined) {
              endDateDate = new Date(seconds * 1000 + (nanoseconds || 0) / 1000000);
            } else {
              // Fallback: try to convert the object to string and parse
              endDateDate = new Date(endDate as any);
            }
          } else {
            endDateDate = new Date(endDate);
          }

          return { ...req, endDateDate };
        })
        .filter(req => {
          const isAnnual = req.type === 'annual';
          const isApproved = req.status === 'approved';
          const isInPast = new Date(req.endDateDate) < today;
          return isAnnual && isApproved && isInPast;
        });

      // Sort by return date descending
      annualLeaveRequestsWithDates.sort((a, b) => b.endDateDate.getTime() - a.endDateDate.getTime());

      const lastReturnDate = annualLeaveRequestsWithDates.length > 0
        ? annualLeaveRequestsWithDates[0].endDateDate
        : joinDate || new Date(); // Fallback to join date if no completed annual leave

      update('lastLeaveReturnDate', lastReturnDate.toISOString().split('T')[0]);

      // Calculate total days completed (from last return date to today)
      const daysSinceLastReturn = Math.floor((today.getTime() - lastReturnDate.getTime()) / (1000 * 60 * 60 * 24));
      update('totalDaysCompleted', formatDaysToYearsMonths(daysSinceLastReturn));

      // Calculate accumulated days based on nationality and leave accumulation rules (matching Annual Leave Plan)
      // India, Sri Lanka, Maldives = 1 year, 30 days | Bangladesh, Nepal = 2 years, 60 days
      const isLongTerm = nationality.includes('bangladesh') || nationality.includes('nepal');
      const entitlementYears = isLongTerm ? 2 : 1;
      const totalEntitlementDays = isLongTerm ? 60 : 30;
      
      // Formula: (days / 365) * entitlementYears * 30 days per year
      // This allows accumulation over multiple cycles
      const accumulatedDays = Math.min(
        Math.floor((daysSinceLastReturn / 365) * entitlementYears * 30),
        totalEntitlementDays * 10 // Cap at 10 cycles to prevent infinite accumulation
      );

      update('accumulatedDays', String(accumulatedDays));
    } catch (error) {
      console.error('Error fetching leave history:', error);
    }
  };

  const filteredEmployees = useMemo(() => {
    if (!searchTerm) return employees;
    const term = searchTerm.toLowerCase();
    return employees.filter(
      (emp) =>
        emp.name.toLowerCase().includes(term) ||
        emp.staffId.toLowerCase().includes(term)
    );
  }, [employees, searchTerm]);

  const updateDate = (key: "startDate" | "returnedDate", value: string) => {
    setRequest((current) => ({ ...current, [key]: value, noOfDays: "" }));
  };

  const print = () => window.print();

  const saveRequest = async () => {
    if (!employee) {
      alert('Please select an employee');
      return;
    }
    if (request.requestType === 'upon_return' && (!request.startDate || !request.returnedDate)) {
      alert('Please fill in start date and returned date');
      return;
    }
    if (request.requestType === 'leave_salary_advance' && (!request.salaryMonths || request.selectedYearMonths?.length === 0)) {
      alert('Please select salary months');
      return;
    }

    try {
      const leaveSalaryRequest: LeaveSalaryRequest = {
        requestNo,
        requestType: request.requestType,
        employeeId: employee.id,
        employeeName: employee.name,
        staffId: employee.staffId,
        wpNo: employee.wpNo,
        occupation: employee.occupation,
        site: employee.site,
        startDate: request.startDate,
        returnedDate: request.returnedDate,
        noOfDays: days,
        remarks: request.remarks,
        preparedBy: request.preparedBy,
        preparedByDesignation: request.preparedByDesignation,
        checkedBy: request.checkedBy,
        checkedByDesignation: request.checkedByDesignation,
        approvedBy: request.approvedBy,
        approvedByDesignation: request.approvedByDesignation,
        lastLeaveReturnDate: request.lastLeaveReturnDate,
        totalDaysCompleted: request.totalDaysCompleted,
        accumulatedDays: request.accumulatedDays,
        salaryMonths: request.salaryMonths,
        selectedYearMonths: request.selectedYearMonths,
        status: 'applied',
        createdAt: prefillData?.createdAt || new Date(),
      };

      console.log('Saving leave salary request:', leaveSalaryRequest);

      if (prefillData && prefillData.id) {
        // Update existing document
        const { doc, updateDoc } = await import('firebase/firestore');
        const docRef = doc(db, 'leave_salary_requests', prefillData.id);
        await updateDoc(docRef, {
          ...leaveSalaryRequest,
          createdAt: Timestamp.fromDate(leaveSalaryRequest.createdAt),
        });
        console.log('Document updated with ID:', prefillData.id);
      } else {
        // Create new document
        const docRef = await addDoc(collection(db, 'leave_salary_requests'), {
          ...leaveSalaryRequest,
          createdAt: Timestamp.fromDate(leaveSalaryRequest.createdAt),
        });
        console.log('Document saved with ID:', docRef.id);
      }

      alert('Leave salary request saved successfully! You can view it on the Salary page.');
      // Redirect to salary page
      window.location.href = '/salary';
    } catch (error) {
      console.error('Error saving request:', error);
      alert('Failed to save request. Please try again.');
    }
  };

  const field = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    type: React.HTMLInputTypeAttribute = "text"
  ) => (
    <label className="lsr-field">
      <span>{label}</span>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );

  return (
    <div className="lsr-app">
      <style>{`
        .lsr-app{min-height:100vh;padding:22px;background:#f2f5f9;color:#172033;font-family:Arial,Helvetica,sans-serif;box-sizing:border-box}
        .lsr-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:0 auto 18px;max-width:1250px}
        .lsr-toolbar h2{margin:0 0 4px;font-size:22px}.lsr-toolbar p{margin:0;color:#64748b;font-size:13px}
        .lsr-actions{display:flex;gap:8px}.lsr-btn{border:0;border-radius:7px;padding:10px 15px;font-weight:700;cursor:pointer}
        .lsr-btn-primary{background:#155fc0;color:#fff}.lsr-btn-secondary{background:#e2e8f0;color:#243247}
        .lsr-layout{max-width:1250px;margin:auto;display:grid;grid-template-columns:310px minmax(0,1fr);gap:18px;align-items:start}
        .lsr-editor{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:17px;max-height:85vh;overflow:auto}
        .lsr-editor h3{font-size:14px;margin:16px 0 10px;padding-bottom:7px;border-bottom:1px solid #e8edf3}.lsr-editor h3:first-child{margin-top:0}
        .lsr-field{display:flex;flex-direction:column;gap:5px;margin-bottom:11px}.lsr-field span{font-size:12px;font-weight:700;color:#475569}
        .lsr-field input,.lsr-field select,.lsr-field textarea{width:100%;box-sizing:border-box;border:1px solid #d8e0e9;border-radius:6px;padding:9px;font:inherit;font-size:13px;background:#fff;color:#172033}
        .lsr-field textarea{min-height:72px;resize:vertical}.lsr-error{font-size:12px;color:#b42318;margin:8px 0}
        .lsr-preview-wrap{min-width:0;overflow:auto}.lsr-preview-label{display:flex;justify-content:space-between;gap:10px;margin:0 0 10px;font-size:13px}
        .lsr-paper{width:210mm;height:297mm;min-width:210mm;box-sizing:border-box;margin:0 auto;background:#fff;color:#111;padding:15mm 6mm 8mm;box-shadow:0 2px 12px #0002;position:relative;font-family:Arial,Helvetica,sans-serif;font-size:11pt;line-height:1.45}
        .lsr-letterhead{display:flex;align-items:center;justify-content:center;position:relative;min-height:30mm;text-align:center;padding-bottom:3mm}
        .lsr-letterhead img{position:absolute;left:0;top:0;width:27mm;height:23mm;object-fit:contain}
        .lsr-letterhead-copy{width:100%}.lsr-letterhead h1{font-size:15pt;margin:0 0 5px;font-weight:700}.lsr-letterhead p{font-size:9pt;margin:2px 0}
        .lsr-rule{border-top:1.2px solid #222;margin:2mm 0 10mm}
        .lsr-title{text-align:center;font-size:16pt;font-weight:700;text-decoration:underline;margin:0 0 12mm;letter-spacing:.2px}
        .lsr-staff-grid{display:flex;flex-wrap:wrap;gap:8mm;margin-bottom:10mm}
        .lsr-staff-grid .lsr-data-block{flex:1;min-width:0}
        .lsr-request-no{text-align:right;font-size:9pt;margin-top:-11mm;margin-bottom:8mm;color:#333}
        .lsr-section-title{font-size:12pt;font-weight:700;margin:0 0 4mm}
        .lsr-data-block{min-width:0}.lsr-data-label{font-size:9.5pt;font-weight:700;display:block;margin-bottom:2mm}.lsr-data-value{min-height:8mm;border-bottom:1px solid #555;padding:1mm 0 2mm;overflow-wrap:anywhere;font-size:10.5pt}
        .lsr-leave-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:7mm;margin-bottom:10mm}
        .lsr-remarks{margin:0 0 8mm}.lsr-remarks-line{border-bottom:1px solid #777;min-height:13mm;padding:2mm 0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:10.5pt}
        .lsr-request-text{font-size:11pt;line-height:1.8;text-align:justify;margin:0 0 15mm}
        .lsr-signatures{display:grid;grid-template-columns:repeat(3,1fr);gap:9mm;margin-top:-5mm;text-align:center}
        .lsr-signature{min-width:0}.lsr-signature-space{height:22mm}.lsr-signature-line{border-top:1px solid #333;padding-top:3mm;font-size:9pt;font-weight:700}
        .lsr-signature-name{font-size:10pt;margin-top:2mm}.lsr-signature-role{font-size:9pt;margin-top:1mm;color:#333}
        .lsr-bottom-note{position:absolute;left:17mm;right:17mm;bottom:10mm;border-top:1px solid #bbb;padding-top:3mm;text-align:center;font-size:7pt;color:#666}
        .lsr-months-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}
        .lsr-month-checkbox{display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer}
        .lsr-month-checkbox input{cursor:pointer}
        @media(max-width:950px){.lsr-layout{grid-template-columns:1fr}.lsr-editor{max-height:none}}
        @page{size:A4 portrait;margin:0}
        @media print{
          html,body,#root{margin:0!important;padding:0!important;width:210mm!important;background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact;overflow:hidden!important}
          aside,header,nav,.fixed,.lg\:fixed,.lg\:block,.min-h-screen,.bg-secondary-50{display:none!important}
          .lsr-app{padding:0!important;margin:0!important;background:#fff!important;overflow:hidden!important;position:fixed!important;top:0!important;left:0!important;width:100%!important;height:100%!important}.lsr-toolbar,.lsr-editor,.lsr-preview-label,.no-print{display:none!important}
          .lsr-layout{display:block!important;margin:0!important;overflow:hidden!important;max-width:none!important}.lsr-preview-wrap{overflow:visible!important;display:block!important;margin:0!important}.lsr-paper{width:210mm!important;height:297mm!important;min-width:210mm!important;margin:0 auto!important;box-shadow:none!important;overflow:visible!important;page-break-after:avoid!important;break-after:avoid!important;background:#fff!important;position:relative!important;border:none!important;font-size:12pt!important;line-height:1.5!important}
          *{background:#fff!important;color:#000!important}
          ::-webkit-scrollbar{display:none!important}
          .lg\:pl-80{padding-left:0!important}
          .lsr-data-label{font-size:10pt!important}.lsr-data-value{font-size:11pt!important}.lsr-section-title{font-size:13pt!important}.lsr-title{font-size:16pt!important}.lsr-signature-name{font-size:10pt!important}.lsr-signature-role{font-size:9pt!important}.lsr-request-text{font-size:11pt!important}
        }
      `}</style>

      <div className="lsr-toolbar no-print">
        <div>
          <h2>Leave Salary Releasing Request</h2>
          <p>Madihaa Company Pvt Ltd · HR Management</p>
        </div>
        <div className="lsr-actions">
          <button className="lsr-btn lsr-btn-secondary" onClick={() => setShowEditor((value) => !value)}>
            {showEditor ? "Hide Form" : "Edit Details"}
          </button>
          <button className="lsr-btn lsr-btn-secondary" onClick={saveRequest}>Save Request</button>
          <button className="lsr-btn lsr-btn-primary" onClick={print}>Print / Save PDF</button>
        </div>
      </div>

      <div className="lsr-layout">
        {showEditor && (
          <aside className="lsr-editor">
            <h3>Staff Details</h3>
            <label className="lsr-field">
              <span>Search Staff</span>
              <input
                type="text"
                placeholder="Search by name or staff ID..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </label>
            <label className="lsr-field">
              <span>Select Staff</span>
              <select value={selectedEmployeeId} onChange={(event) => chooseEmployee(event.target.value)}>
                <option value="">Select employee</option>
                {filteredEmployees.map((item) => (
                  <option key={item.id} value={item.id}>{item.staffId} - {item.name}</option>
                ))}
              </select>
            </label>
            {loading && <p>Loading employees...</p>}
            {error && <p className="lsr-error">{error}</p>}
            <h3>Request Type</h3>
            <label className="lsr-field">
              <span>Request Type</span>
              <select
                value={request.requestType}
                onChange={(e) => update("requestType", e.target.value)}
              >
                <option value="upon_return">Upon Return After Leave</option>
                <option value="leave_salary_advance">Leave Salary Advance</option>
              </select>
            </label>

            {request.requestType === 'upon_return' && (
              <>
                <h3>Leave Details</h3>
                {field("Start Date", request.startDate, (value) => updateDate("startDate", value), "date")}
                {field("Returned Date", request.returnedDate, (value) => updateDate("returnedDate", value), "date")}
                {field("No. of Days (auto-calculated; editable)", request.noOfDays || calculateDays(request.startDate, request.returnedDate), (value) => update("noOfDays", value), "number")}
              </>
            )}

            {request.requestType === 'leave_salary_advance' && (
              <>
                <h3>Leave Salary Advance Details</h3>
                {field("Last Leave Return Date", request.lastLeaveReturnDate || '', (value) => update("lastLeaveReturnDate", value), "date")}
                {field("Total Days Completed", request.totalDaysCompleted || '', (value) => update("totalDaysCompleted", value))}
                {field("Accumulated Days", request.accumulatedDays || '', (value) => update("accumulatedDays", value))}
                <label className="lsr-field">
                  <span>Salary Months to Pay</span>
                  <select
                    value={request.salaryMonths || '1'}
                    onChange={(e) => {
                      update("salaryMonths", e.target.value);
                      // Reset selected year-months when changing count
                      update("selectedYearMonths", []);
                    }}
                  >
                    <option value="1">1 Month</option>
                    <option value="2">2 Months</option>
                    <option value="3">3 Months</option>
                    <option value="4">4 Months</option>
                    <option value="5">5 Months</option>
                    <option value="6">6 Months</option>
                  </select>
                </label>

                {request.salaryMonths && parseInt(request.salaryMonths) > 0 && (
                  <label className="lsr-field">
                    <span>Select Year and Months</span>
                    <div className="lsr-year-months-grid">
                      {Array.from({ length: 5 }, (_, i) => {
                        const year = new Date().getFullYear() - 2 + i;
                        return (
                          <div key={year} className="lsr-year-section">
                            <div className="lsr-year-label">{year}</div>
                            <div className="lsr-months-grid">
                              {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((month) => {
                                const isSelected = request.selectedYearMonths?.some(ym => ym.year === year.toString() && ym.month === month) || false;
                                return (
                                  <label key={`${year}-${month}`} className="lsr-month-checkbox">
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={(e) => {
                                        const current = request.selectedYearMonths || [];
                                        const maxMonths = parseInt(request.salaryMonths || '1');
                                        if (e.target.checked) {
                                          if (current.length < maxMonths) {
                                            update("selectedYearMonths", [...current, { year: year.toString(), month }]);
                                          }
                                        } else {
                                          update("selectedYearMonths", current.filter(ym => !(ym.year === year.toString() && ym.month === month)));
                                        }
                                      }}
                                    />
                                    {month}
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </label>
                )}
              </>
            )}
            <label className="lsr-field">
              <span>Remarks</span>
              <textarea value={request.remarks} onChange={(event) => update("remarks", event.target.value)} rows={4} />
            </label>
            <h3>Prepared / Checked / Approved</h3>
            {field("Prepared By", request.preparedBy, (value) => update("preparedBy", value))}
            {field("Prepared By Designation", request.preparedByDesignation, (value) => update("preparedByDesignation", value))}
            {field("Checked By", request.checkedBy, (value) => update("checkedBy", value))}
            {field("Checked By Designation", request.checkedByDesignation, (value) => update("checkedByDesignation", value))}
            {field("Approved By", request.approvedBy, (value) => update("approvedBy", value))}
            {field("Approved By Designation", request.approvedByDesignation, (value) => update("approvedByDesignation", value))}
          </aside>
        )}

        <main className="lsr-preview-wrap">
          <div className="lsr-preview-label"><strong>A4 document preview</strong><span>210 × 297 mm · Portrait</span></div>
          <article className="lsr-paper">
            <header className="lsr-letterhead">
              <img src="/Madihaa 2026 (1).png" alt="Madihaa Company logo" />
              <div className="lsr-letterhead-copy">
                <h1>MADIHAA COMPANY (PTE) LTD</h1>
                <p>M. Madihaa, Shaheed Ali Hingun, Malé, Republic of Maldives</p>
                <p>Tel: +960 332 8827 | Email: admin@madihaa.mv | Web: www.madihaa.mv</p>
              </div>
            </header>
            <div className="lsr-rule" />
            <h2 className="lsr-title">LEAVE SALARY RELEASING REQUEST</h2>
            <div className="lsr-request-no">Request No: {requestNo}</div>

            <h3 className="lsr-section-title">Staff details</h3>
            <div className="lsr-staff-grid">
              <div className="lsr-data-block"><span className="lsr-data-label">Name</span><div className="lsr-data-value">{employee?.name || ""}</div></div>
              <div className="lsr-data-block"><span className="lsr-data-label">Staff ID</span><div className="lsr-data-value">{employee?.staffId || ""}</div></div>
              <div className="lsr-data-block"><span className="lsr-data-label">WP No</span><div className="lsr-data-value">{employee?.wpNo || ""}</div></div>
              <div className="lsr-data-block"><span className="lsr-data-label">Occupation</span><div className="lsr-data-value">{employee?.occupation || ""}</div></div>
              <div className="lsr-data-block"><span className="lsr-data-label">Site / Location</span><div className="lsr-data-value">{employee?.site || ""}</div></div>
            </div>

            {request.requestType === 'upon_return' && (
              <>
                <h3 className="lsr-section-title">Leave details</h3>
                <div className="lsr-leave-grid">
                  <div className="lsr-data-block"><span className="lsr-data-label">Start date</span><div className="lsr-data-value">{displayDate(request.startDate)}</div></div>
                  <div className="lsr-data-block"><span className="lsr-data-label">Returned date</span><div className="lsr-data-value">{displayDate(request.returnedDate)}</div></div>
                  <div className="lsr-data-block"><span className="lsr-data-label">No. of days</span><div className="lsr-data-value">{days}</div></div>
                </div>
              </>
            )}

            {request.requestType === 'leave_salary_advance' && (
              <>
                <h3 className="lsr-section-title">Leave Salary Advance Details</h3>
                <div className="lsr-leave-grid">
                  <div className="lsr-data-block"><span className="lsr-data-label">Last Leave Return Date</span><div className="lsr-data-value">{displayDate(request.lastLeaveReturnDate || '')}</div></div>
                  <div className="lsr-data-block"><span className="lsr-data-label">Total Days Completed</span><div className="lsr-data-value">{request.totalDaysCompleted}</div></div>
                  <div className="lsr-data-block"><span className="lsr-data-label">Accumulated Days</span><div className="lsr-data-value">{request.accumulatedDays}</div></div>
                  <div className="lsr-data-block"><span className="lsr-data-label">Leave Salary Paid Months</span><div className="lsr-data-value">{request.salaryMonths} Month(s) - {request.selectedYearMonths?.map(ym => `${ym.year} ${ym.month}`).join(', ') || 'Not selected'}</div></div>
                </div>
              </>
            )}

            <div className="lsr-remarks">
              <h3 className="lsr-section-title">Remarks</h3>
              <div className="lsr-remarks-line">{request.remarks}</div>
            </div>

            <p className="lsr-request-text">
              {request.requestType === 'leave_salary_advance'
                ? `Kindly arrange to release the leave salary advance for ${employee?.name || "…………………………………."} for ${request.salaryMonths || '1'} month(s) as per the accumulated leave days.`
                : `Kindly arrange to release the leave salary for ${employee?.name || "…………………………………."} for the above employee.`
              }
            </p>

            <div className="lsr-signatures">
              <div className="lsr-signature">
                <div className="lsr-signature-space" />
                <div className="lsr-signature-line">Prepared by:</div>
                <div className="lsr-signature-name">{request.preparedBy}</div>
                <div className="lsr-signature-role">{request.preparedByDesignation}</div>
              </div>
              <div className="lsr-signature">
                <div className="lsr-signature-space" />
                <div className="lsr-signature-line">Checked by:</div>
                <div className="lsr-signature-name">{request.checkedBy}</div>
                <div className="lsr-signature-role">{request.checkedByDesignation}</div>
              </div>
              <div className="lsr-signature">
                <div className="lsr-signature-space" />
                <div className="lsr-signature-line">Approved by:</div>
                <div className="lsr-signature-name">{request.approvedBy}</div>
                <div className="lsr-signature-role">{request.approvedByDesignation}</div>
              </div>
            </div>

            <div className="lsr-bottom-note no-print">Madihaa Company Pvt Ltd · Leave Salary Releasing Request · {requestNo}</div>
          </article>
        </main>
      </div>
    </div>
  );
}
