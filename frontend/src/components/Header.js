import React from 'react';
import { Menu, AlertCircle, CheckCircle } from 'lucide-react';

function Header({ apiHealthy, onMenuClick }) {
  return (
    <header className="header">
      <div className="header-left">
        <button className="btn-menu" onClick={onMenuClick} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '24px' }}>
          <Menu size={28} />
        </button>
        <h1 style={{ fontSize: '24px', fontWeight: '600' }}>♻️ Smart Waste Sorting</h1>
      </div>
      <div className="header-right">
        <div className="health-status">
          <div className={`health-indicator ${apiHealthy ? 'healthy' : 'unhealthy'}`}></div>
          <span>{apiHealthy ? 'System Online' : 'System Offline'}</span>
        </div>
      </div>
    </header>
  );
}

export default Header;
