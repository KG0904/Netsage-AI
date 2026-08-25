import { useEffect, useState } from 'react';
import { getDashboardStats } from '../services/api';
import {
  BarChart, Bar, PieChart, Pie, Cell, Tooltip, ResponsiveContainer, XAxis, YAxis, Legend
} from 'recharts';
import { Database, AlertTriangle, CheckCircle, Edit3, XCircle, TrendingUp, Layers } from 'lucide-react';

const COLORS = ['#3b82f6','#06b6d4','#10b981','#f59e0b','#ef4444','#8b5cf6','#f97316','#ec4899'];

const SEVERITY_COLORS = {
  Critical: '#ef4444',
  High: '#f97316',
  Medium: '#f59e0b',
  Low: '#10b981'
};

const LAYER_COLORS = {
  'Layer 2': '#06b6d4',
  'Layer 3': '#3b82f6',
  'Layer 7': '#8b5cf6',
  'Layer 1': '#94a3b8'
};

function StatCard({ value, label, icon: Icon, color, gradient }) {
  return (
    <div className="stat-card" style={{ '--accent-gradient': gradient || color }}>
      <div style={{ color }} className="stat-icon">
        <Icon size={28} />
      </div>
      <div className="stat-value" style={{ color }}>{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', padding: '10px 14px' }}>
        <div style={{ fontWeight: 600, marginBottom: '4px', color: 'var(--text-primary)' }}>{label}</div>
        {payload.map((p, i) => (
          <div key={i} style={{ color: p.color || 'var(--text-secondary)', fontSize: '12px' }}>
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
    { name: 'Accepted', value: stats.accepted_count, color: '#10b981' },
    { name: 'Edited', value: stats.edited_count, color: '#f59e0b' },
    { name: 'Rejected', value: stats.rejected_count, color: '#ef4444' },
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
          color="var(--accent-blue)" gradient="linear-gradient(90deg,#3b82f6,#06b6d4)" />
        <StatCard value={stats.high_critical_cases} label="High/Critical" icon={AlertTriangle}
          color="var(--accent-red)" gradient="linear-gradient(90deg,#ef4444,#f97316)" />
        <StatCard value={stats.accepted_count} label="AI Accepted" icon={CheckCircle}
          color="var(--accent-green)" gradient="linear-gradient(90deg,#10b981,#06b6d4)" />
        <StatCard value={stats.edited_count} label="AI Edited" icon={Edit3}
          color="var(--accent-yellow)" gradient="linear-gradient(90deg,#f59e0b,#f97316)" />
        <StatCard value={stats.rejected_count} label="AI Rejected" icon={XCircle}
          color="var(--accent-red)" gradient="linear-gradient(90deg,#ef4444,#8b5cf6)" />
        <StatCard value={`${stats.agreement_rate}%`} label="AI Agreement Rate" icon={TrendingUp}
          color="var(--accent-cyan)" gradient="linear-gradient(90deg,#06b6d4,#3b82f6)" />
      </div>

      {/* Charts */}
      <div className="charts-grid">
        {/* Cases by Category */}
        <div className="chart-card">
          <div className="chart-title">📁 Cases by Issue Type</div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={categoryData} margin={{ left: -10 }}>
              <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" name="Cases" radius={[4,4,0,0]}>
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
