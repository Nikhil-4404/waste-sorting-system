import React, { useState, useEffect } from 'react';
import { Search, Trash2 } from 'lucide-react';

function Records() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchType, setSearchType] = useState('');

  useEffect(() => {
    fetchRecords();
  }, [page]);

  const fetchRecords = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`http://localhost:5000/api/records?page=${page}&per_page=20`);
      if (!response.ok) throw new Error('Failed to fetch records');

      const data = await response.json();
      setRecords(data.records || []);
      setTotalPages(data.pages || 1);
    } catch (error) {
      console.error('Error fetching records:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredRecords = searchType
    ? records.filter(r => r.waste_type.toLowerCase().includes(searchType.toLowerCase()))
    : records;

  const wasteColors = {
    organic: '#228B22',
    plastic: '#FFD700',
    metal: '#FFA500',
    paper: '#4169E1',
    glass: '#E0FFFF',
    other: '#808080'
  };

  return (
    <div>
      <h2 style={{ marginBottom: '20px', fontSize: '24px', fontWeight: '600' }}>Waste Records</h2>

      {error && (
        <div className="alert alert-error">
          <span>⚠️ {error}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
            <input
              type="text"
              className="form-control"
              placeholder="Search by waste type..."
              value={searchType}
              onChange={(e) => setSearchType(e.target.value)}
              style={{ paddingLeft: '40px' }}
            />
          </div>
          <button className="btn btn-secondary" onClick={() => setSearchType('')}>
            Clear
          </button>
        </div>
      </div>

      {/* Records Table */}
      <div className="card">
        {loading ? (
          <div className="loading">
            <div className="spinner"></div>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="empty-state">
            <Trash2 size={48} style={{ margin: '0 auto 15px', color: '#d1d5db' }} />
            <div className="empty-state-title">No Records Found</div>
            <div className="empty-state-text">Start by classifying some waste to see records here</div>
          </div>
        ) : (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Waste Type</th>
                  <th>Confidence</th>
                  <th>Location</th>
                  <th>Weight (kg)</th>
                  <th>Status</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => (
                  <tr key={record.id}>
                    <td>#{record.id}</td>
                    <td>
                      <span className={`badge badge-${record.waste_type}`}>
                        {record.waste_type.charAt(0).toUpperCase() + record.waste_type.slice(1)}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <div style={{
                          width: '40px',
                          height: '6px',
                          backgroundColor: '#e5e7eb',
                          borderRadius: '3px',
                          overflow: 'hidden'
                        }}>
                          <div style={{
                            width: `${record.confidence * 100}%`,
                            height: '100%',
                            backgroundColor: wasteColors[record.waste_type] || '#808080'
                          }}></div>
                        </div>
                        <span style={{ fontSize: '12px' }}>{(record.confidence * 100).toFixed(0)}%</span>
                      </div>
                    </td>
                    <td>{record.location || '-'}</td>
                    <td>{record.weight || '-'}</td>
                    <td>
                      <span className={`badge badge-${record.status === 'processed' ? 'organic' : 'plastic'}`}>
                        {record.status.charAt(0).toUpperCase() + record.status.slice(1)}
                      </span>
                    </td>
                    <td style={{ fontSize: '12px' }}>
                      {new Date(record.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '20px', paddingTop: '20px', borderTop: '1px solid #e5e7eb' }}>
              <button
                className="btn btn-secondary"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
              >
                Previous
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ fontSize: '14px', color: '#6b7280' }}>
                  Page {page} of {totalPages}
                </span>
              </div>
              <button
                className="btn btn-secondary"
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
              >
                Next
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Records;
