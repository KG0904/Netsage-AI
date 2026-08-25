import { CheckCircle, AlertTriangle, XCircle, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

const statusConfig = {
  PASS: { icon: CheckCircle, color: '#34d399', cls: 'pass', label: 'PASS' },
  FAIL: { icon: XCircle, color: '#f87171', cls: 'fail', label: 'FAIL' },
  WARN: { icon: AlertTriangle, color: '#fbbf24', cls: 'warn', label: 'WARN' },
  INFO: { icon: Info, color: '#94a3b8', cls: 'info', label: 'INFO' },
};

function RuleItem({ result }) {
  const [expanded, setExpanded] = useState(result.status === 'FAIL' || result.status === 'WARN');
  const config = statusConfig[result.status] || statusConfig.INFO;
  const Icon = config.icon;

  const ruleName = result.rule.replace(/_/g, ' ').replace(/check$/, '').trim();

  return (
    <div className={`rule-result ${config.cls}`}>
      <div className="rule-result-header" style={{ cursor: 'pointer' }} onClick={() => setExpanded(!expanded)}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Icon size={15} color={config.color} />
          <span className="rule-name">{ruleName}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {result.severity !== 'INFO' && (
            <span className={`badge badge-${config.cls === 'fail' ? 'red' : config.cls === 'warn' ? 'yellow' : 'green'}`}>
              {result.severity}
            </span>
          )}
          <span className={`badge status-${config.cls}`}>{config.label}</span>
          {expanded ? <ChevronUp size={14} color="var(--text-muted)" /> : <ChevronDown size={14} color="var(--text-muted)" />}
        </div>
      </div>
      {expanded && (
        <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
          <div className="rule-evidence">📋 {result.evidence}</div>
          {result.recommendation !== 'No action required.' && (
            <div className="rule-recommendation" style={{ marginTop: '6px' }}>
              💡 {result.recommendation}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function RuleCheckerResults({ results }) {
  if (!results || results.length === 0) return null;

  const failCount = results.filter(r => r.status === 'FAIL').length;
  const warnCount = results.filter(r => r.status === 'WARN').length;

  return (
    <div className="card fade-in">
      <div className="card-header">
        <h3 style={{ fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
          🔍 Deterministic Rule Checker
          <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 400 }}>AI-INDEPENDENT</span>
        </h3>
        <div style={{ display: 'flex', gap: '8px' }}>
          {failCount > 0 && <span className="badge badge-red">{failCount} FAIL</span>}
          {warnCount > 0 && <span className="badge badge-yellow">{warnCount} WARN</span>}
          {failCount === 0 && warnCount === 0 && <span className="badge badge-green">All Clear</span>}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0px' }}>
        {results.map((r, i) => <RuleItem key={i} result={r} />)}
      </div>
    </div>
  );
}
