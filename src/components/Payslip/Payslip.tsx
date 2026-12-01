import "./payslip.css";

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
    fridayAllowance: number;
  };

  deductions: {
    absentDeductions: number;
    loanAndOthers: number;
    pension: number;
    absentDays: number;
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

const money = (value: number) =>
  value > 0
    ? value.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : "-";

const PaymentRow = ({
  label,
  amount,
}: {
  label: string;
  amount: number;
}) => (
  <tr>
    <td className="field-label">{label}</td>
    <td className="amount">{money(amount)}</td>
  </tr>
);

const DeductionRow = ({
  label,
  amount,
}: {
  label: string;
  amount: number;
}) => (
  <tr>
    <td className="field-label">{label}</td>
    <td className="amount">{money(amount)}</td>
  </tr>
);

export default function Payslip({ data, showPrintButton = false }: PayslipProps) {
  const totalEarnings = Object.values(data.payments)
    .reduce((sum, value) => sum + value, 0);

  const totalDeductions =
    data.deductions.absentDeductions +
    data.deductions.loanAndOthers +
    data.deductions.pension;

  const netSalary = totalEarnings - totalDeductions;

  return (
    <div className="payslip-page">

      {showPrintButton && (
        <div className="print-toolbar">
          <button onClick={() => window.print()}>
            Print Payslip
          </button>
        </div>
      )}

      <div className="payslip">

        {/* COMPANY HEADER */}
        <div className="company-header">
          {data.companyName} ({data.companyReg})
        </div>

        <div className="payslip-title">
          Pay Slip for {data.month}-{data.year}
        </div>

        {/* EMPLOYEE INFORMATION */}
        <table className="employee-table">
          <tbody>
            <tr>
              <td className="field-label">Name:</td>
              <td className="employee-value">
                {data.employeeName}
              </td>
              <td className="field-label">Sheet ref no:</td>
              <td className="employee-value right-value">
                {data.sheetNo}
              </td>
            </tr>

            <tr>
              <td className="field-label">Staff ID:</td>
              <td className="employee-value">
                {data.staffId}
              </td>
              <td className="field-label">Position:</td>
              <td className="employee-value right-value">
                {data.position}
              </td>
            </tr>

            <tr>
              <td className="field-label">Nationality:</td>
              <td className="employee-value">
                {data.nationality}
              </td>
              <td className="field-label">Basic:</td>
              <td className="employee-value right-value">
                {money(data.basicSalary)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* PAYMENTS AND DEDUCTIONS */}
        <div className="salary-columns">

          <table className="salary-table">
            <thead>
              <tr>
                <th colSpan={2}>Payment Details (MVR)</th>
              </tr>
            </thead>
            <tbody>
              <PaymentRow label="Basic Salary:" amount={data.payments.basicSalary} />
              <PaymentRow label="Other Allowance:" amount={data.payments.otherAllowance} />
              <PaymentRow label="OT Allowance:" amount={data.payments.otAllowance} />
              <PaymentRow label="Attendance Allowance:" amount={data.payments.attendanceAllowance} />
              <PaymentRow label="Food Allowance:" amount={data.payments.foodAllowance} />
              <PaymentRow label="Living Allowance:" amount={data.payments.livingAllowance} />
              <PaymentRow label="Friday Allowance:" amount={data.payments.fridayAllowance} />

              <tr className="total-row">
                <td>Total Earnings:</td>
                <td className="amount">{money(totalEarnings)}</td>
              </tr>
            </tbody>
          </table>

          <table className="salary-table">
            <thead>
              <tr>
                <th colSpan={2}>Deductions (MVR)</th>
              </tr>
            </thead>
            <tbody>
              <DeductionRow label="Absent Deductions:" amount={data.deductions.absentDeductions} />
              <DeductionRow label="Loan and others:" amount={data.deductions.loanAndOthers} />
              <DeductionRow label="Pension" amount={data.deductions.pension} />

              <tr>
                <td className="field-label">Absent days:</td>
                <td className="amount">
                  {data.deductions.absentDays.toFixed(2)}
                </td>
              </tr>

              <tr>
                <td className="field-label">Absent days:</td>
                <td className="amount">-</td>
              </tr>

              <tr>
                <td className="field-label">No. of Fridays:</td>
                <td className="amount">
                  {data.deductions.noOfFridays || "-"}
                </td>
              </tr>

              <tr className="total-row">
                <td>Total Deduction:</td>
                <td className="amount">{money(totalDeductions)}</td>
              </tr>

              <tr className="net-row">
                <td>Net Salary Payment:</td>
                <td className="amount">{money(netSalary)}</td>
              </tr>
            </tbody>
          </table>

        </div>

        {/* PAYMENT INFORMATION */}
        <table className="footer-table">
          <tbody>
            <tr>
              <td className="field-label">Paid Date:</td>
              <td>{data.paidDate || ""}</td>
              <td></td>
              <td></td>
            </tr>

            <tr>
              <td className="field-label">Credited A/C No:</td>
              <td className="account-number">
                {data.accountNo}
              </td>
              <td colSpan={2} className="bank-name">
                {data.bankName}
              </td>
            </tr>

            <tr>
              <td className="field-label">Date:</td>
              <td>{data.date}</td>
              <td></td>
              <td></td>
            </tr>

            <tr className="signature-row">
              <td className="field-label">Employee sign:</td>
              <td>{data.employeeSign}</td>
              <td className="field-label">Approved By:</td>
              <td>{data.approvedBy}</td>
            </tr>

            <tr>
              <td className="field-label remarks-label">Remarks:</td>
              <td colSpan={3}>{data.remarks || "-"}</td>
            </tr>
          </tbody>
        </table>

        <div className="bottom-line"></div>

      </div>
    </div>
  );
}
