import jsPDF from 'jspdf';
import { formatDate } from './dateUtils';

interface JobDescriptionData {
  jobTitle: string;
  department: string;
  location: string;
  reportingTo: string;
  jobPurpose: string;
  responsibilities: string;
  authorityBoundaries: string;
  performanceKPIs: string;
  currentDate: string;
  employeeName?: string;
  employeeId?: string;
  employeeSignatureLabel?: string;
  hrSignatureLabel?: string;
  managementSignatureLabel?: string;
}

export const printJobDescription = async (data: JobDescriptionData) => {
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

  // TITLE
  y = 49;
  checkPageBreak(20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);

  doc.text('JOB DESCRIPTION', 105, y, {
    align: 'center',
  });

  y += 7;

  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);

  y += 15;
  checkPageBreak(30);

  // JOB TITLE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(data.jobTitle.toUpperCase(), margin, y);

  y += 10;

  // JOB DETAILS
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  const details = [
    { label: 'Department:', value: data.department },
    { label: 'Location:', value: data.location },
    { label: 'Reporting To:', value: data.reportingTo },
  ];

  details.forEach((detail) => {
    checkPageBreak(8);
    doc.setFont('helvetica', 'bold');
    doc.text(detail.label, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(detail.value, margin + 35, y);
    y += 6;
  });

  y += 10;
  checkPageBreak(40);

  // JOB PURPOSE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Job Purpose:', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  const jobPurposeLines = doc.splitTextToSize(data.jobPurpose, contentWidth);
  jobPurposeLines.forEach((line: string) => {
    checkPageBreak(6);
    doc.text(line, margin, y);
    y += 6;
  });

  y += 10;
  checkPageBreak(60);

  // RESPONSIBILITIES
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Key Responsibilities and Duties:', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  const responsibilitiesLines = doc.splitTextToSize(data.responsibilities, contentWidth);
  responsibilitiesLines.forEach((line: string) => {
    checkPageBreak(6);
    doc.text(line, margin, y);
    y += 6;
  });

  y += 10;
  checkPageBreak(60);

  // AUTHORITY & WORK BOUNDARIES
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Authority & Work Boundaries:', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  const authorityLines = doc.splitTextToSize(data.authorityBoundaries, contentWidth);
  authorityLines.forEach((line: string) => {
    checkPageBreak(6);
    doc.text(line, margin, y);
    y += 6;
  });

  y += 10;
  checkPageBreak(60);

  // PERFORMANCE KPIs
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Performance Expectations (KPIs):', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  const kpiLines = doc.splitTextToSize(data.performanceKPIs, contentWidth);
  kpiLines.forEach((line: string) => {
    checkPageBreak(6);
    doc.text(line, margin, y);
    y += 6;
  });

  y += 15;
  checkPageBreak(30);

  // EMPLOYEE INFORMATION (if generating for specific employee)
  if (data.employeeName && data.employeeId) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Employee Information:', margin, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Name: ${data.employeeName}`, margin, y);
    y += 6;
    doc.text(`Employee ID: ${data.employeeId}`, margin, y);
    y += 10;
    checkPageBreak(30);
  }

  // SIGNATURES
  y += 10;
  checkPageBreak(50);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Signatures:', margin, y);
  y += 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  // First row: All signatures
  const signatureWidth = (contentWidth - 20) / 3;
  
  // Employee Signature
  doc.line(margin, y + 20, margin + signatureWidth - 10, y + 20);
  doc.text(data.employeeSignatureLabel || 'Employee Signature', margin, y + 25);

  // HR Signature
  doc.line(margin + signatureWidth + 10, y + 20, margin + signatureWidth * 2, y + 20);
  doc.text(data.hrSignatureLabel || 'HR Manager Signature', margin + signatureWidth + 10, y + 25);

  // Management Signature
  doc.line(margin + signatureWidth * 2 + 10, y + 20, pageWidth - margin, y + 20);
  doc.text(data.managementSignatureLabel || 'Management Signature', margin + signatureWidth * 2 + 10, y + 25);

  // Second row: All dates below signatures
  y += 35;
  checkPageBreak(30);

  // Employee Date
  doc.line(margin, y + 20, margin + signatureWidth - 10, y + 20);
  doc.text('Date', margin, y + 25);

  // HR Date
  doc.line(margin + signatureWidth + 10, y + 20, margin + signatureWidth * 2, y + 20);
  doc.text('Date', margin + signatureWidth + 10, y + 25);

  // Management Date
  doc.line(margin + signatureWidth * 2 + 10, y + 20, pageWidth - margin, y + 20);
  doc.text('Date', margin + signatureWidth * 2 + 10, y + 25);

  // FOOTER
  y += 15;
  checkPageBreak(30);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Document Date: ${formatDate(new Date(data.currentDate))}`, margin, y);

  // Show print preview instead of auto-download
  doc.autoPrint();
  window.open(doc.output('bloburl'), '_blank');
};
