import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BarChart3, Upload, FileText, PieChart, Box } from 'lucide-react';

function Sidebar({ isOpen }) {
  const location = useLocation();

  const navItems = [
    { path: '/', label: 'Dashboard', icon: BarChart3 },
    { path: '/classify', label: 'Classify Waste', icon: Upload },
    { path: '/records', label: 'Records', icon: FileText },
    { path: '/statistics', label: 'Statistics', icon: PieChart },
    { path: '/categories', label: 'Categories', icon: Box },
  ];

  return (
    <aside className={`sidebar ${!isOpen ? 'closed' : ''}`}>
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <Link key={item.path} to={item.path}>
            <div className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}>
              <Icon size={20} />
              <span>{item.label}</span>
            </div>
          </Link>
        );
      })}
    </aside>
  );
}

export default Sidebar;
