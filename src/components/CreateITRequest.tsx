import { useState } from 'react';
import { Card, CardContent } from './ui/Card';
import { Button } from './ui/Button';
import { X, Monitor, Folder, Video } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { 
  createITRequest, 
  generateRequestId
} from '../lib/itPortal';
import type { ITRequestType, ITRequestPriority } from '../types';

interface CreateITRequestProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CreateITRequest({ isOpen, onClose, onSuccess }: CreateITRequestProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'hardware' as ITRequestType,
    priority: 'medium' as ITRequestPriority,
    dueDate: '',
    businessJustification: '',
    accessDetails: {
      folderPath: '',
      cctvLocation: '',
      accessLevel: 'read'
    }
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.employeeId) {
      alert('User profile incomplete. Please contact HR to set up your employee ID.');
      return;
    }

    setLoading(true);
    try {
      const requestId = await generateRequestId();
      
      await createITRequest({
        requestId,
        title: formData.title,
        description: formData.description,
        type: formData.type,
        status: 'pending_gm',
        priority: formData.priority,
        requestedBy: user.employeeId,
        requestedByName: user.displayName || user.email || 'Unknown',
        requestedByEmail: user.email || '',
        requestedByBranch: (user as any).branch || 'Unknown',
        requestedByDepartment: (user as any).department || 'Unknown',
        businessJustification: formData.businessJustification || undefined,
        dueDate: formData.dueDate ? new Date(formData.dueDate) : undefined,
        accessDetails: (formData.type === 'access_folder' || formData.type === 'access_cctv') 
          ? formData.accessDetails 
          : undefined
      });

      onSuccess();
      onClose();
      setFormData({
        title: '',
        description: '',
        type: 'hardware',
        priority: 'medium',
        dueDate: '',
        businessJustification: '',
        accessDetails: {
          folderPath: '',
          cctvLocation: '',
          accessLevel: 'read'
        }
      });
    } catch (error) {
      console.error('Error creating IT request:', error);
      alert('Error creating IT request: ' + (error as any).message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-secondary-900">Create IT Request</h2>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Request Type */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Request Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { value: 'hardware', label: 'Hardware', icon: Monitor },
                  { value: 'software', label: 'Software', icon: Monitor },
                  { value: 'access_folder', label: 'Folder Access', icon: Folder },
                  { value: 'access_cctv', label: 'CCTV Access', icon: Video }
                ].map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => setFormData({ ...formData, type: type.value as ITRequestType })}
                    className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-colors ${
                      formData.type === type.value
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-secondary-200 hover:border-secondary-300 text-secondary-600'
                    }`}
                  >
                    <type.icon className="w-6 h-6" />
                    <span className="text-sm font-medium">{type.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Title *
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="e.g., New Laptop Request"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Description *
              </label>
              <textarea
                required
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={4}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="Provide detailed description of your request..."
              />
            </div>

            {/* Priority */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Priority
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value as ITRequestPriority })}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            {/* Due Date */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Due Date (Optional)
              </label>
              <input
                type="date"
                value={formData.dueDate}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            {/* Business Justification */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Business Justification
              </label>
              <textarea
                value={formData.businessJustification}
                onChange={(e) => setFormData({ ...formData, businessJustification: e.target.value })}
                rows={3}
                className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="Explain the business need for this request..."
              />
            </div>

            {/* Access Details (for folder/CCTV requests) */}
            {(formData.type === 'access_folder' || formData.type === 'access_cctv') && (
              <div className="space-y-3 p-4 bg-secondary-50 rounded-lg">
                <h3 className="font-medium text-secondary-900">Access Details</h3>
                
                {formData.type === 'access_folder' && (
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">
                      Folder Path *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.accessDetails.folderPath}
                      onChange={(e) => setFormData({
                        ...formData,
                        accessDetails: { ...formData.accessDetails, folderPath: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="e.g., \\server\shared\department"
                    />
                  </div>
                )}

                {formData.type === 'access_cctv' && (
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">
                      CCTV Location *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.accessDetails.cctvLocation}
                      onChange={(e) => setFormData({
                        ...formData,
                        accessDetails: { ...formData.accessDetails, cctvLocation: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="e.g., Main Entrance, Reception"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    Access Level *
                  </label>
                  <select
                    required
                    value={formData.accessDetails.accessLevel}
                    onChange={(e) => setFormData({
                      ...formData,
                      accessDetails: { ...formData.accessDetails, accessLevel: e.target.value }
                    })}
                    className="w-full px-3 py-2 border border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="read">Read Only</option>
                    <option value="write">Read/Write</option>
                    <option value="full">Full Access</option>
                  </select>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={onClose}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="flex-1"
              >
                {loading ? 'Creating...' : 'Submit Request'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
