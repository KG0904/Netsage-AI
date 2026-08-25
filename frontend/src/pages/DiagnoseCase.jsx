import { useState, useEffect } from 'react';
import { getCases, diagnoseCase } from '../services/api';
import { Search, Zap, ChevronDown } from 'lucide-react';
import DiagnosisResult from '../components/DiagnosisResult';
import RuleCheckerResults from '../components/RuleCheckerResults';
import HumanReviewPanel from '../components/HumanReviewPanel';
import VerificationPanel from '../components/VerificationPanel';

export default function DiagnoseCase() {
  const [cases, setCases] = useState([]);
  const [mode, setMode] = useState('case'); // 'case' or 'custom'
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [selectedCase, setSelectedCase] = useState(null);

  const [symptom, setSymptom] = useState('');
  const [topology, setTopology] = useState('');
  const [showOutput, setShowOutput] = useState('');
  const [configInfo, setConfigInfo] = useState('');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [reviewDone, setReviewDone] = useState(false);

  useEffect(() => {
    getCases().then(r => setCases(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedCaseId) {
      const c = cases.find(x => x.case_id === selectedCaseId);
      setSelectedCase(c || null);
    } else {
      setSelectedCase(null);
    }
  }, [selectedCaseId, cases]);

  const handleDiagnose = async () => {
    setError('');
    setResult(null);
    setReviewDone(false);

    const payload = mode === 'case' && selectedCase
      ? {
          case_id: selectedCase.case_id,
          symptom: selectedCase.symptom,
          topology_note: selectedCase.topology_note,
          show_command_outputs: selectedCase.show_command_outputs,
          config_info: configInfo
        }
      : {
          symptom,
          topology_note: topology,
          show_command_outputs: showOutput,
          config_info: configInfo
        };

    if (!payload.symptom) { setError('Please enter or select a symptom.'); return; }
    if (!payload.show_command_outputs) { setError('Please provide show-command output.'); return; }

    setLoading(true);
    try {
      const res = await diagnoseCase(payload);
      setResult(res.data);
    } catch (e) {
      setError(e.response?.data?.detail || 'Diagnosis failed – check backend connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1>Diagnose Case</h1>
        <p>Submit a troubleshooting case for AI + rule-checker analysis, then complete human review</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: result ? '400px 1fr' : '1fr', gap: '20px', alignItems: 'start' }}>
        {/* Input Panel */}
        <div className="card">
          <div className="card-header">
            <h3 style={{ fontSize: '14px', fontWeight: 700 }}>📥 Case Input</h3>
          </div>

          {/* Mode Toggle */}
          <div className="tabs" style={{ marginBottom: '16px' }}>
            <button className={`tab ${mode === 'case' ? 'active' : ''}`} onClick={() => setMode('case')}>Select Case</button>
            <button className={`tab ${mode === 'custom' ? 'active' : ''}`} onClick={() => setMode('custom')}>Custom Input</button>
          </div>

          {mode === 'case' ? (
            <div>
              <div className="form-group">
                <label className="form-label">Select a Case</label>
                <select
                  className="form-control"
                  value={selectedCaseId}
                  onChange={e => setSelectedCaseId(e.target.value)}
                >
                  <option value="">— Choose a case —</option>
                  {cases.map(c => (
                    <option key={c.case_id} value={c.case_id}>{c.case_id} – {c.title}</option>
                  ))}
                </select>
              </div>

              {selectedCase && (
                <div className="fade-in" style={{ marginTop: '12px' }}>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
                    <span className="badge badge-blue">{selectedCase.category}</span>
                    <span className={`badge ${
                      selectedCase.severity === 'Critical' ? 'severity-critical' :
                      selectedCase.severity === 'High' ? 'severity-high' :
                      selectedCase.severity === 'Medium' ? 'severity-medium' : 'severity-low'
                    }`}>{selectedCase.severity}</span>
                    <span className="badge badge-purple">{selectedCase.osi_layer}</span>
                  </div>
                  <div className="form-label">Symptom</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '12px' }}>{selectedCase.symptom}</p>
                  <div className="form-label">Topology</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '12px' }}>{selectedCase.topology_note}</p>
                  <div className="form-label">Show Output Preview</div>
                  <div className="code-block" style={{ maxHeight: '120px', overflow: 'auto', fontSize: '11px' }}>
                    {selectedCase.show_command_outputs}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div>
              <div className="form-group">
                <label className="form-label">Symptom *</label>
                <textarea className="form-control" rows={3} placeholder="Describe the network problem..."
                  value={symptom} onChange={e => setSymptom(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Topology Note</label>
                <textarea className="form-control" rows={2} placeholder="Device connections, subnet info..."
                  value={topology} onChange={e => setTopology(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Show Command Outputs *</label>
                <textarea className="form-control" rows={8} placeholder="Paste Cisco show command outputs here..."
                  value={showOutput} onChange={e => setShowOutput(e.target.value)} style={{ fontFamily: 'monospace' }} />
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Additional Config (Optional)</label>
            <textarea className="form-control" rows={2} placeholder="Any running-config snippets..."
              value={configInfo} onChange={e => setConfigInfo(e.target.value)} />
          </div>

          {error && <div className="alert alert-danger">{error}</div>}

          <button
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: '8px', padding: '12px' }}
            onClick={handleDiagnose}
            disabled={loading}
          >
            {loading ? (
              <><span className="loading-spinner" style={{ width: '16px', height: '16px' }} /> Running Diagnosis...</>
            ) : (
              <><Zap size={16} /> Run Diagnosis</>
            )}
          </button>
        </div>

        {/* Results Panel */}
        {result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="alert alert-info">
              <Search size={14} />
              <span style={{ fontSize: '12px' }}>
                <strong>Diagnosis Complete</strong> – AI Mode: <strong>{result.ai_diagnosis.mode}</strong> | 
                Case ID: <strong>{result.case_id || 'Custom'}</strong> | 
                ID: <code style={{ fontSize: '11px' }}>{result.diagnosis_id?.slice(0, 8)}...</code>
              </span>
            </div>

            <RuleCheckerResults results={result.rule_checker_results} />
            <DiagnosisResult diagnosis={result.ai_diagnosis} />

            {!reviewDone && (
              <HumanReviewPanel
                diagnosisId={result.diagnosis_id}
                caseId={result.case_id}
                aiDiagnosis={result.ai_diagnosis}
                onReviewSubmitted={d => setReviewDone(true)}
              />
            )}

            {(reviewDone || true) && (
              <VerificationPanel
                beforeState={`Problem: ${result.case_id ? selectedCase?.symptom || symptom : symptom}\n\nEvidence:\n${result.rule_checker_results.filter(r => r.status === 'FAIL').map(r => '✗ ' + r.evidence).join('\n') || 'See show-command outputs above.'}`}
                fix={result.ai_diagnosis.fix_steps?.slice(0,3).join('\n') || 'Apply recommended fix'}
                afterState={`After applying fix:\n✓ ${result.ai_diagnosis.next_command} – Expected clean output\n✓ Connectivity verified\n✓ Issue resolved`}
                verified={reviewDone}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
