import { useState } from 'react';
import { CheckCircle, Edit3, XCircle, AlertTriangle, Send } from 'lucide-react';
import { submitReview } from '../services/api';

export default function HumanReviewPanel({ diagnosisId, caseId, aiDiagnosis, onReviewSubmitted }) {
  const [decision, setDecision] = useState(null);
  const [correctedRootCause, setCorrectedRootCause] = useState('');
  const [correctedExplanation, setCorrectedExplanation] = useState('');
  const [correctedFix, setCorrectedFix] = useState('');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setError('');
    if (!decision) { setError('Please select a review decision.'); return; }
    if (decision === 'Edited' && !correctedRootCause.trim()) {
      setError('Please provide a corrected root cause when editing.'); return;
    }
    if (decision === 'Rejected' && !rejectionReason.trim()) {
      setError('Please provide a rejection reason.'); return;
    }

    setSubmitting(true);
    try {
      await submitReview({
        diagnosis_id: diagnosisId,
        case_id: caseId,
        ai_root_cause: aiDiagnosis?.root_cause || '',
        ai_confidence: aiDiagnosis?.confidence || 'unknown',
        decision,
        corrected_root_cause: correctedRootCause || null,
        corrected_explanation: correctedExplanation || null,
        corrected_fix: correctedFix || null,
        reviewer_notes: reviewerNotes || null,
        rejection_reason: rejectionReason || null,
      });
      setSubmitted(true);
      if (onReviewSubmitted) onReviewSubmitted(decision);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit review. Check backend connection.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    const colors = { Accepted: 'var(--accent-green)', Edited: 'var(--accent-yellow)', Rejected: 'var(--accent-red)' };
    const icons = { Accepted: '✅', Edited: '✏️', Rejected: '❌' };
    return (
      <div className="review-panel" style={{ borderColor: colors[decision], background: `${colors[decision]}10` }}>
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          <div style={{ fontSize: '40px', marginBottom: '12px' }}>{icons[decision]}</div>
          <h3 style={{ color: colors[decision], marginBottom: '8px' }}>Review Submitted – {decision}</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
            The human review decision has been saved. This fulfills the responsible AI oversight requirement.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="review-panel">
      <div className="review-panel-title">
        <AlertTriangle size={18} />
        HUMAN REVIEW REQUIRED
      </div>
      <p className="review-panel-subtitle">
        All AI diagnoses must be reviewed by a qualified network engineer before any remediation is performed.
        Select your decision below.
      </p>

      <div className="review-buttons">
        <button
          className={`btn btn-lg ${decision === 'Accepted' ? 'btn-success' : 'btn-outline'}`}
          onClick={() => setDecision('Accepted')}
        >
          <CheckCircle size={18} />
          Accept AI Diagnosis
        </button>
        <button
          className={`btn btn-lg ${decision === 'Edited' ? 'btn-warning' : 'btn-outline'}`}
          onClick={() => setDecision('Edited')}
        >
          <Edit3 size={18} />
          Edit & Correct
        </button>
        <button
          className={`btn btn-lg ${decision === 'Rejected' ? 'btn-danger' : 'btn-outline'}`}
          onClick={() => setDecision('Rejected')}
        >
          <XCircle size={18} />
          Reject Diagnosis
        </button>
      </div>

      {/* Edit Form */}
      {decision === 'Edited' && (
        <div className="review-edit-form fade-in">
          <h4 style={{ marginBottom: '14px', color: 'var(--accent-yellow)', fontSize: '13px' }}>
            ✏️ Corrected Diagnosis
          </h4>
          <div className="form-group">
            <label className="form-label">Corrected Root Cause *</label>
            <textarea
              className="form-control"
              rows={3}
              placeholder="Describe the actual root cause..."
              value={correctedRootCause}
              onChange={e => setCorrectedRootCause(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Corrected Explanation</label>
            <textarea
              className="form-control"
              rows={2}
              placeholder="Provide additional explanation..."
              value={correctedExplanation}
              onChange={e => setCorrectedExplanation(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Corrected Fix Steps</label>
            <textarea
              className="form-control"
              rows={3}
              placeholder="Corrected CLI commands or fix steps..."
              value={correctedFix}
              onChange={e => setCorrectedFix(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Rejection Form */}
      {decision === 'Rejected' && (
        <div className="review-edit-form fade-in" style={{ borderColor: 'rgba(239,68,68,0.3)' }}>
          <h4 style={{ marginBottom: '14px', color: 'var(--accent-red)', fontSize: '13px' }}>
            ❌ Rejection Reason
          </h4>
          <div className="form-group">
            <label className="form-label">Reason for Rejection *</label>
            <textarea
              className="form-control"
              rows={3}
              placeholder="Explain why this diagnosis is incorrect or insufficient..."
              value={rejectionReason}
              onChange={e => setRejectionReason(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Notes (always available) */}
      {decision && (
        <div className="form-group" style={{ marginTop: '12px' }}>
          <label className="form-label">Reviewer Notes (Optional)</label>
          <textarea
            className="form-control"
            rows={2}
            placeholder="Any additional comments for the log..."
            value={reviewerNotes}
            onChange={e => setReviewerNotes(e.target.value)}
          />
        </div>
      )}

      {error && (
        <div className="alert alert-danger" style={{ marginTop: '12px' }}>
          <AlertTriangle size={14} /> {error}
        </div>
      )}

      {decision && (
        <button
          className="btn btn-primary btn-lg"
          style={{ marginTop: '16px', width: '100%' }}
          onClick={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <><span className="loading-spinner" style={{ width: '16px', height: '16px' }} /> Submitting...</>
          ) : (
            <><Send size={16} /> Submit Review Decision</>
          )}
        </button>
      )}
    </div>
  );
}
