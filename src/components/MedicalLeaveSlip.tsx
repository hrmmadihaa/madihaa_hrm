import { useState, useEffect } from 'react';
import { Card, CardContent } from './ui/Card';
import { Button } from './ui/Button';
import { X, Printer } from 'lucide-react';
import { formatDate } from '../lib/dateUtils';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { LeaveRequest } from '../types';

type Language = 'english' | 'tamil' | 'hindi' | 'bengali';

interface MedicalLeaveSlipProps {
  isOpen: boolean;
  onClose: () => void;
  employee?: any;
  startDate?: string;
  endDate?: string;
  days?: number;
  reason?: string;
  leaveRequest?: LeaveRequest | null;
}

const translations = {
  english: {
    title: 'Medical Leave Slip',
    employeeName: 'Employee Name',
    staffId: 'Staff ID',
    department: 'Department',
    designation: 'Designation',
    leaveStartDate: 'Leave Start Date',
    leaveEndDate: 'Leave End Date',
    numberOfDays: 'Number of Days',
    reason: 'Reason for Sick Leave',
    importantNotice: 'Important Notice',
    notice1: 'Staff must show doctor in the morning if sick on current days',
    notice2: 'If staff fails to show doctor or takes leave without doctor approval, the leave will be UNPAID',
    notice3: 'For unpaid medical leave, staff must work on the next Friday as a regular working day (compensation)',
  },
  tamil: {
    title: 'மருத்துவ விடுப்பு சீட்டு',
    employeeName: 'ஊழியர் பெயர்',
    staffId: 'ஊழியர் ஐடி',
    department: 'துறை',
    designation: 'பதவி',
    leaveStartDate: 'விடுப்பு தொடக்க தேதி',
    leaveEndDate: 'விடுப்பு முடிவு தேதி',
    numberOfDays: 'நாட்கள் எண்ணிக்கை',
    reason: 'நோய்வாய்ப்பு காரணம்',
    importantNotice: 'முக்கிய அறிவிப்பு',
    notice1: 'ஊழியர் நோய்வாய்ப்பட்டிருந்தால் காலையில் மருத்துவரைச் சந்திக்க வேண்டும்',
    notice2: 'மருத்துவர் அங்கீகாரம் இல்லாமல் விடுப்பு எடுத்தால் அது ஊதியமில்லாததாக இருக்கும்',
    notice3: 'ஊதியமில்லாத மருத்துவ விடுப்புக்கு, ஊழியர் அடுத்த வெள்ளிக்கிழமை சாதாரண வேலை நாளாக வேலை செய்ய வேண்டும் (இழப்பீடு)',
  },
  hindi: {
    title: 'चिकित्सा अवकाश पत्र',
    employeeName: 'कर्मचारी का नाम',
    staffId: 'कर्मचारी आईडी',
    department: 'विभाग',
    designation: 'पद',
    leaveStartDate: 'अवकाश शुरू तिथि',
    leaveEndDate: 'अवकाश समाप्ति तिथि',
    numberOfDays: 'दिनों की संख्या',
    reason: 'बीमारी का कारण',
    importantNotice: 'महत्वपूर्ण सूचना',
    notice1: 'यदि कर्मचारी बीमार है तो सुबह डॉक्टर को दिखाना आवश्यक है',
    notice2: 'यदि कर्मचारी डॉक्टर को नहीं दिखाता या डॉक्टर की अनुमति के बिना अवकाश लेता है, तो अवकाश बिना वेतन का होगा',
    notice3: 'बिना वेतन के चिकित्सा अवकाश के लिए, कर्मचारी को अगले शुक्रवार को सामान्य कार्य दिवस के रूप में काम करना होगा (मुआवजा)',
  },
  bengali: {
    title: 'চিকিৎসা ছুটির স্লিপ',
    employeeName: 'কর্মচারীর নাম',
    staffId: 'স্টাফ আইডি',
    department: 'বিভাগ',
    designation: 'পদবি',
    leaveStartDate: 'ছুটি শুরুর তারিখ',
    leaveEndDate: 'ছুটি শেষের তারিখ',
    numberOfDays: 'দিনের সংখ্যা',
    reason: 'অসুস্থতার কারণ',
    importantNotice: 'গুরুত্বপূর্ণ নোটিশ',
    notice1: 'স্টাফ যদি অসুস্থ হয় তবে সকালে ডাক্তারের সাথে দেখা করতে হবে',
    notice2: 'ডাক্তারের অনুমোদন ছাড়া ছুটি নিলে তা অবৈতনিক হবে',
    notice3: 'অবৈতনিক চিকিৎসা ছুটির জন্য, স্টাফকে পরের শুক্রবার স্বাভাবিক কর্মদিবস হিসাবে কাজ করতে হবে (ক্ষতিপূরণ)',
  },
};

