import { useEffect, useState } from 'react';
import { getResponsibleAILog, getReviews, getDashboardStats } from '../services/api';
import { ShieldCheck, AlertTriangle, TrendingUp, Edit3, XCircle } from 'lucide-react';

export default function ResponsibleAI() {
  const [log, setLog] = useState([]);
  const [stats, setStats] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getResponsibleAILog(), getDashboardStats(), getReviews()])
      .then(([logRes, statsRes, reviewsRes]) => {
        setLog(logRes.data.log || []);
        setStats(statsRes.data);
        setReviews(reviewsRes.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="loading-overlay"><div className="loading-spinner" /><span>Loading...</span></div>;
  }

  const totalReviews = stats?.total_reviews || 0;
  const accepted = stats?.accepted_count || 0;
  const edited = stats?.edited_count || 0;
  const rejected = stats?.rejected_count || 0;
  const agreement = stats?.agreement_rate || 0;

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1>Responsible AI</h1>
        <p>Human oversight, AI correction log, and AI-human agreement analysis</p>
      </div>

      {/* Key Banner */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(139,92,246,0.1), rgba(59,130,246,0.1))',
        border: '1px solid rgba(139,92,246,0.3)',
        borderRadius: 'var(--radius)',
        padding: '20px',
        marginBottom: '24px',
        display: 'flex',
        gap: '16px',
        alignItems: 'flex-start'
      }}>
        <ShieldCheck size={32} color="var(--accent-purple)" style={{ flexShrink: 0 }} />
        <div>
          <h2 style={{ fontSize: '18px', marginBottom: '8px', color: 'var(--accent-purple)' }}>
            Human Oversight is Non-Negotiable
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px', lineHeight: 1.7 }}>
            NetSage AI is designed as a <strong>decision support tool</strong>, not an autonomous actor. 
            Every AI diagnosis carries a <code>human_review_required: true</code> flag that cannot be overridden. 
            This page documents cases where human reviewers identified and corrected AI errors, demonstrating 
            that AI assistance with human oversight produces better outcomes than either alone.
          </p>
        </div>
      </div>

      {/* Live Review Stats */}
      <div className="stat-grid" style={{ marginBottom: '24px' }}>
        {[
          { v: totalReviews, l: 'Total Reviews', c: 'var(--accent-blue)', icon: TrendingUp },
          { v: accepted, l: 'AI Accepted', c: 'var(--accent-green)', icon: ShieldCheck },
          { v: edited, l: 'AI Edited', c: 'var(--accent-yellow)', icon: Edit3 },
          { v: rejected, l: 'AI Rejected', c: 'var(--accent-red)', icon: XCircle },
          { v: `${agreement}%`, l: 'Agreement Rate', c: 'var(--accent-cyan)', icon: TrendingUp },
        ].map((s, i) => (
          <div key={i} className="stat-card">
            <div style={{ color: s.c, position: 'absolute', top: 16, right: 16, opacity: 0.3 }}><s.icon size={28} /></div>
            <div className="stat-value" style={{ color: s.c }}>{s.v}</div>
            <div className="stat-label">{s.l}</div>
          </div>
        ))}
      </div>

      {/* AI Error Documentation */}
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>📋 Documented AI Errors & Human Corrections</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '16px' }}>
          The following cases show where the AI diagnosis was incomplete, incorrect, or misleading, 
          and how human review corrected it. These are pre-seeded examples from the responsible_ai/review_log.csv file.
        </p>

        {log.map((entry, i) => (
          <div key={i} className="correction-card fade-in" style={{ animationDelay: `${i * 0.05}s` }}>
            <div className="correction-card-header">
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span className="badge badge-blue">{entry.case_id}</span>
                <span className={`badge ${
                  entry.human_decision === 'Edited' ? 'badge-yellow' :
                  entry.human_decision === 'Rejected' ? 'badge-red' : 'badge-green'
                }`}>{entry.human_decision}</span>
                <span className={`badge confidence-${entry.ai_confidence}`}>AI: {entry.ai_confidence}</span>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {new Date(entry.timestamp).toLocaleDateString()}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <div className="form-label" style={{ marginBottom: '6px', color: 'var(--accent-red)' }}>AI Diagnosis (INCORRECT)</div>
                <div style={{ background: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: '8px', padding: '10px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {entry.ai_diagnosis}
                </div>
              </div>
              <div>
                <div className="form-label" style={{ marginBottom: '6px', color: 'var(--accent-green)' }}>Human Correction</div>
                <div style={{ background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: '8px', padding: '10px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {entry.human_correction}
                </div>
              </div>
            </div>

            <div style={{ marginTop: '12px' }}>
              <div className="form-label" style={{ marginBottom: '4px', color: 'var(--accent-yellow)' }}>Why Was the AI Wrong?</div>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                <AlertTriangle size={12} style={{ display: 'inline', marginRight: '4px', color: 'var(--accent-yellow)' }} />
                {entry.why_ai_was_wrong}
              </p>
            </div>
          </div>
        ))}

        {log.length === 0 && (
          <div className="empty-state"><h3>No pre-seeded corrections found</h3><p>Check responsible_ai/review_log.csv</p></div>
        )}
      </div>

      {/* Live Review Log */}
      {reviews.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Live Review Log (from this session)</h3>
            <span className="badge badge-gray">{reviews.length} records</span>
          </div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Case ID</th>
                  <th>AI Root Cause (truncated)</th>
                  <th>AI Conf.</th>
                  <th>Decision</th>
                  <th>Correction</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((r, i) => (
                  <tr key={i}>
                    <td><span className="badge badge-blue">{r.case_id || '—'}</span></td>
                    <td style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '220px' }}>
                      {r.ai_root_cause?.slice(0, 80)}...
                    </td>
                    <td><span className={`badge confidence-${r.ai_confidence}`}>{r.ai_confidence}</span></td>
                    <td>
                      <span className={`badge ${r.decision === 'Accepted' ? 'badge-green' : r.decision === 'Edited' ? 'badge-yellow' : 'badge-red'}`}>
                        {r.decision}
                      </span>
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--accent-cyan)', maxWidth: '200px' }}>
                      {r.corrected_root_cause || r.rejection_reason || '—'}
                    </td>
                    <td style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {new Date(r.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Principles Section */}
      <div className="card" style={{ marginTop: '20px' }}>
        <div className="card-header"><h3 className="card-title">AI Ethics & Design Principles</h3></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
          {[
            { icon: '🔒', title: 'Mandatory Human Review', desc: 'human_review_required is always true and cannot be overridden by any API call.' },
            { icon: '⚠️', title: 'Demo Mode Transparency', desc: 'When no API key is configured, UI prominently displays DEMO MODE warning.' },
            { icon: '📊', title: 'Evidence-Based Only', desc: 'AI is instructed never to guess. All claims must be backed by show-command evidence.' },
            { icon: '📋', title: 'Audit Trail', desc: 'Every review decision (Accept/Edit/Reject) is stored in SQLite with timestamp and reviewer.' },
            { icon: '🤝', title: 'Human-AI Collaboration', desc: 'The system presents AI and rule-checker results side by side for informed human judgment.' },
            { icon: '🚫', title: 'No Auto-Remediation', desc: 'The system never claims to modify network devices. All fixes are recommendations only.' },
          ].map((p, i) => (
            <div key={i} style={{ background: 'var(--bg-secondary)', borderRadius: '8px', padding: '14px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '24px', marginBottom: '8px' }}>{p.icon}</div>
              <div style={{ fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>{p.title}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{p.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
