import jsPDF from 'jspdf';
import { formatDate } from './dateUtils';

interface PositionChangeLetterData {
  employeeName: string;
  employeeId: string;
  oldPosition: string;
  newPosition: string;
  effectiveDate: string;
  reason: string;
  preparedBy: string;
  preparedByPosition: string;
  approvedBy: string;
  approvedByPosition: string;
  currentDate: string;
}

export const printPositionChangeLetter = async (data: PositionChangeLetterData) => {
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

  doc.text('POSITION CHANGE LETTER', 105, y, {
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
  doc.text(`Current Position: ${data.oldPosition}`, margin, y);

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

  const bodyText = `After careful consideration and review of your performance, we have decided to make changes to your position within the organization. This decision has been made in the best interest of both the company and your professional development.`;

  const bodyLines = doc.splitTextToSize(bodyText, contentWidth);
  bodyLines.forEach((line: string) => {
    checkPageBreak(6);
    doc.text(line, margin, y);
    y += 6;
  });

  y += 8;

  const positionChangeText = `Effective from ${formatDate(new Date(data.effectiveDate))}, your position will be changed from "${data.oldPosition}" to "${data.newPosition}".`;
  
  const positionChangeLines = doc.splitTextToSize(positionChangeText, contentWidth);
  positionChangeLines.forEach((line: string) => {
    checkPageBreak(6);
    doc.text(line, margin, y);
    y += 6;
  });

  y += 8;

  if (data.reason) {
    checkPageBreak(30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Reason for Change:', margin, y);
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

  y += 12;
  checkPageBreak(20);

  const contactText = 'If you have any questions or concerns regarding this change, please do not hesitate to contact the Human Resources Department.';
  const contactLines = doc.splitTextToSize(contactText, contentWidth);
  contactLines.forEach((line: string) => {
    checkPageBreak(6);
    doc.text(line, margin, y);
    y += 6;
  });

  y += 12;
  checkPageBreak(20);

  doc.text('We wish you all the best in your new position.', margin, y);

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
  doc.text('I acknowledge that I have received this letter and understand the changes to my position.', margin, y);
  
  y += 12;
  
  doc.text('Employee Signature: ___________________', margin, y);
  
  y += 8;
  
  doc.text('Date: _______________', margin, y);

  // Show print preview instead of auto-download
  doc.autoPrint();
  window.open(doc.output('bloburl'), '_blank');
};
