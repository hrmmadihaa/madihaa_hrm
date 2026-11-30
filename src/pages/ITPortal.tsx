import { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  Plus, 
  Monitor, 
  Folder, 
  Video,
  TrendingUp,
  Eye,
  X,
  Check,
  XCircle,
  Play
} from 'lucide-react';
import { 
  getAllITRequests,
  updateITRequest,
  validateTransition,
  createITAuditLog
} from '../lib/itPortal';
import { useAuth } from '../contexts/AuthContext';
import type { ITRequest, ITRequestStatus } from '../types';
import CreateITRequest from '../components/CreateITRequest';
import { hasPermission } from '../lib/permissions';
import { PERMISSIONS } from '../lib/permissions';

export default function ITPortal() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<ITRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<ITRequest | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Check if user has permission to view IT portal
  if (!user || !hasPermission(user.role, PERMISSIONS.IT_PORTAL_VIEW)) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-secondary-600">You don't have permission to access this page.</p>
      </div>
    );
  }

  useEffect(() => {
    loadRequests();
  }, []);

  const loadRequests = async () => {
    try {
      const data = await getAllITRequests();
      setRequests(data);
    } catch (error) {
      console.error('Error loading IT requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (requestId: string, nextStatus: ITRequestStatus, comments?: string) => {
    if (!user) return;

    const currentRequest = requests.find(r => r.id === requestId);
    if (!currentRequest) return;

    const validation = validateTransition(currentRequest.status, nextStatus, user.role);
    if (!validation.valid) {
      alert(validation.error);
      return;
    }

    try {
      const updates: any = { status: nextStatus };

      // GM Decision
      if (nextStatus === 'pending_ops' || nextStatus === 'rejected_gm') {
        updates.gmDecision = {
          action: nextStatus === 'pending_ops' ? 'approved' : 'rejected',
          decisionBy: user.employeeId || user.id,
          decisionByName: user.displayName || user.email || 'Unknown',
          decisionAt: new Date(),
          comments
        };
      }

      // Ops Decision
      if (nextStatus === 'pending_it' || nextStatus === 'returned_clarification') {
        updates.opsDecision = {
          action: nextStatus === 'pending_it' ? 'acknowledged' : 'returned',
          decisionBy: user.employeeId || user.id,
          decisionByName: user.displayName || user.email || 'Unknown',
          decisionAt: new Date(),
          comments
        };
      }

      // IT Work
      if (nextStatus === 'in_progress') {
        updates.itWork = {
          ...currentRequest.itWork,
          assignedTo: user.employeeId || user.id,
          assignedToName: user.displayName || user.email || 'Unknown',
          startedAt: new Date()
        };
      }

      if (nextStatus === 'completed') {
        updates.itWork = {
          ...currentRequest.itWork,
          completedAt: new Date(),
          resolution: comments
        };
      }

      await updateITRequest(requestId, updates);

      // Create audit log
      await createITAuditLog({
        userId: user.employeeId || user.id,
        userName: user.displayName || user.email || 'Unknown',
        userRole: user.role,
        requestId,
        action: `Status changed to ${nextStatus}`,
        oldStatus: currentRequest.status,
        newStatus: nextStatus,
        details: comments
      });

      loadRequests();
      setSelectedRequest(null);
    } catch (error) {
      console.error('Error updating request:', error);
      alert('Error updating request');
    }
  };

  const canApproveGM = () => {
    return user?.role === 'general_manager' || user?.role === 'super_admin';
  };

  const canAcknowledgeOps = (request: ITRequest) => {
    return (user?.role === 'operations_manager' || user?.role === 'super_admin') && request.gmDecision?.action === 'approved';
  };

  const canExecuteIT = (request: ITRequest) => {
    return (user?.role === 'it_officer' || user?.role === 'super_admin') && 
           request.gmDecision?.action === 'approved' && 
           request.opsDecision?.action === 'acknowledged';
  };

  const filteredRequests = filterStatus === 'all' 
    ? requests 
    : requests.filter(r => r.status === filterStatus);

  const pendingGM = requests.filter(r => r.status === 'pending_gm').length;
  const pendingOps = requests.filter(r => r.status === 'pending_ops').length;
  const pendingIT = requests.filter(r => r.status === 'pending_it').length;
  const inProgress = requests.filter(r => r.status === 'in_progress').length;
  const completed = requests.filter(r => r.status === 'completed').length;

  const getStatusColor = (status: ITRequestStatus) => {
    switch (status) {
      case 'pending_gm': return 'bg-yellow-100 text-yellow-800';
      case 'pending_ops': return 'bg-blue-100 text-blue-800';
      case 'pending_it': return 'bg-purple-100 text-purple-800';
      case 'in_progress': return 'bg-indigo-100 text-indigo-800';
      case 'on_hold': return 'bg-orange-100 text-orange-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'rejected_gm': return 'bg-red-100 text-red-800';
      case 'returned_clarification': return 'bg-amber-100 text-amber-800';
      case 'cancelled': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: ITRequestStatus) => {
    switch (status) {
      case 'pending_gm': return 'Pending GM Approval';
      case 'pending_ops': return 'Pending Operations';
      case 'pending_it': return 'Pending IT Action';
      case 'in_progress': return 'In Progress';
      case 'on_hold': return 'On Hold';
      case 'completed': return 'Completed';
      case 'rejected_gm': return 'Rejected by GM';
      case 'returned_clarification': return 'Returned for Clarification';
      case 'cancelled': return 'Cancelled';
      default: return status;
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'hardware': return <Monitor className="w-5 h-5" />;
      case 'software': return <Monitor className="w-5 h-5" />;
      case 'access_folder': return <Folder className="w-5 h-5" />;
      case 'access_cctv': return <Video className="w-5 h-5" />;
      default: return <Monitor className="w-5 h-5" />;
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
          <h1 className="text-2xl sm:text-3xl font-bold text-secondary-900">IT Portal</h1>
          <p className="text-secondary-600 mt-1">Manage IT requests, assets, and access permissions</p>
        </div>
        {hasPermission(user.role, PERMISSIONS.IT_PORTAL_CREATE) && (
          <Button onClick={() => setShowCreateForm(true)}>
            <Plus className="w-4 h-4 mr-2" />
            New Request
          </Button>
        )}
      </div>

      <CreateITRequest 
        isOpen={showCreateForm} 
        onClose={() => setShowCreateForm(false)} 
        onSuccess={loadRequests} 
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-secondary-600">Pending GM</p>
                <p className="text-2xl font-bold text-secondary-900">{pendingGM}</p>
              </div>
              <Clock className="w-8 h-8 text-yellow-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-secondary-600">Pending Ops</p>
                <p className="text-2xl font-bold text-secondary-900">{pendingOps}</p>
              </div>
              <AlertCircle className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-secondary-600">Pending IT</p>
                <p className="text-2xl font-bold text-secondary-900">{pendingIT}</p>
              </div>
              <TrendingUp className="w-8 h-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-secondary-600">In Progress</p>
                <p className="text-2xl font-bold text-secondary-900">{inProgress}</p>
              </div>
              <AlertCircle className="w-8 h-8 text-indigo-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-secondary-600">Completed</p>
                <p className="text-2xl font-bold text-secondary-900">{completed}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Requests */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">All Requests</h2>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 border border-secondary-300 rounded-lg text-sm"
            >
              <option value="all">All Status</option>
              <option value="pending_gm">Pending GM</option>
              <option value="pending_ops">Pending Ops</option>
              <option value="pending_it">Pending IT</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div className="space-y-3">
            {filteredRequests.map((request) => (
              <div
                key={request.id}
                className="flex items-center justify-between p-4 bg-secondary-50 rounded-lg hover:bg-secondary-100 transition-colors cursor-pointer"
                onClick={() => setSelectedRequest(request)}
              >
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-primary-100 rounded-lg text-primary-600">
                    {getTypeIcon(request.type)}
                  </div>
                  <div>
                    <p className="font-medium text-secondary-900">{request.title}</p>
                    <p className="text-sm text-secondary-600">{request.requestId}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(request.status)}`}>
                    {getStatusLabel(request.status)}
                  </span>
                  <span className="text-sm text-secondary-600">{request.requestedByName}</span>
                  <Eye className="w-4 h-4 text-secondary-400" />
                </div>
              </div>
            ))}
            {filteredRequests.length === 0 && (
              <p className="text-center text-secondary-500 py-8">No IT requests found</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Request Detail Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-secondary-900">Request Details</h2>
                <Button variant="ghost" size="sm" onClick={() => setSelectedRequest(null)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-secondary-600">Request ID</p>
                    <p className="font-medium text-secondary-900">{selectedRequest.requestId}</p>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-600">Status</p>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(selectedRequest.status)}`}>
                      {getStatusLabel(selectedRequest.status)}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-600">Type</p>
                    <p className="font-medium text-secondary-900 capitalize">{selectedRequest.type}</p>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-600">Priority</p>
                    <p className="font-medium text-secondary-900 capitalize">{selectedRequest.priority}</p>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-600">Requested By</p>
                    <p className="font-medium text-secondary-900">{selectedRequest.requestedByName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-600">Branch</p>
                    <p className="font-medium text-secondary-900">{selectedRequest.requestedByBranch}</p>
                  </div>
                </div>

                <div>
                  <p className="text-sm text-secondary-600 mb-1">Title</p>
                  <p className="font-medium text-secondary-900">{selectedRequest.title}</p>
                </div>

                <div>
                  <p className="text-sm text-secondary-600 mb-1">Description</p>
                  <p className="text-secondary-700">{selectedRequest.description}</p>
                </div>

                {selectedRequest.businessJustification && (
                  <div>
                    <p className="text-sm text-secondary-600 mb-1">Business Justification</p>
                    <p className="text-secondary-700">{selectedRequest.businessJustification}</p>
                  </div>
                )}

                {selectedRequest.gmDecision && (
                  <div className="p-4 bg-yellow-50 rounded-lg">
                    <p className="text-sm font-medium text-yellow-800 mb-2">GM Decision</p>
                    <p className="text-sm text-yellow-700">
                      <span className="font-medium">Action:</span> {selectedRequest.gmDecision.action}
                    </p>
                    <p className="text-sm text-yellow-700">
                      <span className="font-medium">By:</span> {selectedRequest.gmDecision.decisionByName}
                    </p>
                    {selectedRequest.gmDecision.comments && (
                      <p className="text-sm text-yellow-700 mt-2">
                        <span className="font-medium">Comments:</span> {selectedRequest.gmDecision.comments}
                      </p>
                    )}
                  </div>
                )}

                {selectedRequest.opsDecision && (
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm font-medium text-blue-800 mb-2">Operations Decision</p>
                    <p className="text-sm text-blue-700">
                      <span className="font-medium">Action:</span> {selectedRequest.opsDecision.action}
                    </p>
                    <p className="text-sm text-blue-700">
                      <span className="font-medium">By:</span> {selectedRequest.opsDecision.decisionByName}
                    </p>
                    {selectedRequest.opsDecision.comments && (
                      <p className="text-sm text-blue-700 mt-2">
                        <span className="font-medium">Comments:</span> {selectedRequest.opsDecision.comments}
                      </p>
                    )}
                  </div>
                )}

                {selectedRequest.itWork && (
                  <div className="p-4 bg-purple-50 rounded-lg">
                    <p className="text-sm font-medium text-purple-800 mb-2">IT Work</p>
                    {selectedRequest.itWork.assignedToName && (
                      <p className="text-sm text-purple-700">
                        <span className="font-medium">Assigned To:</span> {selectedRequest.itWork.assignedToName}
                      </p>
                    )}
                    {selectedRequest.itWork.resolution && (
                      <p className="text-sm text-purple-700 mt-2">
                        <span className="font-medium">Resolution:</span> {selectedRequest.itWork.resolution}
                      </p>
                    )}
                    {selectedRequest.itWork.assetSerialNumber && (
                      <p className="text-sm text-purple-700 mt-2">
                        <span className="font-medium">Asset Serial:</span> {selectedRequest.itWork.assetSerialNumber}
                      </p>
                    )}
                  </div>
                )}

                {/* Workflow Actions */}
                <div className="border-t border-secondary-200 pt-4">
                  <p className="text-sm font-medium text-secondary-900 mb-3">Actions</p>
                  
                  {selectedRequest.status === 'pending_gm' && canApproveGM() && (
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        onClick={() => handleStatusUpdate(selectedRequest.id, 'pending_ops')}
                        className="flex-1"
                      >
                        <Check className="w-4 h-4 mr-2" />
                        Approve
                      </Button>
                      <Button 
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          const comments = prompt('Enter rejection reason:');
                          if (comments) handleStatusUpdate(selectedRequest.id, 'rejected_gm', comments);
                        }}
                        className="flex-1"
                      >
                        <XCircle className="w-4 h-4 mr-2" />
                        Reject
                      </Button>
                    </div>
                  )}

                  {selectedRequest.status === 'pending_ops' && canAcknowledgeOps(selectedRequest) && (
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        onClick={() => handleStatusUpdate(selectedRequest.id, 'pending_it')}
                        className="flex-1"
                      >
                        <Check className="w-4 h-4 mr-2" />
                        Acknowledge
                      </Button>
                      <Button 
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const comments = prompt('Enter clarification request:');
                          if (comments) handleStatusUpdate(selectedRequest.id, 'returned_clarification', comments);
                        }}
                        className="flex-1"
                      >
                        <XCircle className="w-4 h-4 mr-2" />
                        Return
                      </Button>
                    </div>
                  )}

                  {selectedRequest.status === 'pending_it' && canExecuteIT(selectedRequest) && (
                    <Button 
                      size="sm" 
                      onClick={() => handleStatusUpdate(selectedRequest.id, 'in_progress')}
                      className="w-full"
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Start Work
                    </Button>
                  )}

                  {selectedRequest.status === 'in_progress' && canExecuteIT(selectedRequest) && (
                    <Button 
                      size="sm" 
                      onClick={() => {
                        const resolution = prompt('Enter resolution details:');
                        if (resolution) handleStatusUpdate(selectedRequest.id, 'completed', resolution);
                      }}
                      className="w-full"
                    >
                      <Check className="w-4 h-4 mr-2" />
                      Mark Complete
                    </Button>
                  )}

                  {selectedRequest.status === 'returned_clarification' && selectedRequest.requestedBy === user?.employeeId && (
                    <Button 
                      size="sm" 
                      onClick={() => handleStatusUpdate(selectedRequest.id, 'pending_ops')}
                      className="w-full"
                    >
                      Resubmit
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 rounded-lg text-blue-600">
                <Monitor className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold text-secondary-900">Asset Register</h3>
                <p className="text-sm text-secondary-600">Manage hardware inventory</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-100 rounded-lg text-green-600">
                <Folder className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold text-secondary-900">Access Register</h3>
                <p className="text-sm text-secondary-600">Folder & CCTV permissions</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-purple-100 rounded-lg text-purple-600">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold text-secondary-900">Audit Logs</h3>
                <p className="text-sm text-secondary-600">View activity history</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
