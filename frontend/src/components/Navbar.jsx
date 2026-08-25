import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Search, Library, ShieldCheck, Play, Wifi } from 'lucide-react';
import './Navbar.css';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { to: '/diagnose', icon: Search, label: 'Diagnose' },
  { to: '/cases', icon: Library, label: 'Case Library' },
  { to: '/responsible-ai', icon: ShieldCheck, label: 'Responsible AI' },
  { to: '/demo', icon: Play, label: 'Demo' },
];

export default function Navbar() {
  return (
    <nav className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon">
          <Wifi size={22} />
        </div>
        <div className="logo-text">
          <span className="logo-title">NetSage AI</span>
          <span className="logo-sub">Network Troubleshooter</span>
        </div>
      </div>

      <div className="sidebar-nav">
        {navItems.map(({ to, icon: Icon, label, exact }) => (
          <NavLink
            key={to}
            to={to}
            end={exact}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>

      <div className="sidebar-footer">
        <div className="footer-info">
          <span className="footer-version">v1.0.0</span>
          <span className="footer-label">CISCO AICTE Project</span>
        </div>
      </div>
    </nav>
  );
}
