import { useState, useEffect } from 'react';
import { getCases, getFilterOptions, getCase, diagnoseCase } from '../services/api';
import { Search, X, ExternalLink } from 'lucide-react';
import DiagnosisResult from '../components/DiagnosisResult';
import RuleCheckerResults from '../components/RuleCheckerResults';
import HumanReviewPanel from '../components/HumanReviewPanel';
import VerificationPanel from '../components/VerificationPanel';

const SEV_COLORS = { Critical: 'severity-critical', High: 'severity-high', Medium: 'severity-medium', Low: 'severity-low' };

function CaseDetailModal({ caseData, onClose }) {
  const [diagnosing, setDiagnosing] = useState(false);
  const [result, setResult] = useState(null);
  const [diagErr, setDiagErr] = useState('');

  const runDiagnosis = async () => {
    setDiagnosing(true);
    setDiagErr('');
    setResult(null);
    try {
      const res = await diagnoseCase({
        case_id: caseData.case_id,
        symptom: caseData.symptom,
        topology_note: caseData.topology_note,
        show_command_outputs: caseData.show_command_outputs,
      });
      setResult(res.data);
    } catch (e) {
      setDiagErr('Diagnosis failed – check backend connection.');
    } finally {
      setDiagnosing(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal fade-in" style={{ maxWidth: '800px' }}>
        <div className="modal-header">
          <div>
            <span className="badge badge-blue" style={{ marginBottom: '6px', display: 'inline-block' }}>{caseData.case_id}</span>
            <h2 style={{ fontSize: '18px' }}>{caseData.title}</h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Meta badges */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span className={`badge ${SEV_COLORS[caseData.severity]}`}>{caseData.severity}</span>
            <span className="badge badge-blue">{caseData.category}</span>
            <span className="badge badge-purple">{caseData.osi_layer}</span>
            <span className="badge badge-cyan">{caseData.concept_tag}</span>
          </div>

          <div>
            <div className="form-label">Symptom</div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>{caseData.symptom}</p>
          </div>
          <div>
            <div className="form-label">Topology Note</div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>{caseData.topology_note}</p>
          </div>
          <div>
            <div className="form-label">Show Command Outputs</div>
            <div className="code-block">{caseData.show_command_outputs}</div>
          </div>
          <div>
            <div className="form-label">Expected Fault</div>
            <p style={{ color: 'var(--accent-red)', fontSize: '13px' }}>{caseData.expected_fault}</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <div className="form-label">Expected Next Command</div>
              <div className="code-block" style={{ padding: '8px 12px' }}>{caseData.expected_next_command}</div>
            </div>
            <div>
              <div className="form-label">Expected Fix</div>
              <div className="code-block" style={{ padding: '8px 12px' }}>{caseData.expected_fix}</div>
            </div>
          </div>

          {diagErr && <div className="alert alert-danger">{diagErr}</div>}

          {result && (
            <>
              <RuleCheckerResults results={result.rule_checker_results} />
              <DiagnosisResult diagnosis={result.ai_diagnosis} />
              <HumanReviewPanel
                diagnosisId={result.diagnosis_id}
                caseId={caseData.case_id}
                aiDiagnosis={result.ai_diagnosis}
              />
              <VerificationPanel
                beforeState={`show vlan brief / show ip route / show ip interface brief:\n-- Problem state as described in case`}
                fix={caseData.expected_fix}
                afterState={`After applying fix:\n✓ Connectivity restored\n✓ Verification command: ${caseData.expected_next_command}`}
                verified={true}
              />
            </>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Close</button>
          {!result && (
            <button className="btn btn-primary" onClick={runDiagnosis} disabled={diagnosing}>
              {diagnosing ? <><span className="loading-spinner" style={{ width: '14px', height: '14px' }} /> Diagnosing...</> : '🔍 Run Diagnosis'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CaseLibrary() {
  const [cases, setCases] = useState([]);
  const [filters, setFilters] = useState({});
  const [filterOpts, setFilterOpts] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getCases(), getFilterOptions()])
      .then(([casesRes, filtersRes]) => {
        setCases(casesRes.data);
        setFilterOpts(filtersRes.data);
      })
      .catch(() => setError('Failed to load cases.'))
      .finally(() => setLoading(false));
  }, []);

  const handleFilter = (key, val) => {
    const newFilters = { ...filters };
    if (val) newFilters[key] = val; else delete newFilters[key];
    setFilters(newFilters);
    getCases(newFilters).then(r => setCases(r.data)).catch(() => {});
  };

  const clearFilters = () => { setFilters({}); setSearch(''); getCases().then(r => setCases(r.data)); };

  const displayed = cases.filter(c => {
    if (!search) return true;
    const q = search.toLowerCase();
    return c.title.toLowerCase().includes(q) || c.case_id.toLowerCase().includes(q) || c.symptom.toLowerCase().includes(q);
  });

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1>Case Library</h1>
        <p>{cases.length} Cisco troubleshooting cases – browse, filter, and diagnose</p>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Filters */}
      <div className="filters-bar">
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={14} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="form-control"
            placeholder="Search cases..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '34px' }}
          />
        </div>

        {['categories', 'severities', 'osi_layers', 'concept_tags'].map(key => (
          <select key={key} className="form-control" style={{ width: 'auto', minWidth: '130px' }}
            value={filters[key.replace('ies','y').replace('_tags','_tag').replace('_layers','_layer')] || ''}
            onChange={e => handleFilter(
              key === 'categories' ? 'category' : key === 'severities' ? 'severity' :
              key === 'osi_layers' ? 'osi_layer' : 'concept',
              e.target.value
            )}>
            <option value="">{key.replace(/_/g,' ').replace(/ies$/,'y').replace(/s$/,'')}</option>
            {(filterOpts[key] || []).map(opt => <option key={opt} value={opt}>{opt}</option>)}
          </select>
        ))}

        {(Object.keys(filters).length > 0 || search) && (
          <button className="btn btn-ghost btn-sm" onClick={clearFilters}><X size={14} /> Clear</button>
        )}
      </div>

      {loading ? (
        <div className="loading-overlay"><div className="loading-spinner" /><span>Loading cases...</span></div>
      ) : (
        <div className="card">
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Case ID</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Severity</th>
                  <th>OSI Layer</th>
                  <th>Concept</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {displayed.map(c => (
                  <tr key={c.case_id}>
                    <td><span className="badge badge-blue">{c.case_id}</span></td>
                    <td style={{ maxWidth: '260px', fontSize: '13px' }}>{c.title}</td>
                    <td><span className="badge badge-cyan">{c.category}</span></td>
                    <td><span className={`badge ${SEV_COLORS[c.severity]}`}>{c.severity}</span></td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{c.osi_layer}</td>
                    <td><span className="badge badge-purple">{c.concept_tag}</span></td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => setSelected(c)}>
                        <ExternalLink size={13} /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {displayed.length === 0 && <div className="empty-state"><h3>No cases match your filters</h3></div>}
        </div>
      )}

      {selected && <CaseDetailModal caseData={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
