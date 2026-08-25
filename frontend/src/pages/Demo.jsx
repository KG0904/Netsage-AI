import { useState, useEffect } from 'react';
import { getDemoCase, diagnoseCase } from '../services/api';
import { Play, CheckCircle, ChevronRight, Zap, Eye, Wrench, ShieldCheck } from 'lucide-react';
import DiagnosisResult from '../components/DiagnosisResult';
import RuleCheckerResults from '../components/RuleCheckerResults';
import HumanReviewPanel from '../components/HumanReviewPanel';
import VerificationPanel from '../components/VerificationPanel';

const STEP_COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#06b6d4', '#3b82f6', '#8b5cf6', '#10b981'
];
const STEP_ICONS = ['🔴', '🔍', '🐍', '🤖', '👤', '🔧', '✅'];

export default function Demo() {
  const [demoData, setDemoData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [diagResult, setDiagResult] = useState(null);
  const [diagnosing, setDiagnosing] = useState(false);
  const [diagErr, setDiagErr] = useState('');

  useEffect(() => {
    getDemoCase().then(r => setDemoData(r.data)).catch(() => {});
  }, []);

  const startDemo = async () => {
    setStarted(true);
    setCurrentStep(1);
  };

  const runDiagnosis = async () => {
    if (!demoData?.case) return;
    setDiagnosing(true);
    setDiagErr('');
    try {
      const res = await diagnoseCase({
        case_id: demoData.case.case_id,
        symptom: demoData.case.symptom,
        topology_note: demoData.case.topology_note,
        show_command_outputs: demoData.case.show_command_outputs,
      });
      setDiagResult(res.data);
      setCurrentStep(5);
    } catch (e) {
      setDiagErr('Could not reach backend. Ensure uvicorn is running.');
    } finally {
      setDiagnosing(false);
    }
  };

  const steps = demoData?.demo_workflow ? Object.values(demoData.demo_workflow) : [];

  if (!demoData && !loading) {
    return (
      <div className="loading-overlay">
        <div className="loading-spinner" />
        <span>Loading demo case...</span>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="fade-in" style={{ maxWidth: '700px', margin: '0 auto', textAlign: 'center', paddingTop: '40px' }}>
        <div style={{ fontSize: '64px', marginBottom: '20px' }}>🎯</div>
        <h1 style={{ fontSize: '28px', fontWeight: 700, marginBottom: '12px',
          background: 'linear-gradient(135deg, var(--accent-blue), var(--accent-cyan))',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          NetSage AI – Demo Mode
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px', lineHeight: 1.7, marginBottom: '32px' }}>
          This guided demo walks through a complete network troubleshooting workflow, 
          from detecting a broken network to applying a verified fix. 
          Perfect for presentations and academic demonstrations.
        </p>

        {demoData?.case && (
          <div className="card" style={{ textAlign: 'left', marginBottom: '24px' }}>
            <div className="card-header">
              <span className="badge badge-blue">{demoData.case.case_id}</span>
              <span className={`badge ${demoData.case.severity === 'Medium' ? 'severity-medium' : 'severity-high'}`}>
                {demoData.case.severity}
              </span>
            </div>
            <h2 style={{ fontSize: '17px', marginBottom: '8px' }}>{demoData.case.title}</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>{demoData.case.symptom}</p>
          </div>
        )}

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '24px' }}>
          {['Broken Network', 'Evidence Collection', 'Rule Checker', 'AI Diagnosis', 'Human Review', 'Fix', 'Verification'].map((s, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
              <span style={{ width: '22px', height: '22px', borderRadius: '50%', background: STEP_COLORS[i], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', color: 'white', fontWeight: 700 }}>{i+1}</span>
              {s}
              {i < 6 && <ChevronRight size={12} />}
            </div>
          ))}
        </div>

        <button className="btn btn-primary btn-lg" onClick={startDemo} style={{ fontSize: '16px', padding: '14px 36px' }}>
          <Play size={20} /> Start Demo
        </button>
      </div>
    );
  }

  const c = demoData?.case;
  const w = demoData?.demo_workflow;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <h1>Demo Walkthrough</h1>
          <span className="badge badge-blue">{c?.case_id}</span>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Step {currentStep}/7</span>
        </div>
        <p>{c?.title}</p>
      </div>

      {/* Progress Bar */}
      <div className="progress-bar" style={{ marginBottom: '28px' }}>
        <div className="progress-fill" style={{ width: `${(currentStep / 7) * 100}%` }} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '20px', alignItems: 'start' }}>
        {/* Step Navigator */}
        <div className="card">
          <div className="card-header"><h3 className="card-title">Workflow Steps</h3></div>
          {['Broken Network', 'Gather Evidence', 'Python Rule Checker', 'AI Diagnosis', 'Human Review', 'Apply Fix', 'Verification'].map((s, i) => (
            <button key={i} onClick={() => setCurrentStep(i + 1)}
              style={{
                display: 'flex', alignItems: 'center', gap: '10px', width: '100%', textAlign: 'left',
                padding: '10px 12px', borderRadius: '8px', border: 'none', cursor: 'pointer', marginBottom: '4px',
                background: currentStep === i + 1 ? `rgba(${i < 2 ? '239,68,68' : i < 4 ? '59,130,246' : i < 6 ? '16,185,129' : '139,92,246'},0.15)` : 'transparent',
                color: currentStep === i + 1 ? STEP_COLORS[i] : currentStep > i + 1 ? 'var(--accent-green)' : 'var(--text-muted)',
                fontWeight: currentStep === i + 1 ? 600 : 400,
                fontSize: '13px',
                transition: 'all 0.2s',
              }}>
              <span>{STEP_ICONS[i]}</span>
              <span style={{ flex: 1 }}>{s}</span>
              {currentStep > i + 1 && <CheckCircle size={14} color="var(--accent-green)" />}
              {currentStep === i + 1 && <ChevronRight size={14} />}
            </button>
          ))}
        </div>

        {/* Step Content */}
        <div>
          {currentStep === 1 && (
            <div className="fade-in">
              <div className="card">
                <div className="card-header">
                  <h2 style={{ fontSize: '20px', display: 'flex', gap: '10px' }}>
                    <span style={{ fontSize: '28px' }}>🔴</span> Step 1: Broken Network
                  </h2>
                </div>
                <div className="alert alert-danger" style={{ marginBottom: '16px' }}>
                  <span><strong>Problem Detected:</strong> {w?.step1?.observation}</span>
                </div>
                <div className="form-label">Description</div>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: 1.7 }}>{w?.step1?.description}</p>
                <div className="form-label">Symptom</div>
                <div className="code-block">{c?.symptom}</div>
                <div className="form-label" style={{ marginTop: '16px' }}>Topology</div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>{c?.topology_note}</p>
              </div>
              <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={() => setCurrentStep(2)}>
                Next: Gather Evidence <ChevronRight size={16} />
              </button>
            </div>
          )}

          {currentStep === 2 && (
            <div className="fade-in">
              <div className="card">
                <div className="card-header">
                  <h2 style={{ fontSize: '20px', display: 'flex', gap: '10px' }}>
                    <span style={{ fontSize: '28px' }}>🔍</span> Step 2: Gather Evidence
                  </h2>
                </div>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: 1.7 }}>{w?.step2?.description}</p>
                <div className="form-label">Commands to Run</div>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
                  {(w?.step2?.commands || []).map((cmd, i) => (
                    <div key={i} className="code-block" style={{ padding: '6px 12px', display: 'inline-block', width: 'auto' }}>{cmd}</div>
                  ))}
                </div>
                <div className="form-label">Actual Output</div>
                <div className="code-block">{c?.show_command_outputs}</div>
              </div>
              <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={() => setCurrentStep(3)}>
                Next: Run Rule Checker <ChevronRight size={16} />
              </button>
            </div>
          )}

          {currentStep === 3 && (
            <div className="fade-in">
              <div className="card">
                <div className="card-header">
                  <h2 style={{ fontSize: '20px', display: 'flex', gap: '10px' }}>
                    <span style={{ fontSize: '28px' }}>🐍</span> Step 3: Python Rule Checker
                  </h2>
                </div>
                <div className="alert alert-info" style={{ marginBottom: '16px' }}>
                  The rule checker runs independently of the AI. It uses deterministic Python logic to find misconfigurations.
                </div>
                <div style={{
                  background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)',
                  borderRadius: '8px', padding: '14px', marginBottom: '16px'
                }}>
                  <div style={{ color: 'var(--accent-green)', fontWeight: 600, marginBottom: '6px' }}>Finding</div>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{w?.step3?.finding}</p>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
                  Click "Run Diagnosis" in the next step to see live rule checker results.
                </p>
              </div>
              <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={() => setCurrentStep(4)}>
                Next: AI Diagnosis <ChevronRight size={16} />
              </button>
            </div>
          )}

          {currentStep === 4 && (
            <div className="fade-in">
              <div className="card">
                <div className="card-header">
                  <h2 style={{ fontSize: '20px', display: 'flex', gap: '10px' }}>
                    <span style={{ fontSize: '28px' }}>🤖</span> Step 4: AI Diagnosis
                  </h2>
                </div>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: 1.7 }}>{w?.step4?.description}</p>
                {diagErr && <div className="alert alert-danger">{diagErr}</div>}
                {!diagResult ? (
                  <button className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center' }}
                    onClick={runDiagnosis} disabled={diagnosing}>
                    {diagnosing ? <><span className="loading-spinner" /> Running Diagnosis...</> : <><Zap size={16} /> Run Full Diagnosis (AI + Rule Checker)</>}
                  </button>
                ) : (
                  <div className="alert alert-success">✅ Diagnosis complete – proceed to review</div>
                )}
              </div>
              {diagResult && (
                <>
                  <div style={{ marginTop: '16px' }}>
                    <RuleCheckerResults results={diagResult.rule_checker_results} />
                  </div>
                  <div style={{ marginTop: '16px' }}>
                    <DiagnosisResult diagnosis={diagResult.ai_diagnosis} />
                  </div>
                  <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={() => setCurrentStep(5)}>
                    Next: Human Review <ChevronRight size={16} />
                  </button>
                </>
              )}
            </div>
          )}

          {currentStep === 5 && (
            <div className="fade-in">
              {diagResult ? (
                <HumanReviewPanel
                  diagnosisId={diagResult.diagnosis_id}
                  caseId={diagResult.case_id}
                  aiDiagnosis={diagResult.ai_diagnosis}
                  onReviewSubmitted={() => setCurrentStep(6)}
                />
              ) : (
                <div className="card">
                  <div className="card-header">
                    <h2 style={{ fontSize: '20px' }}>👤 Step 5: Human Review</h2>
                  </div>
                  <div className="alert alert-warning">Please run the diagnosis first (Step 4).</div>
                  <button className="btn btn-outline" onClick={() => setCurrentStep(4)}>← Go to Step 4</button>
                </div>
              )}
            </div>
          )}

          {currentStep === 6 && (
            <div className="fade-in">
              <div className="card">
                <div className="card-header">
                  <h2 style={{ fontSize: '20px', display: 'flex', gap: '10px' }}>
                    <span style={{ fontSize: '28px' }}>🔧</span> Step 6: Apply Fix
                  </h2>
                </div>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>{w?.step6?.description || 'Apply the recommended configuration change:'}</p>
                <div className="form-label">Fix Commands</div>
                <div className="code-block">
                  {(w?.step6?.fix_commands || [c?.expected_fix]).join('\n')}
                </div>
              </div>
              <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={() => setCurrentStep(7)}>
                Next: Verification <ChevronRight size={16} />
              </button>
            </div>
          )}

          {currentStep === 7 && (
            <div className="fade-in">
              <h2 style={{ fontSize: '20px', marginBottom: '16px', display: 'flex', gap: '10px' }}>
                <span style={{ fontSize: '28px' }}>✅</span> Step 7: Verification
              </h2>
              <VerificationPanel
                beforeState={`SW1# show vlan brief\nVLAN 10   USERS   active  Fa0/1\nVLAN 1    default active  Fa0/2\n\n→ Fa0/2 in VLAN 1 (WRONG)\n\nPC-A> ping 192.168.10.20\nRequest timeout`}
                fix={`SW1(config)# interface FastEthernet0/2\nSW1(config-if)# switchport mode access\nSW1(config-if)# switchport access vlan 10`}
                afterState={`SW1# show vlan brief\nVLAN 10   USERS   active  Fa0/1, Fa0/2\n\n→ Fa0/2 in VLAN 10 (CORRECT)\n\nPC-A> ping 192.168.10.20\nReply from 192.168.10.20: bytes=32 time=1ms\nSuccess rate is 100 percent (5/5)`}
                verified={true}
              />
              <div className="alert alert-success" style={{ marginTop: '16px' }}>
                <CheckCircle size={16} />
                <strong>Demo Complete!</strong> This demonstrates the full NetSage AI workflow: detection → evidence → rule checking → AI diagnosis → human review → fix → verification.
              </div>
              <button className="btn btn-outline" style={{ marginTop: '12px' }} onClick={() => { setStarted(false); setCurrentStep(0); setDiagResult(null); }}>
                🔄 Restart Demo
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
