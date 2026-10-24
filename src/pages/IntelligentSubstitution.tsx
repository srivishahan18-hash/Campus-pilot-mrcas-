import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Calendar,
  Clock,
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ShieldCheck,
  ChevronRight,
  BookOpen,
  ArrowRight,
  Info,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SubstitutionAnalysis, CandidateEvaluation, TimetableIdentity } from '../types/index';

export const IntelligentSubstitution: React.FC = () => {
  const { user, sharedDate } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Pre-fill parameters if arriving from leave approval
  const [date, setDate] = useState<string>(searchParams.get('date') || sharedDate?.currentDate || '2026-10-22');
  const [programYearKey, setProgramYearKey] = useState<string>(searchParams.get('key') || 'dsa_3');
  const [dayOrder, setDayOrder] = useState<number>(Number(searchParams.get('do')) || 1);
  const [periodNum, setPeriodNum] = useState<number>(Number(searchParams.get('p')) || 1);
  const [subjectCode, setSubjectCode] = useState<string>(searchParams.get('sub') || 'DPV');
  const [originalFacultyId, setOriginalFacultyId] = useState<string>(searchParams.get('fac') || '5');
  const [leaveRequestId, setLeaveRequestId] = useState<string>(searchParams.get('leaveId') || '');

  const [identities, setIdentities] = useState<TimetableIdentity[]>([]);
  const [analysis, setAnalysis] = useState<SubstitutionAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Application / Preview state
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateEvaluation | null>(null);
  const [isFreeHour, setIsFreeHour] = useState(false);
  const [isLibraryHour, setIsLibraryHour] = useState(false);
  const [reason, setReason] = useState('Faculty absence substitution approved by administration.');
  const [notes, setNotes] = useState('');
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Load identities
  useEffect(() => {
    async function loadIdentities() {
      try {
        const res = await api.getTimetableIdentities();
        setIdentities(res.identities || []);
      } catch (e) {
        console.error(e);
      }
    }
    loadIdentities();
  }, []);

  const runAnalysis = async () => {
    try {
      setLoading(true);
      setAnalysisError(null);
      setSuccessMsg(null);
      setSelectedCandidate(null);
      setIsFreeHour(false);
      setIsLibraryHour(false);

      const res = await api.analyzeSubstitutionSlot({
        date,
        dayOrder,
        periodNum,
        subjectCode,
        programYearKey,
        originalFacultyId: originalFacultyId ? Number(originalFacultyId) : null,
      });

      setAnalysis(res.analysis);
      if (res.analysis.suggestedAction.recommendedCandidate) {
        setSelectedCandidate(res.analysis.suggestedAction.recommendedCandidate);
      } else if (res.analysis.suggestedAction.actionType === 'Propose_Free_Hour') {
        setIsFreeHour(true);
      }
    } catch (err: any) {
      setAnalysisError(err.message || 'Failed to analyze substitution slot.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAnalysis();
  }, [date, dayOrder, periodNum, subjectCode, programYearKey]);

  const handleApply = async () => {
    if (!analysis) return;
    try {
      setSubmitting(true);
      await api.applySubstitution({
        date,
        programYearKey,
        dayOrder,
        periodNum,
        subjectCode,
        originalFacultyId: analysis.originalFaculty?.id || null,
        substituteFacultyId: isFreeHour || isLibraryHour ? null : selectedCandidate?.facultyId,
        isFreeHour,
        isLibraryHour,
        roomNo: analysis.roomNo,
        reason,
        leaveRequestId: leaveRequestId ? Number(leaveRequestId) : null,
        notes,
      });

      setShowPreviewModal(false);
      setSuccessMsg('Operational substitution applied and published successfully! Original master timetable remains 100% protected.');
    } catch (err: any) {
      alert(err.message || 'Failed to apply substitution');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Deterministic AI Substitution Engine</span>
              </span>
              <span className="text-xs font-semibold text-slate-500">Odd Semester 2026</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Intelligent Faculty Substitution Engine
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-2xl">
              Evaluates candidates deterministically by subject qualification, real schedule availability, workload limits, and explainable rejection criteria.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Zero Overwrite Guarantee</span>
            </span>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            onClick={() => navigate('/operational-timetable')}
            className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 cursor-pointer"
          >
            View in Daily Timetable
          </button>
        </div>
      )}

      {/* Slot Configuration Form */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <h2 className="font-extrabold text-slate-900 text-base mb-4 flex items-center gap-2">
          <Clock className="w-4 h-4 text-indigo-600" />
          <span>Absence Parameters & Slot Identification</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-600 uppercase mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium bg-white"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-600 uppercase mb-1">Class / Program</label>
            <select
              value={programYearKey}
              onChange={(e) => setProgramYearKey(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium bg-white"
            >
              {identities.map((id) => (
                <option key={id.key} value={id.key}>
                  {id.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-600 uppercase mb-1">Day Order</label>
            <select
              value={dayOrder}
              onChange={(e) => setDayOrder(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium bg-white"
            >
              {[1, 2, 3, 4, 5, 6].map((doNum) => (
                <option key={doNum} value={doNum}>
                  Day Order {doNum}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-600 uppercase mb-1">Period (P1 - P6)</label>
            <select
              value={periodNum}
              onChange={(e) => setPeriodNum(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium bg-white"
            >
              {[1, 2, 3, 4, 5, 6].map((pNum) => (
                <option key={pNum} value={pNum}>
                  Period {pNum}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-600 uppercase mb-1">Subject Code</label>
            <input
              type="text"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              placeholder="e.g. DPV, Python"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium bg-white"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={runAnalysis}
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? 'Evaluating Candidates...' : 'Re-run Evaluation'}</span>
          </button>
        </div>
      </div>

      {/* Analysis Results Display */}
      {analysis && (
        <div className="space-y-6">
          {/* Recommendation Banner */}
          <div className="bg-indigo-50 border border-indigo-200 rounded-3xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-700 uppercase tracking-wider">
                  <Sparkles className="w-4 h-4" />
                  <span>Engine Recommendation</span>
                </div>
                <div className="text-xl font-extrabold text-slate-900 mt-1">
                  {analysis.suggestedAction.actionType === 'Assign_Faculty'
                    ? `Assign ${analysis.suggestedAction.recommendedCandidate?.facultyName} (${analysis.suggestedAction.recommendedCandidate?.matchType})`
                    : 'Propose Free Hour / Library Hour'}
                </div>
                <p className="text-xs text-slate-600 mt-1 max-w-2xl">
                  {analysis.suggestedAction.reasoning}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowPreviewModal(true)}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-200 flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <span>Preview & Apply Substitution</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Candidate Evaluation Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Eligible Ranked Candidates */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-extrabold text-slate-900 text-base">
                    Eligible Candidates ({analysis.eligibleCandidates.length})
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400 font-medium">Ranked by Priority & Impact Score</span>
              </div>

              {analysis.eligibleCandidates.length === 0 ? (
                <div className="py-8 text-center">
                  <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-700">No eligible faculty members free without conflicts.</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Please select Free Hour or Library Hour below.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {analysis.eligibleCandidates.map((cand, idx) => {
                    const isSelected = selectedCandidate?.facultyId === cand.facultyId && !isFreeHour && !isLibraryHour;
                    return (
                      <div
                        key={cand.facultyId}
                        onClick={() => {
                          setSelectedCandidate(cand);
                          setIsFreeHour(false);
                          setIsLibraryHour(false);
                        }}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                            : 'border-slate-200 bg-slate-50/40 hover:bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              cand.priority === 1
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : 'bg-blue-100 text-blue-800 border border-blue-200'
                            }`}>
                              Priority {cand.priority}: {cand.matchType}
                            </span>
                            {idx === 0 && (
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-indigo-600 text-white">
                                Top Pick
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-xs font-bold text-slate-700">
                            Impact: {cand.impactScore}
                          </div>
                        </div>

                        <div className="font-bold text-sm text-slate-900 mt-1">
                          {cand.facultyName} <span className="text-slate-400 font-normal">({cand.facultyCode})</span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {cand.department} &bull; Workload: {cand.currentWeeklyPeriods}/{cand.maxWeeklyPeriods} hrs
                        </div>
                        <p className="text-xs text-emerald-700 font-medium mt-1">
                          &bull; {cand.evaluationNotes}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Free Hour / Library Hour Selector */}
              <div className="mt-5 pt-4 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-700 uppercase mb-2">Alternative Proposals</div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setIsFreeHour(true);
                      setIsLibraryHour(false);
                      setSelectedCandidate(null);
                    }}
                    className={`p-3 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                      isFreeHour
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div>Free Hour</div>
                    <div className="text-[10px] text-slate-500 font-normal">Students self-study</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsLibraryHour(true);
                      setIsFreeHour(false);
                      setSelectedCandidate(null);
                    }}
                    className={`p-3 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                      isLibraryHour
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div>Library Hour</div>
                    <div className="text-[10px] text-slate-500 font-normal">Supervised library period</div>
                  </button>
                </div>
              </div>
            </div>

            {/* Why was this faculty rejected? */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div className="flex items-center gap-2">
                  <XCircle className="w-5 h-5 text-rose-500" />
                  <h3 className="font-extrabold text-slate-900 text-base">
                    Rejected Candidates ({analysis.rejectedCandidates.length})
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400 font-medium">Explainable Rejection Radar</span>
              </div>

              {analysis.rejectedCandidates.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No candidates rejected.</p>
              ) : (
                <div className="space-y-3">
                  {analysis.rejectedCandidates.map((cand) => (
                    <div key={cand.facultyId} className="p-3.5 rounded-2xl border border-rose-100 bg-rose-50/30 text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-900">
                          {cand.facultyName} <span className="text-slate-400 font-normal">({cand.facultyCode})</span>
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                          Ineligible
                        </span>
                      </div>
                      <div className="text-rose-700 font-medium mt-1 flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-500 mt-0.5" />
                        <span>Why rejected: {cand.rejectionReason}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal Before Applying */}
      {showPreviewModal && analysis && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
              <ShieldCheck className="w-5 h-5 text-indigo-600" />
              <span>Substitution Preview & Confirmation</span>
            </h3>

            <div className="mt-4 space-y-3 text-xs">
              <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Target Date:</span>
                  <strong className="text-slate-900">{analysis.date} (D.O. {analysis.dayOrder})</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Period:</span>
                  <strong className="text-slate-900">Period {analysis.periodNum}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Class & Room:</span>
                  <strong className="text-slate-900">{analysis.className} (Room {analysis.roomNo})</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Master Subject:</span>
                  <strong className="text-slate-900">{analysis.subjectCode} ({analysis.subjectName})</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Original Scheduled Faculty:</span>
                  <strong className="text-slate-900">{analysis.originalFaculty?.name || 'Assigned Instructor'}</strong>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                <span className="block text-[10px] uppercase font-bold text-emerald-700 tracking-wider mb-1">
                  Proposed Operational Change:
                </span>
                <div className="text-base font-extrabold text-emerald-950">
                  {isFreeHour
                    ? 'Free Hour (Student Self-Study)'
                    : isLibraryHour
                    ? 'Library Hour'
                    : selectedCandidate?.facultyName}
                </div>
                {!isFreeHour && !isLibraryHour && selectedCandidate && (
                  <p className="text-xs text-emerald-800 mt-1">
                    {selectedCandidate.matchType} &bull; 0 Schedule Conflicts &bull; Impact Score: {selectedCandidate.impactScore}
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Approval Reason</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Additional Operational Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Optional remarks for notification..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApply}
                disabled={submitting}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-sm cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Applying Change...' : 'Approve & Apply Substitution'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
