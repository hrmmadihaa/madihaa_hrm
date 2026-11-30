import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, Plus, Printer, Edit, Trash2, X, RefreshCw, User } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { 
  createJobDescription, 
  getJobDescriptions, 
  updateJobDescription, 
  deleteJobDescription,
  type JobDescription as JobDescriptionType
} from '../lib/jobDescriptions';
import { printJobDescription } from '../lib/printJobDescription';
import { logActivity } from '../lib/activityLog';
import { formatDate } from '../lib/dateUtils';
import { getEmployees } from '../lib/employees';
import type { Employee } from '../types';

export const JobDescriptionPage = () => {
  const [jobDescriptions, setJobDescriptions] = useState<JobDescriptionType[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [editingJobDescription, setEditingJobDescription] = useState<JobDescriptionType | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState('');
  const [selectedJobDescription, setSelectedJobDescription] = useState<JobDescriptionType | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

  const [formData, setFormData] = useState({
    jobTitle: '',
    department: '',
    location: '',
    reportingTo: '',
    jobPurpose: '',
    responsibilities: '',
    authorityBoundaries: '',
    performanceKPIs: '',
    assignedEmployees: [] as string[],
    employeeSignatureLabel: 'Employee Signature',
    hrSignatureLabel: 'HR Manager Signature',
    managementSignatureLabel: 'Management Signature',
  });

  useEffect(() => {
    loadJobDescriptions();
    loadEmployees();
  }, []);

  const loadEmployees = async () => {
    try {
      const empData = await getEmployees();
      setEmployees(empData);
    } catch (error) {
      console.error('Error loading employees:', error);
    }
  };

  const loadJobDescriptions = async () => {
    try {
      setLoading(true);
      const descriptions = await getJobDescriptions();
      setJobDescriptions(descriptions);
    } catch (error) {
      console.error('Error loading job descriptions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    try {
      if (editingJobDescription) {
        await updateJobDescription(editingJobDescription.id!, formData);
        await logActivity(
          'updated',
          'job_description',
          formData.jobTitle,
          `Updated job description for ${formData.jobTitle}`
        );
      } else {
        await createJobDescription(formData);
        await logActivity(
          'created',
          'job_description',
          formData.jobTitle,
          `Created job description for ${formData.jobTitle}`
        );
      }
      await loadJobDescriptions();
      setShowForm(false);
      setEditingJobDescription(null);
      resetForm();
    } catch (error) {
      console.error('Error saving job description:', error);
      alert('Error saving job description. Please try again.');
    }
  };

  const resetForm = () => {
    setFormData({
      jobTitle: '',
      department: '',
      location: '',
      reportingTo: '',
      jobPurpose: '',
      responsibilities: '',
      authorityBoundaries: '',
      performanceKPIs: '',
      assignedEmployees: [],
      employeeSignatureLabel: 'Employee Signature',
      hrSignatureLabel: 'HR Manager Signature',
      managementSignatureLabel: 'Management Signature',
    });
  };

  const handleEdit = (jd: JobDescriptionType) => {
    setEditingJobDescription(jd);
    setFormData({
      ...jd,
      assignedEmployees: jd.assignedEmployees || [],
      employeeSignatureLabel: jd.employeeSignatureLabel || 'Employee Signature',
      hrSignatureLabel: jd.hrSignatureLabel || 'HR Manager Signature',
      managementSignatureLabel: jd.managementSignatureLabel || 'Management Signature',
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string, jobTitle: string) => {
    if (confirm(`Are you sure you want to delete the job description for ${jobTitle}?`)) {
      try {
        await deleteJobDescription(id);
        await logActivity(
          'deleted',
          'job_description',
          jobTitle,
          `Deleted job description for ${jobTitle}`
        );
        await loadJobDescriptions();
      } catch (error) {
        console.error('Error deleting job description:', error);
        alert('Error deleting job description. Please try again.');
      }
    }
  };

  const filteredDescriptions = jobDescriptions.filter(jd =>
    jd.jobTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
    jd.department.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-secondary-900">Job Descriptions</h1>
          <p className="text-secondary-600 mt-1">Manage job description templates</p>
        </div>
        <Button onClick={() => { setShowForm(true); resetForm(); setEditingJobDescription(null); }} className="w-full sm:w-auto">
          <Plus className="w-5 h-5 mr-2" />
          New Job Description
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <Input
            placeholder="Search by job title or department..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            icon={<Search className="w-5 h-5 text-secondary-400" />}
          />
        </CardContent>
      </Card>

      {/* Job Descriptions List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-secondary-900">Job Descriptions</h2>
            <Button onClick={loadJobDescriptions} variant="secondary" size="sm">
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {filteredDescriptions.length === 0 ? (
            <p className="text-sm text-secondary-600">No job descriptions found.</p>
          ) : (
            <div className="space-y-3">
              {filteredDescriptions.map((jd) => (
                <div key={jd.id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-gray-900">{jd.jobTitle}</h3>
                        <span className="text-sm text-gray-500">({jd.department})</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-gray-600">Location:</span>
                          <span className="ml-2">{jd.location}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Created:</span>
                          <span className="ml-2">{jd.createdAt ? formatDate(new Date(jd.createdAt.seconds * 1000)) : 'N/A'}</span>
                        </div>
                        {jd.assignedEmployees && jd.assignedEmployees.length > 0 && (
                          <div className="col-span-2">
                            <span className="text-gray-600">Assigned Staff:</span>
                            <span className="ml-2">{jd.assignedEmployees.length} employees</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => {
                          setSelectedJobDescription(jd);
                          setShowEmployeeModal(true);
                        }}
                        variant="secondary"
                        size="sm"
                      >
                        <User className="w-4 h-4 mr-2" />
                        Generate for Employee
                      </Button>
                      <Button
                        onClick={() => printJobDescription({ ...jd, currentDate: new Date().toISOString() })}
                        variant="secondary"
                        size="sm"
                      >
                        <Printer className="w-4 h-4 mr-2" />
                        Print
                      </Button>
                      <Button
                        onClick={() => handleEdit(jd)}
                        variant="secondary"
                        size="sm"
                      >
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                      <Button
                        onClick={() => handleDelete(jd.id!, jd.jobTitle)}
                        variant="secondary"
                        size="sm"
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Job Description Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl shadow-xl w-full max-w-3xl my-8"
          >
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">
                {editingJobDescription ? 'Edit Job Description' : 'New Job Description'}
              </h2>
              <button
                onClick={() => { setShowForm(false); setEditingJobDescription(null); resetForm(); }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Job Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Job Title *
                </label>
                <input
                  type="text"
                  required
                  value={formData.jobTitle}
                  onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="e.g., HR Manager"
                />
              </div>

              {/* Department */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Department *
                </label>
                <input
                  type="text"
                  required
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="e.g., Human Resources"
                />
              </div>

              {/* Location */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Location *
                </label>
                <input
                  type="text"
                  required
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="e.g., Malé"
                />
              </div>

              {/* Reporting To */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reporting To *
                </label>
                <input
                  type="text"
                  required
                  value={formData.reportingTo}
                  onChange={(e) => setFormData({ ...formData, reportingTo: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="e.g., General Manager"
                />
              </div>

              {/* Job Purpose */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Job Purpose *
                </label>
                <textarea
                  required
                  value={formData.jobPurpose}
                  onChange={(e) => setFormData({ ...formData, jobPurpose: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  rows={4}
                  placeholder="Brief overview of the role..."
                />
              </div>

              {/* Responsibilities */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Key Responsibilities and Duties *
                </label>
                <textarea
                  required
                  value={formData.responsibilities}
                  onChange={(e) => setFormData({ ...formData, responsibilities: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  rows={8}
                  placeholder="List the main responsibilities..."
                />
              </div>

              {/* Authority & Work Boundaries */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Authority & Work Boundaries *
                </label>
                <textarea
                  required
                  value={formData.authorityBoundaries}
                  onChange={(e) => setFormData({ ...formData, authorityBoundaries: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  rows={4}
                  placeholder="Define authority limits and work boundaries..."
                />
              </div>

              {/* Performance KPIs */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Performance Expectations (KPIs) *
                </label>
                <textarea
                  required
                  value={formData.performanceKPIs}
                  onChange={(e) => setFormData({ ...formData, performanceKPIs: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  rows={4}
                  placeholder="List performance indicators..."
                />
              </div>

              {/* Assigned Employees */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Assign Staff to this Position
                </label>
                <div className="border border-gray-300 rounded-lg p-3 max-h-48 overflow-y-auto">
                  {employees.map((emp) => (
                    <label key={emp.id} className="flex items-center gap-2 py-2 cursor-pointer hover:bg-gray-50 px-2 rounded">
                      <input
                        type="checkbox"
                        checked={formData.assignedEmployees.includes(emp.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({
                              ...formData,
                              assignedEmployees: [...formData.assignedEmployees, emp.id],
                            });
                          } else {
                            setFormData({
                              ...formData,
                              assignedEmployees: formData.assignedEmployees.filter(id => id !== emp.id),
                            });
                          }
                        }}
                        className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                      />
                      <span className="text-sm">
                        {emp.fullName} ({emp.employeeId})
                      </span>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {formData.assignedEmployees.length} staff assigned
                </p>
              </div>

              {/* Signature Labels */}
              <div className="border-t border-gray-200 pt-4">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Signature Labels (Customize signature positions)
                </label>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Employee Signature Label</label>
                    <input
                      type="text"
                      value={formData.employeeSignatureLabel}
                      onChange={(e) => setFormData({ ...formData, employeeSignatureLabel: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                      placeholder="e.g., Employee Signature"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">HR Signature Label</label>
                    <input
                      type="text"
                      value={formData.hrSignatureLabel}
                      onChange={(e) => setFormData({ ...formData, hrSignatureLabel: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                      placeholder="e.g., HR Manager Signature"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Management Signature Label</label>
                    <input
                      type="text"
                      value={formData.managementSignatureLabel}
                      onChange={(e) => setFormData({ ...formData, managementSignatureLabel: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                      placeholder="e.g., Management Signature"
                    />
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <Button onClick={handleSubmit} className="flex-1">
                  <Printer className="w-4 h-4 mr-2" />
                  {editingJobDescription ? 'Update' : 'Save'}
                </Button>
                <Button
                  onClick={() => { setShowForm(false); setEditingJobDescription(null); resetForm(); }}
                  variant="secondary"
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Employee Selection Modal */}
      {showEmployeeModal && selectedJobDescription && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl shadow-xl w-full max-w-md"
          >
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">Select Employee</h2>
              <button
                onClick={() => {
                  setShowEmployeeModal(false);
                  setSelectedJobDescription(null);
                  setSelectedEmployee(null);
                  setEmployeeSearchTerm('');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Search Employee
                </label>
                <Input
                  placeholder="Search by name or ID..."
                  value={employeeSearchTerm}
                  onChange={(e) => setEmployeeSearchTerm(e.target.value)}
                  icon={<Search className="w-5 h-5 text-secondary-400" />}
                />
              </div>

              <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg">
                {employees
                  .filter(emp =>
                    emp.fullName.toLowerCase().includes(employeeSearchTerm.toLowerCase()) ||
                    emp.employeeId.toLowerCase().includes(employeeSearchTerm.toLowerCase())
                  )
                  .map((emp) => (
                    <button
                      key={emp.id}
                      onClick={() => setSelectedEmployee(emp)}
                      className={`w-full text-left px-4 py-3 border-b border-gray-100 hover:bg-gray-50 flex items-center gap-3 ${
                        selectedEmployee?.id === emp.id ? 'bg-blue-50' : ''
                      }`}
                    >
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">{emp.fullName}</div>
                        <div className="text-sm text-gray-500">{emp.employeeId}</div>
                      </div>
                      {selectedEmployee?.id === emp.id && (
                        <div className="w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                          <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      )}
                    </button>
                  ))}
              </div>

              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <Button
                  onClick={() => {
                    if (selectedEmployee) {
                      printJobDescription({
                        ...selectedJobDescription,
                        currentDate: new Date().toISOString(),
                        employeeName: selectedEmployee.fullName,
                        employeeId: selectedEmployee.employeeId,
                      });
                      setShowEmployeeModal(false);
                      setSelectedJobDescription(null);
                      setSelectedEmployee(null);
                      setEmployeeSearchTerm('');
                    }
                  }}
                  className="flex-1"
                  disabled={!selectedEmployee}
                >
                  <Printer className="w-4 h-4 mr-2" />
                  Generate & Print
                </Button>
                <Button
                  onClick={() => {
                    setShowEmployeeModal(false);
                    setSelectedJobDescription(null);
                    setSelectedEmployee(null);
                    setEmployeeSearchTerm('');
                  }}
                  variant="secondary"
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