export default function MedicalLeaveSlip({ isOpen, onClose, employee, startDate, endDate, days, reason, leaveRequest }: MedicalLeaveSlipProps) {
  const [selectedLanguage, setSelectedLanguage] = useState<Language>('english');
  const [compensationFriday, setCompensationFriday] = useState<string>('');
  const [loadingCompensation, setLoadingCompensation] = useState(false);
  
  // Use leaveRequest data if provided, otherwise use individual props
  const displayEmployee = employee;
  const displayStartDate = leaveRequest ? leaveRequest.startDate : startDate;
  const displayEndDate = leaveRequest ? leaveRequest.endDate : endDate;
  const displayDays = leaveRequest ? leaveRequest.days : days;
  const displayReason = leaveRequest ? leaveRequest.reason : reason;

  const t = translations[selectedLanguage];

  // Calculate compensation Friday based on Friday duty schedule
  useEffect(() => {
    const calculateCompensationFriday = async () => {
      if (!displayEmployee?.employeeId || !displayStartDate) return;

      setLoadingCompensation(true);
      try {
        // Fetch Friday schedule from Firestore
        const scheduleDoc = await getDoc(doc(db, 'friday_schedules', 'current'));
        
        if (!scheduleDoc.exists()) {
          console.log('No Friday schedule found');
          setLoadingCompensation(false);
          return;
        }

        const scheduleData = scheduleDoc.data() as { [date: string]: { [empId: string]: { status: string; remarks: string } } };
        const empId = displayEmployee.employeeId;
        const sicknessDate = new Date(displayStartDate);
        sicknessDate.setHours(0, 0, 0, 0);

        // Get all Fridays from the schedule
        const fridays = Object.keys(scheduleData)
          .map(dateStr => new Date(dateStr))
          .filter(date => date.getDay() === 5) // Ensure it's a Friday
          .sort((a, b) => a.getTime() - b.getTime());

        // Find the next "Off" Friday after the sickness date
        let nextOffFriday: Date | null = null;
        
        for (const friday of fridays) {
          if (friday <= sicknessDate) continue; // Skip past dates
          
          const dateString = friday.toISOString().split('T')[0];
          const entry = scheduleData[dateString]?.[empId];
          
          if (entry?.status === 'Off') {
            nextOffFriday = friday;
            break;
          }
        }

        if (nextOffFriday) {
          const formattedDate = nextOffFriday.toISOString().split('T')[0];
          setCompensationFriday(formattedDate);
          console.log(`Compensation Friday calculated: ${formattedDate}`);
        }
      } catch (error) {
        console.error('Error calculating compensation Friday:', error);
      } finally {
        setLoadingCompensation(false);
      }
    };

    calculateCompensationFriday();
  }, [displayEmployee, displayStartDate]);

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  const slipNo = `MED-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-secondary-900">Medical Leave Slip</h2>
            <div className="flex items-center gap-3">
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value as Language)}
                className="px-3 py-2 border border-secondary-300 rounded-lg text-sm"
              >
                <option value="english">English</option>
                <option value="tamil">தமிழ் (Tamil)</option>
                <option value="hindi">हिंदी (Hindi)</option>
                <option value="bengali">বাংলা (Bengali)</option>
              </select>
              <Button variant="ghost" size="sm" onClick={onClose}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Printable Slip */}
          <div className="bg-white border-2 border-gray-300 p-6 mb-6" id="medical-slip">
            {/* Company Letterhead */}
            <div className="text-center mb-6 border-b-2 border-gray-300 pb-4">
              <img src="/Madihaa HRMS Team Logo.png" alt="Madihaa Logo" className="h-20 mx-auto mb-2" />
              <h1 className="text-2xl font-bold text-secondary-900">Madihaa HR Management System</h1>
              <h2 className="text-xl font-semibold text-secondary-700 mt-2">{translations.english.title} / {t.title}</h2>
              <p className="text-sm text-secondary-600">Slip No: {slipNo}</p>
              <p className="text-sm text-secondary-600">Date: {formatDate(new Date())}</p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-semibold text-secondary-700">{translations.english.employeeName} / {t.employeeName}:</p>
                  <p className="text-base text-secondary-900">{displayEmployee?.fullName || displayEmployee?.name || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-secondary-700">{translations.english.staffId} / {t.staffId}:</p>
                  <p className="text-base text-secondary-900">{displayEmployee?.employeeId || displayEmployee?.staffId || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-secondary-700">{translations.english.department} / {t.department}:</p>
                  <p className="text-base text-secondary-900">{displayEmployee?.department || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-secondary-700">{translations.english.designation} / {t.designation}:</p>
                  <p className="text-base text-secondary-900">{displayEmployee?.designation || displayEmployee?.occupation || 'N/A'}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-semibold text-secondary-700">{translations.english.leaveStartDate} / {t.leaveStartDate}:</p>
                  <p className="text-base text-secondary-900">{formatDate(new Date(displayStartDate || ''))}</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-secondary-700">{translations.english.leaveEndDate} / {t.leaveEndDate}:</p>
                  <p className="text-base text-secondary-900">{formatDate(new Date(displayEndDate || ''))}</p>
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-secondary-700">{translations.english.numberOfDays} / {t.numberOfDays}:</p>
                <p className="text-base text-secondary-900">{displayDays} day(s)</p>
              </div>

              <div>
                <p className="text-sm font-semibold text-secondary-700">{translations.english.reason} / {t.reason}:</p>
                <p className="text-base text-secondary-900">{displayReason || 'N/A'}</p>
              </div>

              <div className="bg-yellow-50 border border-yellow-300 p-4 rounded mt-4">
                <h3 className="font-bold text-yellow-800 mb-2">{translations.english.importantNotice} / {t.importantNotice}:</h3>
                <ul className="text-sm text-yellow-900 space-y-1 list-disc list-inside">
                  <li>{translations.english.notice1} / {t.notice1}</li>
                  <li>{translations.english.notice2} / {t.notice2}</li>
                  <li>{translations.english.notice3} / {t.notice3}</li>
                </ul>
              </div>

              {compensationFriday && (
                <div className="bg-red-50 border border-red-300 p-4 rounded mt-4">
                  <h3 className="font-bold text-red-800 mb-2">Compensation Work Day / இழப்பீடு வேலை நாள் / ক্ষতিপূরণ কর্মদিবস:</h3>
                  <p className="text-base text-red-900 font-semibold">
                    {formatDate(new Date(compensationFriday))} (Friday)
                  </p>
                  <p className="text-sm text-red-700 mt-1">
                    {loadingCompensation ? 'Calculating...' : 'Employee must work on this day as compensation for unpaid medical leave.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <Button onClick={handlePrint} className="flex-1">
              <Printer className="w-4 h-4 mr-2" />
              Print Slip
            </Button>
            <Button variant="secondary" onClick={onClose} className="flex-1">
              Close
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
