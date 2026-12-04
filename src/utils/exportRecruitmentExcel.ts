import ExcelJS from "exceljs";

export interface Candidate {
  id: string;
  Name: string;
  'EMP ID': string;
  POSITION: string;
  stage: string;
  status: string;
  salary?: string;
  Nationality?: string;
  date_of_birth?: string;
  Gender?: string;
  passport_no?: string;
  passport_issue_date?: string;
  passport_expiry_date?: string;
  email?: string;
  phone?: string;
  address?: string;
  permanent_address?: string;
  national_id?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  date_of_joining?: string;
  work_permit_number?: string;
  work_permit_expiry?: string;
  created_date?: string;
  last_updated?: string;
  screening_result?: string;
  interview_result?: string;
  approval_status?: string;
  onboarding_date?: string;
  directory_added?: boolean;
  loa_status?: 'pending' | 'completed' | null;
  department?: string;
  employment_type?: string;
  working_hours?: string;
  work_location?: string;
  reporting_to?: string;
  offer_letter_html?: string;
  offer_letter_date?: string;
  business_activity?: string;
  salary_currency?: string;
  exchange_rate?: string;
  food_accommodation?: string;
  salary_payment?: string;
  job_description?: string;
  contract_duration?: string;
  expat_reference_number?: string;
  new_work_permit?: string;
  submitted_date?: string;
  egov_link?: string;
  slot_number?: string;
  flight_number?: string;
  flight_date?: string;
  flight_time?: string;
  arrival_date?: string;
  arrival_time?: string;
  departure_airport?: string;
  arrival_airport?: string;
  arrival_notification_sent?: boolean;
  agent_name?: string;
}

const STAGE_LABELS: Record<string, string> = {
  'cv_received': 'CV Received',
  'shortlisted': 'Shortlisted',
  'interview_scheduled': 'Interview Scheduled',
  'interview_completed': 'Interview Completed',
  'offer_sent': 'Offer Letter Sent',
  'offer_signed': 'Offer Signed',
  'work_permit_applied': 'Work Permit Applied',
  'payment_pending': 'Payment Pending',
  'payment_completed': 'Payment Completed',
  'entry_pass_pending': 'Entry Pass Pending',
  'entry_pass_received': 'Entry Pass Received',
  'ticket_purchased': 'Ticket Purchased',
  'ticket_approved': 'Ticket Approved',
  'departed': 'Departed',
  'van_arranged': 'Van Arranged',
  'airport_pickup': 'Airport Pickup',
  'arrived': 'Arrived',
  'onboarded': 'Added to Directory'
};

