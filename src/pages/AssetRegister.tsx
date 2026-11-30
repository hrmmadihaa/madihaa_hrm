import { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Plus, 
  Edit, 
  Trash2,
  Search
} from 'lucide-react';
import { 
  getAllITAssets, 
  createITAsset, 
  updateITAsset, 
  deleteITAsset,
  generateAssetId
} from '../lib/itPortal';
import type { ITAsset } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { hasPermission } from '../lib/permissions';
import { PERMISSIONS } from '../lib/permissions';

export default function AssetRegister() {
  const { user } = useAuth();
  const [assets, setAssets] = useState<ITAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingAsset, setEditingAsset] = useState<ITAsset | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Check if user has permission to view IT assets
  if (!user || !hasPermission(user.role, PERMISSIONS.IT_ASSETS_VIEW)) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-secondary-600">You don't have permission to access this page.</p>
      </div>
    );
  }

  const [formData, setFormData] = useState({
    name: '',
    type: 'laptop' as ITAsset['type'],
    brand: '',
    model: '',
    serialNumber: '',
    status: 'available' as ITAsset['status'],
    branch: '',
    purchaseDate: '',
    warrantyExpiry: ''
  });

  useEffect(() => {
    loadAssets();
  }, []);

  const loadAssets = async () => {
    try {
      const data = await getAllITAssets();
      setAssets(data);
    } catch (error) {
      console.error('Error loading assets:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingAsset) {
        await updateITAsset(editingAsset.id, {
          ...formData,
          purchaseDate: formData.purchaseDate ? new Date(formData.purchaseDate) : undefined,
          warrantyExpiry: formData.warrantyExpiry ? new Date(formData.warrantyExpiry) : undefined,
          updatedAt: new Date()
        });
      } else {
        const assetId = await generateAssetId();
        await createITAsset({
          assetId,
          ...formData,
          purchaseDate: formData.purchaseDate ? new Date(formData.purchaseDate) : undefined,
          warrantyExpiry: formData.warrantyExpiry ? new Date(formData.warrantyExpiry) : undefined
        });
      }
      loadAssets();
      setShowForm(false);
      setEditingAsset(null);
      setFormData({
        name: '',
        type: 'laptop',
        brand: '',
        model: '',
        serialNumber: '',
        status: 'available',
        branch: '',
        purchaseDate: '',
        warrantyExpiry: ''
      });
    } catch (error) {
      console.error('Error saving asset:', error);
      alert('Error saving asset');
    }
  };

  const handleEdit = (asset: ITAsset) => {
    setEditingAsset(asset);
    setFormData({
      name: asset.name,
      type: asset.type,
      brand: asset.brand,
      model: asset.model,
      serialNumber: asset.serialNumber,
      status: asset.status,
      branch: asset.branch,
      purchaseDate: asset.purchaseDate ? asset.purchaseDate.toISOString().split('T')[0] : '',
      warrantyExpiry: asset.warrantyExpiry ? asset.warrantyExpiry.toISOString().split('T')[0] : ''
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this asset?')) {
      try {
        await deleteITAsset(id);
        loadAssets();
      } catch (error) {
        console.error('Error deleting asset:', error);
        alert('Error deleting asset');
      }
    }
  };

  const filteredAssets = assets.filter(asset => {
    const matchesSearch = asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         asset.serialNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         asset.brand.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || asset.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: ITAsset['status']) => {
    switch (status) {
      case 'available': return 'bg-green-100 text-green-800';
      case 'issued': return 'bg-blue-100 text-blue-800';
      case 'maintenance': return 'bg-orange-100 text-orange-800';
      case 'retired': return 'bg-red-100 text-red-800';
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
          <h1 className="text-2xl sm:text-3xl font-bold text-secondary-900">Asset Register</h1>
          <p className="text-secondary-600 mt-1">Manage company hardware inventory</p>
        </div>
        {hasPermission(user.role, PERMISSIONS.IT_ASSETS_CREATE) && (
          <Button onClick={() => { setShowForm(true); setEditingAsset(null); }}>
            <Plus className="w-4 h-4 mr-2" />
            Add Asset
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-secondary-400" />
              <input
                type="text"
                placeholder="Search assets..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">All Status</option>
              <option value="available">Available</option>
              <option value="issued">Issued</option>
              <option value="maintenance">Maintenance</option>
              <option value="retired">Retired</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Asset List */}
      <Card>
        <CardContent className="p-6">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-secondary-200">
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Asset ID</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Name</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Type</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Brand/Model</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Serial Number</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Branch</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Assigned To</th>
                  <th className="text-left py-3 px-4 font-medium text-secondary-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssets.map((asset) => (
                  <tr key={asset.id} className="border-b border-secondary-100 hover:bg-secondary-50">
                    <td className="py-3 px-4 text-sm font-medium text-secondary-900">{asset.assetId}</td>
                    <td className="py-3 px-4 text-sm text-secondary-700">{asset.name}</td>
                    <td className="py-3 px-4 text-sm text-secondary-700 capitalize">{asset.type}</td>
                    <td className="py-3 px-4 text-sm text-secondary-700">{asset.brand} {asset.model}</td>
                    <td className="py-3 px-4 text-sm text-secondary-700">{asset.serialNumber}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(asset.status)}`}>
                        {asset.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-secondary-700">{asset.branch}</td>
                    <td className="py-3 px-4 text-sm text-secondary-700">{asset.assignedToName || '-'}</td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        {hasPermission(user.role, PERMISSIONS.IT_ASSETS_EDIT) && (
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(asset)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                        )}
                        {hasPermission(user.role, PERMISSIONS.IT_ASSETS_DELETE) && (
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(asset.id)}>
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredAssets.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-secondary-500">
                      No assets found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Asset Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardContent className="p-6">
              <h2 className="text-xl font-bold text-secondary-900 mb-6">
                {editingAsset ? 'Edit Asset' : 'Add New Asset'}
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Type *</label>
                    <select
                      required
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value as ITAsset['type'] })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="laptop">Laptop</option>
                      <option value="desktop">Desktop</option>
                      <option value="monitor">Monitor</option>
                      <option value="printer">Printer</option>
                      <option value="phone">Phone</option>
                      <option value="tablet">Tablet</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Brand *</label>
                    <input
                      type="text"
                      required
                      value={formData.brand}
                      onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Model *</label>
                    <input
                      type="text"
                      required
                      value={formData.model}
                      onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Serial Number *</label>
                    <input
                      type="text"
                      required
                      value={formData.serialNumber}
                      onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Status *</label>
                    <select
                      required
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as ITAsset['status'] })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="available">Available</option>
                      <option value="issued">Issued</option>
                      <option value="maintenance">Maintenance</option>
                      <option value="retired">Retired</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Branch *</label>
                    <input
                      type="text"
                      required
                      value={formData.branch}
                      onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Purchase Date</label>
                    <input
                      type="date"
                      value={formData.purchaseDate}
                      onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-secondary-700 mb-2">Warranty Expiry</label>
                    <input
                      type="date"
                      value={formData.warrantyExpiry}
                      onChange={(e) => setFormData({ ...formData, warrantyExpiry: e.target.value })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => { setShowForm(false); setEditingAsset(null); }}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1">
                    {editingAsset ? 'Update' : 'Add'} Asset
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
