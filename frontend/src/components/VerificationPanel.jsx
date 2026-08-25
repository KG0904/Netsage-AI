import { ArrowRight, CheckCircle, XCircle } from 'lucide-react';

export default function VerificationPanel({ beforeState, fix, afterState, verified }) {
  return (
    <div className="card fade-in">
      <div className="card-header">
        <h3 style={{ fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
          {verified ? <CheckCircle size={16} color="var(--accent-green)" /> : <XCircle size={16} color="var(--accent-red)" />}
          Simulated Verification
          <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 400 }}>CONCEPTUAL</span>
        </h3>
      </div>
      
      <div className="alert alert-info" style={{ marginBottom: '16px' }}>
        <span style={{ fontSize: '12px' }}>
          This shows what the network state would look like before and after applying the fix. 
          This is a simulated verification – no actual Packet Tracer changes are made.
        </span>
      </div>

      <div className="verification-grid">
        <div className="verification-box before">
          <div className="verification-box-header">BEFORE – Problem State</div>
          <div className="verification-box-body">{beforeState}</div>
        </div>
        <div className="verification-arrow">
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
            <div style={{
              background: 'rgba(16,185,129,0.15)',
              border: '1px solid rgba(16,185,129,0.3)',
              borderRadius: '8px',
              padding: '8px 12px',
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--accent-green)',
              textAlign: 'center',
              marginBottom: '4px'
            }}>FIX APPLIED</div>
            <div className="code-block" style={{ padding: '10px', fontSize: '11px' }}>{fix}</div>
            <ArrowRight size={20} />
          </div>
        </div>
        <div className="verification-box after">
          <div className="verification-box-header">AFTER – Resolved State</div>
          <div className="verification-box-body">{afterState}</div>
        </div>
      </div>
    </div>
  );
}
