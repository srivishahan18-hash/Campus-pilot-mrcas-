import React, { useEffect, useState } from 'react';
import {
  HelpCircle,
  Calendar,
  Clock,
  Sparkles,
  AlertTriangle,
  UserCheck,
  CheckCircle,
  ArrowRight,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Faculty, SubstitutionAnalysis } from '../types/index';

export const WhatIfSimulator: React.FC = () => {
  const { sharedDate } = useAuth();
  const [facultyList, setFacultyList] = useState<Faculty[]>([]);
  const [selectedFacultyId, setSelectedFacultyId] = useState<number>(1);
  const [simDate, setSimDate] = useState<string>(sharedDate?.currentDate || '2026-10-22');
  const [dayOrder, setDayOrder] = useState<number>(sharedDate?.dayOrder || 6);

  const [loading, setLoading] = useState(false);
  const [simulationResults, setSimulationResults] = useState<{
    simulationDate: string;
    dayOrder: number;
    totalAffectedSlots: number;
    simulations: SubstitutionAnalysis[];
  } | null>(null);

  useEffect(() => {
    async function loadFaculty() {
      try {
        const res = await api.getFacultyList();
        setFacultyList(res.faculty || []);
        if (res.faculty.length > 0) {
          setSelectedFacultyId(res.faculty[0].id);
        }
      } catch (e) {
        console.error(e);
      }
    }
    loadFaculty();
  }, []);

  const runSimulation = async () => {
    try {
      setLoading(true);
      const res = await api.simulateAbsence(selectedFacultyId, simDate, dayOrder);
      setSimulationResults(res);
    } catch (err: any) {
      alert(err.message || 'Simulation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200">
                What-If Analysis & Planning
              </span>
              <span className="text-xs font-semibold text-slate-500">Non-Destructive Simulation</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Simulate Faculty Absence
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-2xl">
              Model hypothetical faculty leaves in advance. See exactly how periods would be impacted and check substitute availability without saving changes.
            </p>
          </div>
        </div>
      </div>

      {/* Simulation Controls */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 uppercase mb-1.5">
              Select Faculty Member to Simulate
            </label>
            <select
              value={selectedFacultyId}
              onChange={(e) => setSelectedFacultyId(Number(e.target.value))}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-medium bg-white"
            >
              {facultyList.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.code}) &bull; {f.department}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 uppercase mb-1.5">
              Simulation Date
            </label>
            <input
              type="date"
              value={simDate}
              onChange={(e) => setSimDate(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-medium bg-white"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 uppercase mb-1.5">
              Day Order (1 to 6)
            </label>
            <select
              value={dayOrder}
              onChange={(e) => setDayOrder(Number(e.target.value))}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-medium bg-white"
            >
              {[1, 2, 3, 4, 5, 6].map((doNum) => (
                <option key={doNum} value={doNum}>
                  Day Order {doNum}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={runSimulation}
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? 'Simulating Impact...' : 'Run What-If Simulation'}</span>
          </button>
        </div>
      </div>

      {/* Simulation Results */}
      {simulationResults && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="font-extrabold text-slate-900 text-lg">
                Simulation Impact Report
              </h2>
              <p className="text-xs text-slate-500">
                Date: {simulationResults.simulationDate} (D.O. {simulationResults.dayOrder}) &bull;{' '}
                <span className="font-bold text-purple-700">
                  {simulationResults.totalAffectedSlots} teaching periods affected
                </span>
              </p>
            </div>
          </div>

          {simulationResults.totalAffectedSlots === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              This faculty member has no teaching sessions scheduled on Day Order {simulationResults.dayOrder}.
            </div>
          ) : (
            <div className="space-y-4">
              {simulationResults.simulations.map((sim, idx) => (
                <div key={idx} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold text-xs">
                        Period {sim.periodNum}
                      </span>
                      <span className="font-extrabold text-slate-900 text-sm">
                        {sim.subjectCode} ({sim.subjectName})
                      </span>
                      <span className="text-xs text-slate-500">
                        in {sim.className} (Room {sim.roomNo})
                      </span>
                    </div>

                    <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100">
                      {sim.suggestedAction.actionType === 'Assign_Faculty'
                        ? `Top Candidate: ${sim.suggestedAction.recommendedCandidate?.facultyName}`
                        : 'Propose Free / Library Hour'}
                    </span>
                  </div>

                  {/* Recommendation snippet */}
                  <div className="text-xs text-slate-600 bg-white p-3 rounded-xl border border-slate-200">
                    <strong className="text-slate-800">Engine Analysis:</strong> {sim.suggestedAction.reasoning}
                  </div>

                  {/* Eligible vs Rejected counts */}
                  <div className="text-[11px] text-slate-500 flex items-center gap-4">
                    <span className="text-emerald-700 font-semibold">
                      {sim.eligibleCandidates.length} Available Substitutes
                    </span>
                    <span className="text-rose-600 font-semibold">
                      {sim.rejectedCandidates.length} Conflicted / Ineligible
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
