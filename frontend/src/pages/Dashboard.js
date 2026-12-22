import React, { useState, useEffect } from 'react';
import { apiUrl } from '../config/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp } from 'lucide-react';

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [wasteByType, setWasteByType] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let controller;
    const fetchDashboardData = async () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        setLoading(true);
        setError(null);

        const [statsRes, wasteRes] = await Promise.all([
          fetch(apiUrl('/api/statistics'), { signal }),
          fetch(apiUrl('/api/waste-by-type'), { signal })
        ]);

        if (!statsRes.ok) throw new Error('Failed to fetch statistics');
        if (!wasteRes.ok) throw new Error('Failed to fetch waste by type');

        const statsData = await statsRes.json();
        const wasteData = await wasteRes.json();

        if (signal.aborted) return;
        setStats(statsData);
        setWasteByType(wasteData.data || []);
      } catch (error) {
        if (signal.aborted || error.name === 'AbortError') return;
        console.error('Error fetching dashboard data:', error);
        setError(error.message);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    };

    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 30000); // Refresh every 30s
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  const COLORS = {
    'organic': '#228B22',
    'plastic': '#FFD700',
    'metal': '#FFA500',
    'paper': '#4169E1',
    'glass': '#0284c7',
    'other': '#808080'
  };

  if (loading) {
    return (
      <div className="card">
        <div className="loading">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ marginBottom: '20px', fontSize: '24px', fontWeight: '600' }}>Dashboard</h2>

      {error && (
        <div className="alert alert-error">
          <span>⚠️ {error}</span>
        </div>
      )}

      {/* Stats Overview */}
      <div className="grid grid-4">
        <div className="stat-card">
          <div className="stat-value">{stats?.total_waste_processed || 0}</div>
          <div className="stat-label">Total Waste Processed</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats?.organic_count || 0}</div>
          <div className="stat-label">Organic</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats?.plastic_count || 0}</div>
          <div className="stat-label">Plastic</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats?.metal_count || 0}</div>
          <div className="stat-label">Metal</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats?.paper_count || 0}</div>
          <div className="stat-label">Paper</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats?.glass_count || 0}</div>
          <div className="stat-label">Glass</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats?.other_count || 0}</div>
          <div className="stat-label">Other</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-2">
        {/* Waste Distribution Bar Chart */}
        <div className="card">
          <h3 className="card-title">Waste Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={wasteByType}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="type" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#667eea" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Waste Composition Pie Chart */}
        <div className="card">
          <h3 className="card-title">Waste Composition</h3>
          {wasteByType.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={wasteByType}
                  dataKey="count"
                  nameKey="type"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {wasteByType.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[entry.type] || '#808080'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state">
              <p>No data available yet</p>
            </div>
          )}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="card">
        <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <TrendingUp size={20} />
          System Overview
        </h3>
        <table className="table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Count</th>
              <th>Percentage</th>
            </tr>
          </thead>
          <tbody>
            {wasteByType.map((item, index) => {
              const total = wasteByType.reduce((sum, w) => sum + w.count, 0);
              const percentage = total > 0 ? ((item.count / total) * 100).toFixed(1) : 0;
              return (
                <tr key={index}>
                  <td>
                    <span className={`badge badge-${item.type}`}>
                      {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
                    </span>
                  </td>
                  <td>{item.count}</td>
                  <td>{percentage}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Dashboard;
