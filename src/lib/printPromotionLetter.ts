import jsPDF from 'jspdf';
import { formatDate } from './dateUtils';

interface PromotionLetterData {
  employeeName: string;
  employeeId: string;
  currentPosition: string;
  newPosition: string;
  effectiveDate: string;
  reason: string;
  hasSalaryChange: boolean;
  currentSalary?: string;
  newSalary?: string;
  preparedBy: string;
  preparedByPosition: string;
  approvedBy: string;
  approvedByPosition: string;
  currentDate: string;
}

export const printPromotionLetter = async (data: PromotionLetterData) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const bottomMargin = 20;

  let y = 15;

  // Helper function to check if we need a new page
  const checkPageBreak = (requiredSpace: number) => {
    if (y + requiredSpace > pageHeight - bottomMargin) {
      doc.addPage();
      y = margin;
    }
  };

  // Load company logo
  try {
    const logo = new Image();
    logo.src = '/Madihaa 2026 (1).png';

    await new Promise<void>((resolve) => {
      logo.onload = () => {
        try {
          doc.addImage(logo, 'JPEG', 15, 9, 25, 25);
        } catch (error) {
          console.warn('Logo could not be added:', error);
        }
        resolve();
      };

      logo.onerror = () => resolve();
    });
  } catch (error) {
    console.warn('Logo loading failed:', error);
  }

  // COMPANY LETTERHEAD
  doc.setTextColor(0, 0, 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('MADIHAA COMPANY (PTE) LTD', 105, 15, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);

  doc.text(
    'M.Madihaa, Shaheed Ali Higun, Malé, Republic of Maldives',
    105,
    22,
    { align: 'center' }
  );

  doc.setFontSize(7.5);

  doc.text(
    'Tel: 3328827 | Fax: 3313936 | Email: madicom@dhivehinet.net.mv',
    105,
    28,
    { align: 'center' }
  );

  doc.text('Web: www.madihaaa.com', 105, 33, {
    align: 'center',
  });

  doc.setLineWidth(0.5);
  doc.line(margin, 39, pageWidth - margin, 39);

  // LETTER TITLE
  y = 49;
  checkPageBreak(20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);

  doc.text('PROMOTION LETTER', 105, y, {
    align: 'center',
  });

  y += 7;

  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);

  y += 15;
  checkPageBreak(40);

  // DATE
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Date: ${formatDate(new Date(data.currentDate))}`, margin, y);

  y += 15;

  // EMPLOYEE NAME
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`To: ${data.employeeName}`, margin, y);
  
  y += 7;
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Employee ID: ${data.employeeId}`, margin, y);

  y += 7;
  doc.text(`Current Position: ${data.currentPosition}`, margin, y);

  y += 15;
  checkPageBreak(80);

  // SALUTATION
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Dear Employee,', margin, y);

  y += 12;

  // LETTER BODY
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);

  const bodyText = `We are pleased to inform you that, in recognition of your outstanding performance and dedication to the company, you have been promoted to a new position within the organization. This promotion is a testament to your hard work and commitment to excellence.`;

  const bodyLines = doc.splitTextToSize(bodyText, contentWidth);
  bodyLines.forEach((line: string) => {
    checkPageBreak(6);
    doc.text(line, margin, y);
    y += 6;
  });

  y += 8;

  const promotionText = `Effective from ${formatDate(new Date(data.effectiveDate))}, your position will be changed from "${data.currentPosition}" to "${data.newPosition}".`;
  
  const promotionLines = doc.splitTextToSize(promotionText, contentWidth);
  promotionLines.forEach((line: string) => {
    checkPageBreak(6);
    doc.text(line, margin, y);
    y += 6;
  });

  y += 8;

  if (data.reason) {
    checkPageBreak(30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Reason for Promotion:', margin, y);
    y += 6;
    
    doc.setFont('helvetica', 'normal');
    const reasonLines = doc.splitTextToSize(data.reason, contentWidth);
    reasonLines.forEach((line: string) => {
      checkPageBreak(6);
      doc.text(line, margin, y);
      y += 6;
    });
    y += 8;
  }

  // Salary change section
  if (data.hasSalaryChange && data.currentSalary && data.newSalary) {
    y += 12;
    checkPageBreak(30);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Salary Adjustment:', margin, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.text(`Current Salary & Other Allowance: MVR ${data.currentSalary}`, margin, y);
    y += 6;
    doc.text(`New Salary & Other Allowance: MVR ${data.newSalary}`, margin, y);
    y += 8;
  }

  y += 12;
  checkPageBreak(20);

  const contactText = 'If you have any questions or concerns regarding this promotion, please do not hesitate to contact the Human Resources Department.';
  const contactLines = doc.splitTextToSize(contactText, contentWidth);
  contactLines.forEach((line: string) => {
    checkPageBreak(6);
    doc.text(line, margin, y);
    y += 6;
  });

  y += 12;
  checkPageBreak(20);

  doc.text('We wish you continued success in your new role.', margin, y);

  y += 15;
  checkPageBreak(60);

  // CLOSING
  doc.text('Sincerely,', margin, y);

  y += 25;

  // SIGNATURES
  const signatureWidth = contentWidth / 2;
  
  // Prepared By
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Prepared By:', margin, y);
  
  y += 6;
  
  doc.setFont('helvetica', 'normal');
  doc.text(data.preparedBy || '_________________', margin, y);
  
  y += 5;
  
  doc.setFontSize(9);
  doc.text(data.preparedByPosition || 'Human Resources Department', margin, y);

  // Approved By
  const approvedByX = margin + signatureWidth + 10;
  y -= 11;
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Approved By:', approvedByX, y);
  
  y += 6;
  
  doc.setFont('helvetica', 'normal');
  doc.text(data.approvedBy || '_________________', approvedByX, y);
  
  y += 5;
  
  doc.setFontSize(9);
  doc.text(data.approvedByPosition || 'Management', approvedByX, y);

  y += 20;
  checkPageBreak(40);

  // EMPLOYEE ACKNOWLEDGMENT
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Employee Acknowledgment', margin, y);
  
  y += 8;
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('I acknowledge that I have received this letter and accept the promotion to my new position.', margin, y);
  
  y += 12;
  
  doc.text('Employee Signature: ___________________', margin, y);
  
  y += 8;
  
  doc.text('Date: _______________', margin, y);

  // Show print preview instead of auto-download
  doc.autoPrint();
  window.open(doc.output('bloburl'), '_blank');
};
