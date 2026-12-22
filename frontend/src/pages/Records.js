import React, { useState, useEffect } from 'react';
import { apiFetchJson } from '../config/api';
import { Search, Trash2 } from 'lucide-react';

function Records() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchType, setSearchType] = useState('');
  const wasteType = searchType.trim();

  function updateSearch(value) {
    setSearchType(value);
    setPage(1);
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fetchRecords = async () => {
      try {
        setLoading(true);
        setError(null);

        const params = new URLSearchParams({ page, per_page: 20 });
        if (wasteType) params.set('waste_type', wasteType);
        const data = await apiFetchJson(`/api/records?${params}`, { signal }, 'Failed to fetch records');
        if (signal.aborted) return;
        if (data == null) throw new Error('Failed to fetch records');
        setRecords(data.records || []);
        setTotalPages(data.pages || 1);
      } catch (error) {
        if (signal.aborted || error.name === 'AbortError') return;
        setRecords([]);
        setTotalPages(1);
        setError(error.message);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    };

    fetchRecords();
    return () => controller.abort();
  }, [page, wasteType]);

  const wasteColors = {
    organic: '#228B22',
    plastic: '#FFD700',
    metal: '#FFA500',
    paper: '#4169E1',
    glass: '#0284c7',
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
              name="waste_type"
              className="form-control"
              placeholder="Search by waste type..."
              value={searchType}
              onChange={(e) => updateSearch(e.target.value)}
              style={{ paddingLeft: '40px' }}
            />
          </div>
          <button className="btn btn-secondary" onClick={() => updateSearch('')}>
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
        ) : records.length === 0 ? (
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
                {records.map((record) => {
                  const type = record.waste_type || 'other';
                  const confidence = Number(record.confidence ?? 0);
                  const status = record.status || 'unknown';
                  const badge = ['pending', 'processed', 'sorted'].includes(status) ? status : 'other';

                  return (
                    <tr key={record.id}>
                      <td>#{record.id}</td>
                      <td>
                        <span className={`badge badge-${type}`}>
                          {type.charAt(0).toUpperCase() + type.slice(1)}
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
                              width: `${confidence * 100}%`,
                              height: '100%',
                              backgroundColor: wasteColors[type] || '#808080'
                            }}></div>
                          </div>
                          <span style={{ fontSize: '12px' }}>{(confidence * 100).toFixed(0)}%</span>
                        </div>
                      </td>
                      <td>{record.location || '-'}</td>
                      <td>{record.weight != null ? record.weight : '-'}</td>
                      <td>
                        <span className={`badge badge-${badge}`}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </span>
                      </td>
                      <td style={{ fontSize: '12px' }}>
                        {new Date(record.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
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
