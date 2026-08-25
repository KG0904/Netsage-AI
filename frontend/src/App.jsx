import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import DiagnoseCase from './pages/DiagnoseCase';
import CaseLibrary from './pages/CaseLibrary';
import ResponsibleAI from './pages/ResponsibleAI';
import Demo from './pages/Demo';

export default function App() {
  return (
    <BrowserRouter>
      <div className="layout">
        <Navbar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/diagnose" element={<DiagnoseCase />} />
            <Route path="/cases" element={<CaseLibrary />} />
            <Route path="/responsible-ai" element={<ResponsibleAI />} />
            <Route path="/demo" element={<Demo />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
