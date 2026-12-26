import "./payslip.css";
import madihaaLogo from '/Madihaa 2026 (1).png';

interface PayslipData {
  companyName: string;
  companyReg: string;
  month: string;
  year: string;
  sheetNo: string;

  employeeName: string;
  staffId: string;
  nationality: string;
  position: string;
  basicSalary: number;

  payments: {
    basicSalary: number;
    otherAllowance: number;
    otAllowance: number;
    attendanceAllowance: number;
    foodAllowance: number;
    livingAllowance: number;
    spAllowance: number;
    fridayAllowance: number;
  };

  deductions: {
    absentDeductions: number;
    loanAndOthers: number;
    pension: number;
    absentDays: number;
    presentDays: number;
    noOfFridays: number;
  };

  paidDate: string;
  accountNo: string;
  bankName: string;
  date: string;
  employeeSign: string;
  approvedBy: string;
  remarks: string;
}

interface PayslipProps {
  data: PayslipData;
  showPrintButton?: boolean;
}

const money = (value = 0) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function Payslip({ data, showPrintButton = false }: PayslipProps) {
  const totalEarnings = Object.values(data.payments)
    .reduce((sum, value) => sum + value, 0);

  const totalDeductions =
    data.deductions.absentDeductions +
    data.deductions.loanAndOthers +
    data.deductions.pension;

  const netPay = totalEarnings - totalDeductions;

  const Field = ({
    label,
    value,
  }: {
    label: string;
    value?: string;
  }) => (
    <div className="ps-field">
      <span className="ps-label">{label}</span>
      <span className="ps-value">{value}</span>
    </div>
  );

  const AmountRow = ({
    label,
    value,
  }: {
    label: string;
    value: number;
  }) => (
    <div className="ps-amount-row">
      <span>{label}</span>
      <span>MVR {money(value)}</span>
    </div>
  );

  return (
    <div className="payslip-page">
      {showPrintButton && (
        <div className="print-toolbar">
          <button
            type="button"
            onClick={() => window.print()}
            className="print-button"
          >
            Print A5 Payslip
          </button>
        </div>
      )}

      <div className="payslip">

        {/* HEADER */}
        <header className="ps-header">
          <div className="ps-logo">
            <img src={madihaaLogo} alt="Madihaa Logo" />
          </div>

          <h1>PAYSLIP</h1>

          <div className="ps-tax-info">
            {data.month} {data.year}
            <br />
            {data.companyReg}
          </div>
        </header>

        <main className="ps-content">

          {/* EMPLOYER AND EMPLOYEE DETAILS */}
          <section className="ps-section">
            <h2>EMPLOYER &amp; EMPLOYEE DETAILS</h2>

            <div className="ps-two-columns">
              <div>
                <Field label="Employer Name" value={data.companyName} />
                <Field label="Employer Address" value="Maldives" />
                <Field label="Payroll Reference" value={data.sheetNo} />
              </div>

              <div>
                <Field label="Employee Name" value={data.employeeName} />
                <Field label="Staff ID" value={data.staffId} />
                <Field label="Nationality" value={data.nationality} />
                <Field label="Position" value={data.position} />
              </div>
            </div>
          </section>

          {/* PAY PERIOD */}
          <section className="ps-section">
            <h2>PAY PERIOD</h2>

            <div className="ps-two-columns">
              <div>
                <Field label="Pay Period" value={`${data.month} ${data.year}`} />
                <Field label="Payment Date" value={data.paidDate} />
                <Field label="Present Days" value={data.deductions.presentDays?.toFixed(2) || "-"} />
              </div>

              <div>
                <Field label="Absent Days" value={data.deductions.absentDays.toFixed(2)} />
                <Field label="No. of Fridays" value={data.deductions.noOfFridays?.toString() || "-"} />
                <Field label="Basic Salary" value={`MVR ${money(data.basicSalary)}`} />
              </div>
            </div>
          </section>

          {/* EARNINGS */}
          <section className="ps-section">
            <h2>EARNINGS</h2>

            <div className="ps-two-columns ps-tables">
              <div>
                <div className="ps-table-heading">
                  <span>Description</span>
                  <span>Amount (MVR)</span>
                </div>

                <AmountRow label="Basic Salary" value={data.payments.basicSalary} />
                <AmountRow label="Other Allowance" value={data.payments.otherAllowance} />
                <AmountRow label="Food Allowance" value={data.payments.foodAllowance} />
                <AmountRow label="Living Allowance" value={data.payments.livingAllowance} />

                <div className="ps-total-row">
                  <strong>TOTAL EARNINGS</strong>
                  <strong>MVR {money(totalEarnings)}</strong>
                </div>
              </div>

              <div>
                <div className="ps-table-heading">
                  <span>Description</span>
                  <span>Amount (MVR)</span>
                </div>

                <AmountRow label="OT Allowance" value={data.payments.otAllowance} />
                <AmountRow label="Attendance Allowance" value={data.payments.attendanceAllowance} />
                <AmountRow label="SP Allowance" value={data.payments.spAllowance} />
                <AmountRow label="Friday Allowance" value={data.payments.fridayAllowance} />
              </div>
            </div>
          </section>

          {/* DEDUCTIONS */}
          <section className="ps-section">
            <h2>DEDUCTIONS</h2>

            <div className="ps-two-columns ps-tables">
              <div>
                <div className="ps-table-heading">
                  <span>Deduction</span>
                  <span>Amount (MVR)</span>
                </div>

                <AmountRow label="Absent Deductions" value={data.deductions.absentDeductions} />
                <AmountRow label="Loan and others" value={data.deductions.loanAndOthers} />

                <div className="ps-total-row ps-deduction-total">
                  <strong>TOTAL DEDUCTIONS</strong>
                  <strong>MVR {money(totalDeductions)}</strong>
                </div>
              </div>

              <div>
                <div className="ps-table-heading">
                  <span>Deduction</span>
                  <span>Amount (MVR)</span>
                </div>

                <AmountRow label="Pension" value={data.deductions.pension} />
              </div>
            </div>
          </section>

          {/* NET PAY SUMMARY */}
          <section className="ps-section">
            <h2>NET PAY SUMMARY</h2>

            <div className="ps-summary">
              <div className="ps-summary-row">
                <span>Total Earnings</span>
                <strong>MVR {money(totalEarnings)}</strong>
              </div>

              <div className="ps-summary-row">
                <span>Total Deductions</span>
                <strong>MVR {money(totalDeductions)}</strong>
              </div>
            </div>

            <div className="ps-net-pay">
              <strong>NET PAY — Amount Paid to Employee</strong>
              <strong>MVR {money(netPay)}</strong>
            </div>

            <div className="ps-two-columns ps-bottom-fields">
              <div>
                <Field label="Payment Method" value="Bank Transfer" />
                <Field label="Bank Account" value={data.accountNo} />
                <Field label="Bank Name" value={data.bankName} />
              </div>

              <div>
                <Field label="Employee Sign" value={data.employeeSign || "__________________"} />
                <Field label="Approved By" value={data.approvedBy || "__________________"} />
              </div>
            </div>

            <div className="ps-remarks">
              <Field label="Remarks" value={data.remarks || "-"} />
            </div>
          </section>
        </main>

        {/* FOOTER */}
        <footer className="ps-footer">
          <p>
            This payslip is issued by {data.companyName}.
            <br />
            Keep this document for your records.
          </p>

          <div className="ps-confidential">
            CONFIDENTIAL — For the named employee only
          </div>
        </footer>
      </div>
    </div>
  );
}
