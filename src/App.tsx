import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Employees } from './pages/Employees';
import { EmployeeProfilePage } from './pages/EmployeeProfile';
import { DigitalPersonnelFiles } from './pages/DigitalPersonnelFiles';
import { Attendance } from './pages/Attendance';
import { Leave } from './pages/Leave';
import { Payroll } from './pages/Payroll';
import { Bonus } from './pages/Bonus';
import { Deductions } from './pages/Deductions';
import { MedicalRequisitions } from './pages/MedicalRequisitions';
import { MedicalHistory } from './pages/MedicalHistory';
import { Overtime } from './pages/Overtime';
import { Reports } from './pages/Reports';
import { RecruitmentPipeline } from './pages/RecruitmentPipeline';
import { Ticketing } from './pages/Ticketing';
import { Training } from './pages/Training';
import { Performance } from './pages/Performance';
import { Lifecycle } from './pages/Lifecycle';
import { UserManagement } from './pages/UserManagement';
import { Accommodation } from './pages/Accommodation';
import { WorkLocationPage } from './pages/WorkLocation';
import { OrganizationChart } from './pages/OrganizationChart';
import { FridayDuty } from './pages/FridayDuty';
import { Disciplinary } from './pages/Disciplinary';
import { StaffDisciplinary } from './pages/StaffDisciplinary';
import { StaffDashboard } from './pages/StaffDashboard';
import { StaffPayslip } from './pages/StaffPayslip';
import { StaffAttendance } from './pages/StaffAttendance';
import { PetrolRequests } from './pages/PetrolRequests';
import { Salary } from './pages/Salary';
import { FormsAndLetters } from './pages/FormsAndLetters';
import { ProbationExtensionLetter } from './pages/ProbationExtensionLetter';
import OfferLetter from './pages/OfferLetter';
import LOAGenerator from './components/LOAGenerator';
import MonthlyAttendanceExcel from './pages/MonthlyAttendanceExcel';
import AttendanceHistoryReport from './pages/AttendanceHistoryReport';
import { XpatsStaffDetails } from './pages/XpatsStaffDetails';
import { Settlement } from './pages/Settlement';
import StaffAttendanceReport from './pages/StaffAttendanceReport';
import { UserManual } from './pages/UserManual';
import { MyTasks } from './pages/MyTasks';
import { RecurringTemplates } from './pages/RecurringTemplates';
import ITPortal from './pages/ITPortal';
import AssetRegister from './pages/AssetRegister';
import AccessRegister from './pages/AccessRegister';
import { Fleet } from './pages/Fleet';
import { FleetVehicle } from './pages/FleetVehicle';
import { FleetLicense } from './pages/FleetLicense';
import { FleetAirportPass } from './pages/FleetAirportPass';
import { JobDescriptionPage } from './pages/JobDescription';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="staff-dashboard" element={<StaffDashboard />} />
            <Route path="staff-attendance" element={<StaffAttendance />} />
            <Route path="staff-payslips" element={<StaffPayslip />} />
            <Route path="staff-disciplinary" element={<StaffDisciplinary />} />
            <Route path="medical-history" element={<MedicalHistory />} />
            <Route path="employees" element={<Employees />} />
            <Route path="employees/new" element={<EmployeeProfilePage />} />
            <Route path="employees/:name" element={<EmployeeProfilePage isEditing={true} />} />
            <Route path="xpats-staff" element={<XpatsStaffDetails />} />
            <Route path="personnel-files" element={<DigitalPersonnelFiles />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="leave" element={<Leave />} />
            <Route path="payroll" element={<Payroll />} />
            <Route path="bonus" element={<Bonus />} />
            <Route path="deductions" element={<Deductions />} />
            <Route path="medical-requisitions" element={<MedicalRequisitions />} />
            <Route path="overtime" element={<Overtime />} />
            <Route path="reports" element={<Reports />} />
            <Route path="recruitment" element={<Ticketing />} />
            <Route path="ticketing" element={<Ticketing />} />
            <Route path="recruitment-pipeline" element={<RecruitmentPipeline />} />
            <Route path="training" element={<Training />} />
            <Route path="performance" element={<Performance />} />
            <Route path="lifecycle" element={<Lifecycle />} />
            <Route path="accommodation" element={<Accommodation />} />
            <Route path="work-locations" element={<WorkLocationPage />} />
            <Route path="organization-chart" element={<OrganizationChart />} />
            <Route path="friday-duty" element={<FridayDuty />} />
            <Route path="disciplinary" element={<Disciplinary />} />
            <Route path="job-descriptions" element={<JobDescriptionPage />} />
            <Route path="petrol-requests" element={<PetrolRequests />} />
            <Route path="fleet" element={<Fleet />} />
            <Route path="fleet/vehicle" element={<FleetVehicle />} />
            <Route path="fleet/license" element={<FleetLicense />} />
            <Route path="fleet/airport-pass" element={<FleetAirportPass />} />
            <Route path="salary" element={<Salary />} />
            <Route path="forms-letters" element={<FormsAndLetters />} />
            <Route path="probation-extension-letter" element={<ProbationExtensionLetter />} />
            <Route path="offer-letter" element={<OfferLetter />} />
            <Route path="letter-of-appointment" element={<LOAGenerator />} />
            <Route path="monthly-attendance" element={<MonthlyAttendanceExcel />} />
            <Route path="attendance-history-report" element={<AttendanceHistoryReport />} />
            <Route path="staff-attendance-report" element={<StaffAttendanceReport />} />
            <Route path="settlement" element={<Settlement />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="user-manual" element={<UserManual />} />
            <Route path="my-tasks" element={<MyTasks />} />
            <Route path="recurring-templates" element={<RecurringTemplates />} />
            <Route path="it-portal" element={<ITPortal />} />
            <Route path="it-assets" element={<AssetRegister />} />
            <Route path="it-access" element={<AccessRegister />} />
            <Route path="settings" element={<div className="p-4">Settings Module - Coming Soon</div>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
