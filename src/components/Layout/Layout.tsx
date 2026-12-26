import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import {
  Menu, X, User, LogOut, Settings,
  LayoutDashboard, Users, Calendar, CalendarCheck,
  DollarSign, Clock, BarChart, FileText, GraduationCap,
  Trophy, RefreshCw, UserCog, Building2, MapPin, Network, CalendarDays, Gift, AlertTriangle, Fuel, Wallet, Mail, Globe, Minus, Stethoscope, BookOpen, CheckSquare, Monitor, Folder, ChevronDown, ChevronRight, Repeat
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/Button';
import { motion, AnimatePresence } from 'framer-motion';
import madihaaLogo from '/Madihaa 2026 (1).png';
import { ActivityNotifications } from '../ActivityNotifications';
import { NotificationBell } from '../NotificationBell';
import { NotificationBanner } from '../NotificationBanner';
import { getEmployees } from '../../lib/employees';
import type { Employee } from '../../types';

export const Layout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [itMenuOpen, setItMenuOpen] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const { user, signOut } = useAuth();
  const location = useLocation();

  // Hide notifications on specific pages and for employee role
  const hideNotifications = location.pathname === '/salary' || location.pathname === '/disciplinary' || user?.role === 'employee';

  // Load employees to get profile photos
  useEffect(() => {
    const loadEmployees = async () => {
      try {
        const empData = await getEmployees();
        setEmployees(empData);
      } catch (error) {
        console.error('Error loading employees:', error);
      }
    };
    loadEmployees();
  }, []);

  // Get current employee's photo
  const currentEmployee = employees.find(emp => emp.employeeId === user?.employeeId || emp.id === user?.employeeId);
  const profilePhoto = currentEmployee?.photo || user?.photoURL;

  // Simplified navigation for employee role
  const employeeNavigation = [
    { name: 'My Profile', href: '/staff-dashboard', icon: User },
    { name: 'My Tasks', href: '/my-tasks', icon: CheckSquare },
    { name: 'My Attendance', href: '/staff-attendance', icon: Calendar },
    { name: 'My Leaves', href: '/leave', icon: CalendarCheck },
    { name: 'My Overtime', href: '/overtime', icon: Clock },
    { name: 'My Payslips', href: '/staff-payslips', icon: DollarSign },
    { name: 'My Disciplinary', href: '/staff-disciplinary', icon: AlertTriangle },
    { name: 'Medical History', href: '/medical-history', icon: Stethoscope },
  ] as const;

  // Full navigation for admin/manager roles
  const adminNavigation = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'My Tasks', href: '/my-tasks', icon: CheckSquare },
    ...(user?.role === 'super_admin' ? [{ name: 'Recurring Templates', href: '/recurring-templates', icon: Repeat }] : []),
    { 
      name: 'IT Portal', 
      icon: Monitor, 
      submenu: [
        { name: 'IT Requests', href: '/it-portal', icon: Monitor },
        { name: 'IT Assets', href: '/it-assets', icon: Monitor },
        { name: 'IT Access', href: '/it-access', icon: Folder }
      ]
    },
    { name: 'Employees', href: '/employees', icon: Users },
    { name: 'Xpats Staff', href: '/xpats-staff', icon: Globe },
    { name: 'Attendance', href: '/attendance', icon: Calendar },
    { name: 'Leave', href: '/leave', icon: CalendarCheck },
    { name: 'Friday Duty', href: '/friday-duty', icon: CalendarDays },
    { name: 'Disciplinary', href: '/disciplinary', icon: AlertTriangle },
    { name: 'Job Descriptions', href: '/job-descriptions', icon: FileText },
    { name: 'Payroll', href: '/payroll', icon: DollarSign },
    { name: 'Bonus', href: '/bonus', icon: Gift },
    { name: 'Deductions', href: '/deductions', icon: Minus },
    { name: 'Medical Requisitions', href: '/medical-requisitions', icon: Stethoscope },
    { name: 'Overtime', href: '/overtime', icon: Clock },
    { name: 'Petrol Requests', href: '/petrol-requests', icon: Fuel },
    { name: 'Fleet', href: '/fleet', icon: Fuel },
    { name: 'Salary', href: '/salary', icon: Wallet },
    { name: 'Forms & Letters', href: '/forms-letters', icon: Mail },
    { name: 'Reports', href: '/reports', icon: BarChart },
    { name: 'Ticketing', href: '/ticketing', icon: FileText },
    { name: 'Recruitment Pipeline', href: '/recruitment-pipeline', icon: RefreshCw },
    { name: 'Training', href: '/training', icon: GraduationCap },
    { name: 'Performance', href: '/performance', icon: Trophy },
    { name: 'Lifecycle', href: '/lifecycle', icon: RefreshCw },
    { name: 'Accommodation', href: '/accommodation', icon: Building2 },
    { name: 'Work Locations', href: '/work-locations', icon: MapPin },
    { name: 'Organization Chart', href: '/organization-chart', icon: Network },
    { name: 'User Management', href: '/users', icon: UserCog },
    { name: 'User Manual', href: '/user-manual', icon: BookOpen },
    { name: 'Settings', href: '/settings', icon: Settings },
  ] as const;

  const navigation = user?.role === 'employee' ? employeeNavigation : adminNavigation;

  return (
    <div className="min-h-screen bg-secondary-50">
      {/* Notification Banner */}
      {!hideNotifications && <NotificationBanner />}

      {/* Mobile sidebar backdrop */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Mobile sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 left-0 w-80 bg-white shadow-xl z-50 lg:hidden"
          >
            <div className="flex flex-col h-full">
              {/* Logo */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-secondary-200">
                <div className="flex items-center space-x-3">
                  <img src={madihaaLogo} alt="Madihaa Logo" className="w-10 h-10 object-contain" />
                  <div>
                    <h1 className="text-lg font-bold text-secondary-900">Madihaa HRMS</h1>
                    <p className="text-xs text-secondary-600">Human Resource Management</p>
                  </div>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="text-secondary-600 hover:text-secondary-900"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* User info */}
              <div className="px-6 py-4 border-b border-secondary-200">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                    <User className="w-6 h-6 text-primary-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-secondary-900 truncate">
                      {user?.displayName || user?.email}
                    </p>
                    <p className="text-xs text-secondary-600 capitalize">
                      {user?.role?.replace('_', ' ')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Navigation */}
              <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
                {navigation.map((item) => {
                  const Icon = item.icon;
                  if ('submenu' in item) {
                    return (
                      <div key={item.name}>
                        <button
                          onClick={() => setItMenuOpen(!itMenuOpen)}
                          className="w-full flex items-center justify-between space-x-3 px-4 py-3 text-sm font-medium rounded-lg text-secondary-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                        >
                          <div className="flex items-center space-x-3">
                            <Icon className="w-5 h-5" />
                            <span>{item.name}</span>
                          </div>
                          {itMenuOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                        {itMenuOpen && (
                          <div className="ml-8 mt-1 space-y-1">
                            {item.submenu.map((subItem) => {
                              const SubIcon = subItem.icon;
                              return (
                                <a
                                  key={subItem.name}
                                  href={subItem.href}
                                  onClick={() => setSidebarOpen(false)}
                                  className="flex items-center space-x-3 px-4 py-2 text-sm font-medium rounded-lg text-secondary-600 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                                >
                                  <SubIcon className="w-4 h-4" />
                                  <span>{subItem.name}</span>
                                </a>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return (
                    <a
                      key={item.name}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className="flex items-center space-x-3 px-4 py-3 text-sm font-medium rounded-lg text-secondary-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                    >
                      <Icon className="w-5 h-5" />
                      <span>{item.name}</span>
                    </a>
                  );
                })}
              </nav>

              {/* Logout */}
              <div className="px-4 py-4 border-t border-secondary-200">
                <Button
                  variant="ghost"
                  onClick={() => {
                    signOut();
                    setSidebarOpen(false);
                  }}
                  className="w-full justify-start"
                >
                  <LogOut className="w-5 h-5 mr-3" />
                  Sign Out
                </Button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:block lg:fixed lg:inset-y-0 lg:left-0 lg:w-80 lg:bg-white lg:shadow-xl no-print"
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-secondary-200">
            <div className="flex items-center space-x-3">
              <img src={madihaaLogo} alt="Madihaa Logo" className="w-10 h-10 object-contain" />
              <div>
                <h1 className="text-lg font-bold text-secondary-900">Madihaa HRMS</h1>
                <p className="text-xs text-secondary-600">Human Resource Management</p>
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-secondary-600 hover:text-secondary-900"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* User info */}
          <div className="px-6 py-4 border-b border-secondary-200">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                <User className="w-6 h-6 text-primary-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-secondary-900 truncate">
                  {user?.displayName || user?.email}
                </p>
                <p className="text-xs text-secondary-600 capitalize">
                  {user?.role?.replace('_', ' ')}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
            {navigation.map((item) => {
              const Icon = item.icon;
              if ('submenu' in item) {
                return (
                  <div key={item.name}>
                    <button
                      onClick={() => setItMenuOpen(!itMenuOpen)}
                      className="w-full flex items-center justify-between space-x-3 px-4 py-3 text-sm font-medium rounded-lg text-secondary-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        <Icon className="w-5 h-5" />
                        <span>{item.name}</span>
                      </div>
                      {itMenuOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                    {itMenuOpen && (
                      <div className="ml-8 mt-1 space-y-1">
                        {item.submenu.map((subItem) => {
                          const SubIcon = subItem.icon;
                          return (
                            <a
                              key={subItem.name}
                              href={subItem.href}
                              className="flex items-center space-x-3 px-4 py-2 text-sm font-medium rounded-lg text-secondary-600 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                            >
                              <SubIcon className="w-4 h-4" />
                              <span>{subItem.name}</span>
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <a
                  key={item.name}
                  href={item.href}
                  className="flex items-center space-x-3 px-4 py-3 text-sm font-medium rounded-lg text-secondary-700 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.name}</span>
                </a>
              );
            })}
          </nav>

          {/* Logout */}
          <div className="px-4 py-4 border-t border-secondary-200">
            <Button
              variant="ghost"
              onClick={signOut}
              className="w-full justify-start"
            >
              <LogOut className="w-5 h-5 mr-3" />
              Sign Out
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-80">
        {/* Top bar */}
        <header className="bg-white shadow-sm border-b border-secondary-200 no-print">
          <div className="flex items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden text-secondary-600 hover:text-secondary-900"
            >
              <Menu className="w-6 h-6" />
            </button>

            <div className="flex items-center space-x-4">
              {!hideNotifications && <NotificationBell />}
              {!hideNotifications && <ActivityNotifications />}
              {profilePhoto ? (
                <img
                  src={profilePhoto}
                  alt="Profile"
                  className="w-10 h-10 rounded-full object-cover border-2 border-secondary-200"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold">
                  {user?.displayName?.charAt(0) || user?.email?.charAt(0) || 'U'}
                </div>
              )}
              <button className="p-2 text-secondary-600 hover:text-secondary-900">
                <Settings className="w-6 h-6" />
              </button>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 sm:p-6 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
