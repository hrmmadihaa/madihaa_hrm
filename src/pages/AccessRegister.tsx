import { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import {
  Plus,
  Edit,
  Trash2,
  Search,
  Folder,
  Video
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  getAllITAccess,
  createITAccess,
  updateITAccess
} from '../lib/itPortal';
import { formatDate } from '../lib/dateUtils';
import type { ITAccess } from '../types';

export default function AccessRegister() {
  const { user } = useAuth();
  const [accessRecords, setAccessRecords] = useState<ITAccess[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ITAccess | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  const [formData, setFormData] = useState({
    type: 'folder' as ITAccess['type'],
    name: '',
    path: '',
    location: '',
    accessLevel: 'read',
    assignedTo: '',
    assignedToName: '',
    expiryDate: ''
  });

  useEffect(() => {
    loadAccessRecords();
  }, []);

  const loadAccessRecords = async () => {
    try {
      const data = await getAllITAccess();
      setAccessRecords(data);
    } catch (error) {
      console.error('Error loading access records:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingRecord) {
        await updateITAccess(editingRecord.id, {
          ...formData,
          expiryDate: formData.expiryDate ? new Date(formData.expiryDate) : undefined
        });
      } else {
        await createITAccess({
          ...formData,
          assignedTo: formData.assignedTo,
          assignedToName: formData.assignedToName,
          grantedBy: user?.employeeId || user?.id || '',
          grantedByName: user?.displayName || user?.email || 'Unknown',
          grantedAt: new Date(),
          expiryDate: formData.expiryDate ? new Date(formData.expiryDate) : undefined,
          status: 'active'
        });
      }
      loadAccessRecords();
      setShowForm(false);
      setEditingRecord(null);
      setFormData({
        type: 'folder',
        name: '',
        path: '',
        location: '',
        accessLevel: 'read',
        assignedTo: '',
        assignedToName: '',
        expiryDate: ''
      });
    } catch (error) {
      console.error('Error saving access record:', error);
      alert('Error saving access record');
    }
  };

  const handleEdit = (record: ITAccess) => {
    setEditingRecord(record);
    setFormData({
      type: record.type,
      name: record.name,
      path: record.path || '',
      location: record.location || '',
      accessLevel: record.accessLevel,
      assignedTo: record.assignedTo,
      assignedToName: record.assignedToName,
      expiryDate: record.expiryDate ? record.expiryDate.toISOString().split('T')[0] : ''
    });
    setShowForm(true);
  };

  const handleRevoke = async (id: string) => {
    try {
      await updateITAccess(id, { status: 'revoked' });
      loadAccessRecords();
    } catch (error) {
      console.error('Error revoking access:', error);
      alert('Error revoking access');
    }
  };

  const filteredRecords = accessRecords.filter(record => {
    const matchesSearch = record.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.assignedToName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || record.type === filterType;
    return matchesSearch && matchesType;
  });

  const getStatusColor = (status: ITAccess['status']) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'expired': return 'bg-red-100 text-red-800';
      case 'revoked': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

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
          <h1 className="text-2xl sm:text-3xl font-bold text-secondary-900">Access Register</h1>
          <p className="text-secondary-600 mt-1">Manage folder and CCTV access permissions</p>
        </div>
        <Button onClick={() => { setShowForm(true); setEditingRecord(null); }}>
          <Plus className="w-4 h-4 mr-2" />
          Grant Access
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-secondary-400" />
              <input
                type="text"
                placeholder="Search access records..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">All Types</option>
              <option value="folder">Folder Access</option>
              <option value="cctv">CCTV Access</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Access List */}
      <Card>
        <CardContent className="p-6">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-secondary-200">
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Type</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Name</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Path/Location</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Access Level</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Assigned To</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Granted By</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Expiry Date</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => (
                  <tr key={record.id} className="border-b border-secondary-100 hover:bg-secondary-50">
                    <td className="py-3 px-4">
                      {record.type === 'folder' ? (
                        <Folder className="w-5 h-5 text-blue-600" />
                      ) : (
                        <Video className="w-5 h-5 text-purple-600" />
                      )}
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-secondary-900">{record.name}</td>
                    <td className="py-3 px-4 text-sm text-secondary-700">
                      {record.type === 'folder' ? record.path : record.location}
                    </td>
                    <td className="py-3 px-4 text-sm text-secondary-700 capitalize">{record.accessLevel}</td>
                    <td className="py-3 px-4 text-sm text-secondary-700">{record.assignedToName}</td>
                    <td className="py-3 px-4 text-sm text-secondary-700">{record.grantedByName}</td>
                    <td className="py-3 px-4 text-sm text-secondary-700">
                      {record.expiryDate ? formatDate(record.expiryDate) : 'Never'}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(record.status)}`}>
                        {record.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" onClick={() => handleEdit(record)}>
                          <Edit className="w-4 h-4" />
                        </Button>
                        {record.status === 'active' && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleRevoke(record.id)}
                            className="text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredRecords.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-secondary-500">
                      No access records found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Access Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardContent className="p-6">
              <h2 className="text-xl font-bold text-secondary-900 mb-6">
                {editingRecord ? 'Edit Access' : 'Grant New Access'}
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Access Type *</label>
                    <select
                      required
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value as ITAccess['type'] })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="folder">Folder Access</option>
                      <option value="cctv">CCTV Access</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="e.g., Department Folder"
                    />
                  </div>
                  {formData.type === 'folder' ? (
                    <div className="col-span-2">
                      <label className="block text-sm font-medium text-secondary-700 mb-2">Folder Path *</label>
                      <input
                        type="text"
                        required
                        value={formData.path}
                        onChange={(e) => setFormData({ ...formData, path: e.target.value })}
                        className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                        placeholder="e.g., \\server\shared\department"
                      />
                    </div>
                  ) : (
                    <div className="col-span-2">
                      <label className="block text-sm font-medium text-secondary-700 mb-2">CCTV Location *</label>
                      <input
                        type="text"
                        required
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                        placeholder="e.g., Main Entrance, Reception"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Access Level *</label>
                    <select
                      required
                      value={formData.accessLevel}
                      onChange={(e) => setFormData({ ...formData, accessLevel: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="read">Read Only</option>
                      <option value="write">Read/Write</option>
                      <option value="full">Full Access</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Expiry Date</label>
                    <input
                      type="date"
                      value={formData.expiryDate}
                      onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Assigned To (Employee ID) *</label>
                    <input
                      type="text"
                      required
                      value={formData.assignedTo}
                      onChange={(e) => setFormData({ ...formData, assignedTo: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Assigned To Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.assignedToName}
                      onChange={(e) => setFormData({ ...formData, assignedToName: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => { setShowForm(false); setEditingRecord(null); }}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1">
                    {editingRecord ? 'Update' : 'Grant'} Access
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
