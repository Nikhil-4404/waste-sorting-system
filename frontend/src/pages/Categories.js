import React, { useState, useEffect } from 'react';
import { Plus, AlertCircle } from 'lucide-react';

function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    color: '#808080',
    bin_capacity: ''
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('http://localhost:5000/api/categories');
      if (!response.ok) throw new Error('Failed to fetch categories');

      const data = await response.json();
      setCategories(data);
    } catch (error) {
      console.error('Error fetching categories:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      setError('Category name is required');
      return;
    }

    try {
      const response = await fetch('http://localhost:5000/api/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...formData,
          bin_capacity: formData.bin_capacity ? parseFloat(formData.bin_capacity) : null
        })
      });

      if (!response.ok) throw new Error('Failed to create category');

      await fetchCategories();
      setShowForm(false);
      setFormData({
        name: '',
        description: '',
        color: '#808080',
        bin_capacity: ''
      });
    } catch (error) {
      console.error('Error creating category:', error);
      setError(error.message);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ fontSize: '24px', fontWeight: '600' }}>Waste Categories</h2>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          <Plus size={18} style={{ marginRight: '5px' }} />
          Add Category
        </button>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Add Category Form */}
      {showForm && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <h3 className="card-title">Add New Category</h3>
          <form onSubmit={handleSubmit}>
            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Category Name*</label>
                <input
                  type="text"
                  className="form-control"
                  name="name"
                  placeholder="e.g., Aluminum"
                  value={formData.name}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Color</label>
                <input
                  type="color"
                  className="form-control"
                  name="color"
                  value={formData.color}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <input
                  type="text"
                  className="form-control"
                  name="description"
                  placeholder="Category description"
                  value={formData.description}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Bin Capacity (kg)</label>
                <input
                  type="number"
                  className="form-control"
                  name="bin_capacity"
                  placeholder="e.g., 50"
                  value={formData.bin_capacity}
                  onChange={handleInputChange}
                  min="0"
                  step="1"
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="btn btn-primary">
                Create Category
              </button>
              <button 
                type="button" 
                className="btn btn-secondary"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Categories Grid */}
      {loading ? (
        <div className="card">
          <div className="loading">
            <div className="spinner"></div>
          </div>
        </div>
      ) : (
        <div className="grid grid-3">
          {categories.map((category) => (
            <div key={category.id} className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '8px',
                  backgroundColor: category.color || '#808080'
                }}></div>
                <h3 style={{ fontSize: '18px', fontWeight: '600' }}>
                  {category.name}
                </h3>
              </div>

              {category.description && (
                <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '15px' }}>
                  {category.description}
                </p>
              )}

              <div style={{
                backgroundColor: '#f9fafb',
                padding: '12px',
                borderRadius: '6px',
                marginBottom: '12px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '5px' }}>
                  <span style={{ color: '#6b7280' }}>Bin Color</span>
                  <span style={{ fontWeight: '600', color: category.color || '#808080' }}>
                    {category.color || 'N/A'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                  <span style={{ color: '#6b7280' }}>Capacity</span>
                  <span style={{ fontWeight: '600' }}>
                    {category.bin_capacity ? `${category.bin_capacity} kg` : 'N/A'}
                  </span>
                </div>
              </div>

              <div style={{ fontSize: '12px', color: '#9ca3af', textAlign: 'center' }}>
                ID: {category.id}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Categories;
