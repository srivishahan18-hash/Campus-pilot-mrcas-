import test from 'node:test';
import assert from 'node:assert/strict';
import { getDb } from './db.js';
import { evaluateCandidatesForSlot } from './substitutionEngine.js';

test('Intelligent Substitution Engine Test Suite', async (t) => {
  // Ensure DB is initialized
  await getDb();

  await t.test('evaluates candidates for DSA Third Year D.O. 1 Period 1 (DPV)', () => {
    // Original faculty for DPV is Dr. KVR (id: 5)
    const analysis = evaluateCandidatesForSlot({
      date: '2026-10-22',
      dayOrder: 1,
      periodNum: 1,
      subjectCode: 'DPV',
      programYearKey: 'dsa_3',
      originalFacultyId: 5,
    });

    assert.equal(analysis.programYearKey, 'dsa_3');
    assert.equal(analysis.subjectCode, 'DPV');
    assert.ok(analysis.eligibleCandidates.length > 0, 'Should find eligible faculty');

    // Dr. KVR should be in rejectedCandidates because he is the original faculty
    const originalInRejected = analysis.rejectedCandidates.find((c) => c.facultyId === 5);
    assert.ok(originalInRejected, 'Original faculty must be rejected from substituting themselves');
    assert.match(originalInRejected!.rejectionReason!, /Original absent faculty/);
  });

  await t.test('detects timetable conflict when faculty is teaching another class', () => {
    // On Day Order 1, Period 1:
    // In DSA 2nd Year, Dr. GP (id: 1) is scheduled to teach 'Python'.
    // Therefore, if we evaluate a substitution in DSA 1st Year Period 1, Dr. GP MUST have a timetable conflict!
    const analysis = evaluateCandidatesForSlot({
      date: '2026-10-22',
      dayOrder: 1,
      periodNum: 1,
      subjectCode: 'C LAB',
      programYearKey: 'dsa_1',
      originalFacultyId: 4, // Ms. MK
    });

    const gpCandidate = analysis.rejectedCandidates.find((c) => c.facultyId === 1);
    assert.ok(gpCandidate, 'Dr. GP must be detected as conflicted');
    assert.equal(gpCandidate!.isEligible, false);
    assert.match(gpCandidate!.rejectionReason!, /Scheduled to teach/);
  });

  await t.test('ranks Priority 1 (direct/related subject) above Priority 2 (general)', () => {
    // In DSA 1st Year D.O. 4 Period 3: subject is ENG
    const analysis = evaluateCandidatesForSlot({
      date: '2026-10-22',
      dayOrder: 4,
      periodNum: 3,
      subjectCode: 'ENG',
      programYearKey: 'dsa_1',
      originalFacultyId: 8, // Prof. TA
    });

    // Check eligible candidates
    if (analysis.eligibleCandidates.length > 1) {
      const first = analysis.eligibleCandidates[0];
      const second = analysis.eligibleCandidates[1];
      assert.ok(first.priority <= second.priority, 'Priority 1 candidates must rank before Priority 2');
    }
  });

  await t.test('impact score is a valid positive number for all eligible candidates', () => {
    const analysis = evaluateCandidatesForSlot({
      date: '2026-10-22',
      dayOrder: 2,
      periodNum: 4,
      subjectCode: 'SE',
      programYearKey: 'dsa_3',
      originalFacultyId: 3,
    });

    for (const c of analysis.eligibleCandidates) {
      assert.ok(typeof c.impactScore === 'number' && c.impactScore >= 0, 'Impact score must be non-negative');
      assert.ok(c.isEligible === true);
      assert.equal(c.rejectionReason, null);
    }
  });
});