export async function exportRecruitmentReport(candidates: Candidate[], selectedColumns: string[] = []) {
  const workbook = new ExcelJS.Workbook();

  workbook.creator = "Madihaa HR Management";
  workbook.subject = "Recruitment Pipeline Report";
  workbook.title = "Recruitment Pipeline Report";

  const sheet = workbook.addWorksheet("Recruitment Pipeline");

  const border = {
    top: { style: "thin" as const, color: { argb: "FF808080" } },
    left: { style: "thin" as const, color: { argb: "FF808080" } },
    bottom: { style: "thin" as const, color: { argb: "FF808080" } },
    right: { style: "thin" as const, color: { argb: "FF808080" } }
  };

  // Column mapping
  const columnMap: Record<string, { key: keyof Candidate; label: string }> = {
    'EMP ID': { key: 'EMP ID', label: 'EMP ID' },
    'Name': { key: 'Name', label: 'Name' },
    'Position': { key: 'POSITION', label: 'Position' },
    'Department': { key: 'department', label: 'Department' },
    'Nationality': { key: 'Nationality', label: 'Nationality' },
    'Stage': { key: 'stage', label: 'Stage' },
    'Status': { key: 'status', label: 'Status' },
    'Salary': { key: 'salary', label: 'Salary' },
    'Phone': { key: 'phone', label: 'Phone' },
    'Email': { key: 'email', label: 'Email' },
    'Passport No': { key: 'passport_no', label: 'Passport No' },
    'Passport Issue Date': { key: 'passport_issue_date', label: 'Passport Issue Date' },
    'Passport Expiry Date': { key: 'passport_expiry_date', label: 'Passport Expiry Date' },
    'Work Permit No': { key: 'work_permit_number', label: 'Work Permit No' },
    'Work Permit Expiry': { key: 'work_permit_expiry', label: 'Work Permit Expiry' },
    'Date of Joining': { key: 'date_of_joining', label: 'Date of Joining' },
    'LOA Status': { key: 'loa_status', label: 'LOA Status' },
    'Work Permit Ref No': { key: 'expat_reference_number', label: 'Work Permit Ref No' },
    'New Work Permit': { key: 'new_work_permit', label: 'New Work Permit' },
    'Submitted Date': { key: 'submitted_date', label: 'Submitted Date' },
    'Slot Number': { key: 'slot_number', label: 'Slot Number' },
    'eGov Link': { key: 'egov_link', label: 'eGov Link' },
    'Flight Number': { key: 'flight_number', label: 'Flight Number' },
    'Flight Date': { key: 'flight_date', label: 'Flight Date' },
    'Flight Time': { key: 'flight_time', label: 'Flight Time' },
    'Arrival Date': { key: 'arrival_date', label: 'Arrival Date' },
    'Arrival Time': { key: 'arrival_time', label: 'Arrival Time' },
    'Departure Airport': { key: 'departure_airport', label: 'Departure Airport' },
    'Arrival Airport': { key: 'arrival_airport', label: 'Arrival Airport' },
    'Agent Name': { key: 'agent_name', label: 'Agent Name' },
    'Created Date': { key: 'created_date', label: 'Created Date' },
    'Last Updated': { key: 'last_updated', label: 'Last Updated' },
    'Onboarding Date': { key: 'onboarding_date', label: 'Onboarding Date' }
  };

  // Use selected columns or default to all
  const columnsToExport = selectedColumns.length > 0 ? selectedColumns : Object.keys(columnMap);

  // Sort candidates: first by arrival date (earliest first), then by pipeline stage order
  const stageOrder = [
    'cv_received',
    'shortlisted',
    'interview_scheduled',
    'interview_completed',
    'offer_sent',
    'offer_signed',
    'work_permit_applied',
    'payment_pending',
    'payment_completed',
    'entry_pass_pending',
    'entry_pass_received',
    'ticket_purchased',
    'ticket_approved',
    'departed',
    'van_arranged',
    'airport_pickup',
    'arrived',
    'onboarded'
  ];

  const sortedCandidates = [...candidates].sort((a, b) => {
    // First sort by arrival date (earliest first)
    if (a.arrival_date && b.arrival_date) {
      const dateA = new Date(a.arrival_date);
      const dateB = new Date(b.arrival_date);
      if (dateA.getTime() !== dateB.getTime()) {
        return dateA.getTime() - dateB.getTime();
      }
    } else if (a.arrival_date && !b.arrival_date) {
      return -1; // a has arrival date, b doesn't - a comes first
    } else if (!a.arrival_date && b.arrival_date) {
      return 1; // b has arrival date, a doesn't - b comes first
    }

    // If arrival dates are same or both missing, sort by stage order
    const stageIndexA = stageOrder.indexOf(a.stage);
    const stageIndexB = stageOrder.indexOf(b.stage);
    return stageIndexA - stageIndexB;
  });

  // Headers
  const headers = ["S NO", ...columnsToExport];

  // Add header row
  const headerRow = sheet.getRow(1);
  headers.forEach((header, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = header;
    cell.font = { bold: true, size: 10 };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFD9EAF7" }
    };
    cell.border = border;
  });

  headerRow.height = 30;

  // Set column widths and column index map
  const columnWidths: Record<string, number> = {
    'S NO': 6,
    'EMP ID': 12,
    'Name': 25,
    'Position': 20,
    'Department': 15,
    'Nationality': 15,
    'Stage': 18,
    'Status': 12,
    'Salary': 12,
    'Phone': 15,
    'Email': 25,
    'Passport No': 15,
    'Passport Issue Date': 15,
    'Passport Expiry Date': 15,
    'Work Permit No': 15,
    'Work Permit Expiry': 15,
    'Date of Joining': 15,
    'LOA Status': 12,
    'Work Permit Ref No': 18,
    'New Work Permit': 15,
    'Submitted Date': 15,
    'Slot Number': 12,
    'eGov Link': 25,
    'Flight Number': 15,
    'Flight Date': 15,
    'Flight Time': 12,
    'Arrival Date': 15,
    'Arrival Time': 12,
    'Departure Airport': 20,
    'Arrival Airport': 20,
    'Agent Name': 18,
    'Created Date': 18,
    'Last Updated': 18,
    'Onboarding Date': 18
  };

  headers.forEach((header, index) => {
    sheet.getColumn(index + 1).width = columnWidths[header] || 15;
  });

  // Add data rows
  sortedCandidates.forEach((candidate, index) => {
    const row = sheet.getRow(index + 2);

    row.getCell(1).value = index + 1;

    columnsToExport.forEach((columnName, colIndex) => {
      const cellIndex = colIndex + 2; // +2 because column 1 is S NO
      const mapping = columnMap[columnName];

      if (mapping) {
        let value = candidate[mapping.key] || '';

        // Format stage label
        if (columnName === 'Stage' && value) {
          value = STAGE_LABELS[value as string] || value;
        }

        row.getCell(cellIndex).value = value;
      }
    });

    row.eachCell(cell => {
      cell.border = border;
      cell.font = { size: 9 };
      cell.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true
      };
    });

    // Left align Name, Email, and eGov Link
    const nameIndex = columnsToExport.indexOf('Name') + 2;
    const emailIndex = columnsToExport.indexOf('Email') + 2;
    const egovIndex = columnsToExport.indexOf('eGov Link') + 2;

    if (nameIndex > 1) row.getCell(nameIndex).alignment = { vertical: "middle", horizontal: "left" };
    if (emailIndex > 1) row.getCell(emailIndex).alignment = { vertical: "middle", horizontal: "left" };
    if (egovIndex > 1) row.getCell(egovIndex).alignment = { vertical: "middle", horizontal: "left" };

    row.height = 25;
  });

  // Freeze header row
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  // Print settings
  sheet.pageSetup = {
    paperSize: 9 as any, // A4
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: {
      left: 0.2,
      right: 0.2,
      top: 0.4,
      bottom: 0.4,
      header: 0.1,
      footer: 0.1
    }
  };

  // Download Excel file
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `Recruitment_Pipeline_Report_${new Date().toISOString().split('T')[0]}.xlsx`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
