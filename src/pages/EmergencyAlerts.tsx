import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  PlusCircle,
  MessageSquare,
  Send,
  CheckCircle2,
  Clock,
  ShieldCheck,
  X,
  UserCheck,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EmergencyAlert, AlertReply, TimetableIdentity } from '../types/index';

export const EmergencyAlerts: React.FC = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const autoSelectId = searchParams.get('id');

  const [alerts, setAlerts] = useState<EmergencyAlert[]>([]);
  const [identities, setIdentities] = useState<TimetableIdentity[]>([]);
  const [selectedAlert, setSelectedAlert] = useState<EmergencyAlert | null>(null);
  const [replies, setReplies] = useState<AlertReply[]>([]);
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(true);

  // Create Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [programKey, setProgramKey] = useState('dsa_3');
  const [roomNo, setRoomNo] = useState('NLH09A');
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Medium');
  const [modalError, setModalError] = useState<string | null>(null);
  const [replyLoading, setReplyLoading] = useState(false);

  const loadAlerts = async () => {
    try {
      setLoading(true);
      const [alRes, idRes] = await Promise.all([
        api.getAlerts(),
        api.getTimetableIdentities(),
      ]);
      setAlerts(alRes.alerts || []);
      setIdentities(idRes.identities || []);

      if (autoSelectId) {
        const found = alRes.alerts.find((a: EmergencyAlert) => a.id === Number(autoSelectId));
        if (found) {
          openThread(found);
        }
      } else if (alRes.alerts.length > 0 && !selectedAlert) {
        openThread(alRes.alerts[0]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const openThread = async (alert: EmergencyAlert) => {
    setSelectedAlert(alert);
    setReplyText('');
    try {
      const res = await api.getAlertDetail(alert.id);
      setReplies(res.replies || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlert || !replyText.trim()) return;

    try {
      setReplyLoading(true);
      await api.replyAlert(selectedAlert.id, replyText);
      setReplyText('');
      const res = await api.getAlertDetail(selectedAlert.id);
      setReplies(res.replies || []);
    } catch (err: any) {
      alert(err.message || 'Failed to send reply');
    } finally {
      setReplyLoading(false);
    }
  };

  const handleUpdateStatus = async (status: string) => {
    if (!selectedAlert) return;
    try {
      await api.updateAlertStatus(selectedAlert.id, status);
      setSelectedAlert({ ...selectedAlert, status: status as any });
      await loadAlerts();
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    try {
      await api.createAlert({
        title,
        message,
        program_year_key: programKey,
        room_no: roomNo,
        priority,
      });

      setShowCreateModal(false);
      await loadAlerts();
    } catch (err: any) {
      setModalError(err.message || 'Failed to raise alert');
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
              Classroom Incidents & Maintenance
            </span>
            <span className="text-xs font-semibold text-slate-500">Live Communication Thread</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Emergency Classroom Alerts
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Class Representatives (CR) report projector, electrical, or teaching equipment issues. Admin and authorized Faculty respond in real time.
          </p>
        </div>

        {(user?.role === 'CR' || user?.role === 'Admin') && (
          <button
            type="button"
            onClick={() => {
              setTitle('');
              setMessage('');
              setPriority('Medium');
              setModalError(null);
              setShowCreateModal(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer self-start md:self-auto"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Raise Emergency Alert</span>
          </button>
        )}
      </div>

      {/* Main Grid: Left List, Right Conversation Thread */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Alerts List */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="font-extrabold text-slate-900 text-base">Alerts ({alerts.length})</h2>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading alerts...</div>
          ) : alerts.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">No emergency alerts reported.</div>
          ) : (
            <div className="space-y-2.5">
              {alerts.map((al) => {
                const isSelected = selectedAlert?.id === al.id;
                return (
                  <div
                    key={al.id}
                    onClick={() => openThread(al)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 bg-slate-50/40 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        al.priority === 'Critical' ? 'bg-rose-100 text-rose-800 border border-rose-300' :
                        al.priority === 'High' ? 'bg-orange-100 text-orange-800' :
                        'bg-amber-100 text-amber-800'
                      }`}>
                        {al.priority}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        al.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' :
                        al.status === 'In Progress' ? 'bg-blue-100 text-blue-800' :
                        'bg-rose-100 text-rose-800'
                      }`}>
                        {al.status}
                      </span>
                    </div>

                    <div className="font-extrabold text-slate-900 text-xs line-clamp-1 mt-1">
                      {al.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Room {al.room_no} &bull; {al.class_name}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
                      <span>By {al.creator_name}</span>
                      <span>{al.created_at?.substring(0, 16)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Conversation Thread */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between min-h-[500px]">
          {selectedAlert ? (
            <div className="flex flex-col h-full justify-between">
              {/* Thread Header */}
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        selectedAlert.priority === 'Critical' ? 'bg-rose-100 text-rose-800' :
                        selectedAlert.priority === 'High' ? 'bg-orange-100 text-orange-800' :
                        'bg-amber-100 text-amber-800'
                      }`}>
                        {selectedAlert.priority} Priority
                      </span>
                      <h3 className="font-extrabold text-slate-900 text-base">
                        {selectedAlert.title}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Room: <strong className="text-slate-800">{selectedAlert.room_no}</strong> &bull; Cohort: {selectedAlert.class_name} &bull; Reported by {selectedAlert.creator_name} ({selectedAlert.creator_role})
                    </p>
                  </div>

                  {/* Status Toggle (Admin/Faculty) */}
                  {(user?.role === 'Admin' || user?.role === 'Faculty') && (
                    <div className="flex items-center gap-1.5 self-start sm:self-auto">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Status:</span>
                      <select
                        value={selectedAlert.status}
                        onChange={(e) => handleUpdateStatus(e.target.value)}
                        className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs font-bold bg-white"
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Initial Alert Description */}
                <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                    Initial Incident Report:
                  </div>
                  <p className="text-slate-900 leading-relaxed font-medium">
                    {selectedAlert.message}
                  </p>
                  <div className="text-[10px] text-slate-400 font-mono mt-2">
                    Reported at {selectedAlert.created_at}
                  </div>
                </div>

                {/* Conversation Replies Feed */}
                <div className="mt-5 space-y-3 max-h-80 overflow-y-auto pr-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Official Responses & Action Logs ({replies.length})
                  </div>

                  {replies.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400 italic">
                      No replies posted yet. Faculty or Admin can provide status updates below.
                    </div>
                  ) : (
                    replies.map((rep) => (
                      <div
                        key={rep.id}
                        className={`p-3.5 rounded-2xl text-xs space-y-1 ${
                          rep.user_role === 'Admin'
                            ? 'bg-purple-50/70 border border-purple-200'
                            : rep.user_role === 'Faculty'
                            ? 'bg-blue-50/70 border border-blue-200'
                            : 'bg-slate-50 border border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">
                            {rep.user_name}{' '}
                            <span className="text-[10px] font-semibold text-slate-500 font-mono">
                              ({rep.user_role})
                            </span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {rep.created_at}
                          </span>
                        </div>
                        <p className="text-slate-800 leading-relaxed font-medium">
                          {rep.message}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Reply Form */}
              <form onSubmit={handleSendReply} className="mt-4 pt-3 border-t border-slate-100 flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Type an official reply or resolution update..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="flex-1 px-4 py-2.5 border border-slate-300 rounded-2xl text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
                <button
                  type="submit"
                  disabled={replyLoading}
                  className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Reply</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="py-24 text-center text-xs text-slate-400">
              <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p>Select any classroom alert from the left to view thread discussion.</p>
            </div>
          )}
        </div>
      </div>

      {/* Raise Alert Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <span>Raise Emergency Classroom Alert</span>
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="my-3 p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateAlert} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Issue Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Projector HDMI port broken in NLH09A"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Class / Cohort</label>
                  <select
                    value={programKey}
                    onChange={(e) => {
                      setProgramKey(e.target.value);
                      const idObj = identities.find((i) => i.key === e.target.value);
                      if (idObj) setRoomNo(idObj.room_no);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {identities.map((id) => (
                      <option key={id.key} value={id.key}>
                        {id.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Room / Lab</label>
                  <input
                    type="text"
                    required
                    value={roomNo}
                    onChange={(e) => setRoomNo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Priority Level</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="Low">Low - Minor inconvenience</option>
                  <option value="Medium">Medium - Affects presentation/materials</option>
                  <option value="High">High - Class cannot proceed as planned</option>
                  <option value="Critical">Critical - Safety or severe equipment failure</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Detailed Description</label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe the exact fault or emergency..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 text-white font-bold rounded-xl hover:bg-rose-700 cursor-pointer"
                >
                  Publish Alert
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
