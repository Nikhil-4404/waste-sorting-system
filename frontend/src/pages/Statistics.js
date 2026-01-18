import React, { useState, useEffect } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

function Statistics() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [days, setDays] = useState(7);

  useEffect(() => {
    fetchStatistics();
  }, [days]);

  const fetchStatistics = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`http://localhost:5000/api/statistics/history?days=${days}`);
      if (!response.ok) throw new Error('Failed to fetch statistics');

      const data = await response.json();
      setHistory(data);
    } catch (error) {
      console.error('Error fetching statistics:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2 style={{ marginBottom: '20px', fontSize: '24px', fontWeight: '600' }}>Statistics</h2>

      {error && (
        <div className="alert alert-error">
          <span>⚠️ {error}</span>
        </div>
      )}

      {/* Time Range Selector */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              className={`btn ${days === d ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setDays(d)}
            >
              Last {d} Days
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card">
          <div className="loading">
            <div className="spinner"></div>
          </div>
        </div>
      ) : (
        <>
          {/* Total Waste Processed Chart */}
          {history.length > 0 && (
            <div className="card">
              <h3 className="card-title">Total Waste Processed Over Time</h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={history}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="timestamp"
                    tickFormatter={(timestamp) => new Date(timestamp).toLocaleDateString()}
                  />
                  <YAxis />
                  <Tooltip 
                    labelFormatter={(timestamp) => new Date(timestamp).toLocaleDateString()}
                  />
                  <Legend />
                  <Line 
                    type="monotone"
                    dataKey="total_waste_processed"
                    stroke="#667eea"
                    dot={{ fill: '#667eea' }}
                    name="Total Waste"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Waste Type Distribution */}
          {history.length > 0 && (
            <div className="card">
              <h3 className="card-title">Waste Type Distribution Over Time</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={history}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="timestamp"
                    tickFormatter={(timestamp) => new Date(timestamp).toLocaleDateString()}
                  />
                  <YAxis />
                  <Tooltip 
                    labelFormatter={(timestamp) => new Date(timestamp).toLocaleDateString()}
                  />
                  <Legend />
                  <Bar dataKey="organic_count" stackId="a" fill="#228B22" name="Organic" />
                  <Bar dataKey="plastic_count" stackId="a" fill="#FFD700" name="Plastic" />
                  <Bar dataKey="metal_count" stackId="a" fill="#FFA500" name="Metal" />
                  <Bar dataKey="paper_count" stackId="a" fill="#4169E1" name="Paper" />
                  <Bar dataKey="glass_count" stackId="a" fill="#E0FFFF" name="Glass" />
                  <Bar dataKey="other_count" stackId="a" fill="#808080" name="Other" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Summary Table */}
          {history.length > 0 && (
            <div className="card">
              <h3 className="card-title">Summary Statistics</h3>
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Organic</th>
                    <th>Plastic</th>
                    <th>Metal</th>
                    <th>Paper</th>
                    <th>Glass</th>
                    <th>Other</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((stat, idx) => (
                    <tr key={idx}>
                      <td style={{ fontSize: '12px' }}>
                        {new Date(stat.timestamp).toLocaleDateString()}
                      </td>
                      <td>{stat.organic_count}</td>
                      <td>{stat.plastic_count}</td>
                      <td>{stat.metal_count}</td>
                      <td>{stat.paper_count}</td>
                      <td>{stat.glass_count}</td>
                      <td>{stat.other_count}</td>
                      <td style={{ fontWeight: '600' }}>{stat.total_waste_processed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default Statistics;
