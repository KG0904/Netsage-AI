import { useEffect, useState } from 'react';
import { getDashboardStats } from '../services/api';
import {
  BarChart, Bar, PieChart, Pie, Cell, Tooltip, ResponsiveContainer, XAxis, YAxis, Legend
} from 'recharts';
import { Database, AlertTriangle, CheckCircle, Edit3, XCircle, TrendingUp, Layers } from 'lucide-react';

const COLORS = ['#23CED9','#FCA47C','#A1CCA6','#F9D779','#097C87','#7bc4cc','#f0a060','#b5d9b8'];

const SEVERITY_COLORS = {
  Critical: '#e05050',
  High:     '#FCA47C',
  Medium:   '#F9D779',
  Low:      '#A1CCA6'
};

const LAYER_COLORS = {
  'Layer 2': '#23CED9',
  'Layer 3': '#097C87',
  'Layer 7': '#FCA47C',
  'Layer 1': '#A1CCA6'
};

function StatCard({ value, label, icon: Icon, gradient, iconColor }) {
  return (
    <div className="stat-card" style={{ '--accent-gradient': gradient }}>
      <div style={{ color: iconColor || '#097C87' }} className="stat-icon">
        <Icon size={28} />
      </div>
      <div className="stat-value" style={{ background: gradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div style={{ background: 'rgba(255,255,255,0.97)', border: '1.5px solid rgba(35,206,217,0.25)', borderRadius: '10px', padding: '10px 14px', boxShadow: '0 4px 16px rgba(9,124,135,0.15)' }}>
        <div style={{ fontWeight: 700, marginBottom: '4px', color: '#065f68' }}>{label}</div>
        {payload.map((p, i) => (
          <div key={i} style={{ color: p.color || '#097C87', fontSize: '12px' }}>
            {p.name}: <strong>{p.value}</strong>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getDashboardStats()
      .then(r => setStats(r.data))
      .catch(() => setError('Failed to load dashboard stats. Is the backend running?'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="loading-spinner" style={{ width: '32px', height: '32px' }} />
        <span>Loading dashboard...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-header">
        <div className="alert alert-danger">{error}</div>
        <p style={{ color: 'var(--text-muted)' }}>Start the backend: <code>cd backend && uvicorn main:app --reload</code></p>
      </div>
    );
  }

  const categoryData = Object.entries(stats.cases_by_category || {}).map(([name, value]) => ({ name, value }));
  const severityData = Object.entries(stats.cases_by_severity || {}).map(([name, value]) => ({ name, value }));
  const osiData = Object.entries(stats.cases_by_osi_layer || {}).map(([name, value]) => ({ name, value }));
  const reviewData = [
    { name: 'Accepted', value: stats.accepted_count, color: '#A1CCA6' },
    { name: 'Edited',   value: stats.edited_count,   color: '#F9D779' },
    { name: 'Rejected', value: stats.rejected_count, color: '#FCA47C' },
  ].filter(d => d.value > 0);

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>NetSage AI – Network Troubleshooting Analytics & Review Summary</p>
      </div>

      {/* Stat Cards */}
      <div className="stat-grid">
        <StatCard value={stats.total_cases} label="Total Cases" icon={Database}
          gradient="linear-gradient(135deg,#23CED9,#097C87)" iconColor="#097C87" />
        <StatCard value={stats.high_critical_cases} label="High/Critical" icon={AlertTriangle}
          gradient="linear-gradient(135deg,#e05050,#FCA47C)" iconColor="#e05050" />
        <StatCard value={stats.accepted_count} label="AI Accepted" icon={CheckCircle}
          gradient="linear-gradient(135deg,#A1CCA6,#097C87)" iconColor="#6aaa72" />
        <StatCard value={stats.edited_count} label="AI Edited" icon={Edit3}
          gradient="linear-gradient(135deg,#F9D779,#FCA47C)" iconColor="#d4ad3a" />
        <StatCard value={stats.rejected_count} label="AI Rejected" icon={XCircle}
          gradient="linear-gradient(135deg,#FCA47C,#e05050)" iconColor="#c05a20" />
        <StatCard value={`${stats.agreement_rate}%`} label="AI Agreement Rate" icon={TrendingUp}
          gradient="linear-gradient(135deg,#23CED9,#A1CCA6)" iconColor="#23CED9" />
      </div>

      {/* Charts */}
      <div className="charts-grid">
        {/* Cases by Category */}
        <div className="chart-card">
          <div className="chart-title">📁 Cases by Issue Type</div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={categoryData} margin={{ left: -10 }}>
              <XAxis dataKey="name" tick={{ fill: '#7dbfc8', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fill: '#7dbfc8', fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" name="Cases" radius={[6,6,0,0]}>
                {categoryData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Cases by Severity */}
        <div className="chart-card">
          <div className="chart-title">⚡ Cases by Severity</div>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={severityData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                dataKey="value" nameKey="name" paddingAngle={3} label={({ name, percent }) => `${name} ${(percent*100).toFixed(0)}%`}
                labelLine={false}>
                {severityData.map((d, i) => <Cell key={i} fill={SEVERITY_COLORS[d.name] || COLORS[i]} />)}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Cases by OSI Layer */}
        <div className="chart-card">
          <div className="chart-title"><Layers size={14} style={{ display: 'inline', marginRight: 4 }} />Cases by OSI Layer</div>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={osiData} cx="50%" cy="50%" outerRadius={85}
                dataKey="value" nameKey="name" paddingAngle={3}>
                {osiData.map((d, i) => <Cell key={i} fill={LAYER_COLORS[d.name] || COLORS[i]} />)}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px', color: 'var(--text-secondary)' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* AI vs Human Agreement */}
        <div className="chart-card">
          <div className="chart-title">🤝 AI Review Outcomes</div>
          {reviewData.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '60px 0', fontSize: '13px' }}>
              No reviews submitted yet.<br />
              <span style={{ fontSize: '11px' }}>Run a diagnosis and review it to populate this chart.</span>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={reviewData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                  dataKey="value" nameKey="name" paddingAngle={3}
                  label={({ name, percent }) => `${name} ${(percent*100).toFixed(0)}%`}>
                  {reviewData.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Recent Reviews Table */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Reviews</h3>
          <span className="badge badge-gray">{stats.total_reviews} total</span>
        </div>
        {stats.recent_reviews?.length === 0 ? (
          <div className="empty-state">
            <h3>No reviews yet</h3>
            <p>Use the Diagnose page to analyze a case and submit a human review.</p>
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Case ID</th>
                  <th>Decision</th>
                  <th>AI Confidence</th>
                  <th>Reviewer</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {(stats.recent_reviews || []).map((r, i) => (
                  <tr key={i}>
                    <td><span className="badge badge-blue">{r.case_id || '—'}</span></td>
                    <td>
                      <span className={`badge ${r.decision === 'Accepted' ? 'badge-green' : r.decision === 'Edited' ? 'badge-yellow' : 'badge-red'}`}>
                        {r.decision}
                      </span>
                    </td>
                    <td><span className={`badge confidence-${r.ai_confidence}`}>{r.ai_confidence}</span></td>
                    <td style={{ color: 'var(--text-muted)' }}>{r.reviewer_id || 'anonymous'}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{new Date(r.timestamp).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
