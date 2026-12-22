import React, { useRef, useState } from 'react';
import { apiFetchJson } from '../config/api';
import { Upload, CheckCircle, AlertCircle } from 'lucide-react';

const imageExtensions = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'];
const maxImageSize = 16 * 1024 * 1024;

function Classifier() {
  const fileInputRef = useRef(null);
  const readerRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [location, setLocation] = useState('');
  const [weight, setWeight] = useState('');

  const selectImage = (file) => {
    if (!file || loading) return;

    readerRef.current?.abort();
    setPreview(null);
    setResult(null);
    const dot = file.name.lastIndexOf('.');
    const extension = file.name.slice(dot + 1).toLowerCase();
    const validExtension = dot > 0 && imageExtensions.includes(extension);
    if (!validExtension || file.size > maxImageSize) {
      setError(validExtension
        ? 'Image must be 16MB or smaller.'
        : 'Choose a PNG, JPG, JPEG, WEBP, BMP or GIF image.');
      setImage(null);
      fileInputRef.current.value = '';
      return;
    }

    setImage(file);
    setError(null);
    const reader = new FileReader();
    readerRef.current = reader;
    reader.onload = () => setPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!image) {
      setError('Please select an image');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const formData = new FormData();
      formData.append('image', image);
      if (location) formData.append('location', location);
      if (weight) formData.append('weight', weight);

      const data = await apiFetchJson('/api/classify', {
        method: 'POST',
        body: formData,
      }, 'Classification failed');
      if (data == null) throw new Error('Classification failed');
      readerRef.current?.abort();
      fileInputRef.current.value = '';
      setResult(data);
      setImage(null);
      setPreview(null);
      setLocation('');
      setWeight('');
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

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
      <h2 style={{ marginBottom: '20px', fontSize: '24px', fontWeight: '600' }}>Classify Waste</h2>

      <div className="grid grid-2">
        {/* Upload Form */}
        <div className="card">
          <h3 className="card-title">Upload Image</h3>

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* Image Preview */}
            <div
              className={dragging ? 'dropzone dropzone-active' : 'dropzone'}
              role="button"
              tabIndex={0}
              aria-disabled={loading}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(event) => {
                event.preventDefault();
                if (!loading) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                selectImage(event.dataTransfer.files[0]);
              }}
            >
              {preview ? (
                <div>
                  <img src={preview} alt="Preview" style={{ maxWidth: '100%', maxHeight: '200px', marginBottom: '10px', borderRadius: '4px' }} />
                  <p style={{ fontSize: '12px', color: '#6b7280' }}>Click to change image</p>
                </div>
              ) : (
                <div>
                  <Upload size={32} style={{ margin: '0 auto 10px', color: '#9ca3af' }} />
                  <p style={{ fontSize: '14px', color: '#6b7280' }}>Click to upload or drag and drop</p>
                  <p style={{ fontSize: '12px', color: '#6b7280' }}>PNG, JPG, JPEG, WEBP, BMP or GIF up to 16MB</p>
                </div>
              )}
              {image && <p>{image.name}</p>}
            </div>
            <input
              ref={fileInputRef}
              id="image-input"
              type="file"
              accept={imageExtensions.map(ext => '.' + ext).join(',')}
              onChange={(event) => selectImage(event.target.files[0])}
              disabled={loading}
              hidden
            />

            {/* Location Input */}
            <div className="form-group">
              <label className="form-label">Location (Optional)</label>
              <input
                type="text"
                className="form-control"
                placeholder="Enter location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            {/* Weight Input */}
            <div className="form-group">
              <label className="form-label">Weight (kg) (Optional)</label>
              <input
                type="number"
                className="form-control"
                placeholder="Enter weight in kg"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                min="0"
                step="0.1"
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ width: '100%' }}
            >
              {loading ? 'Classifying...' : 'Classify Waste'}
            </button>
          </form>
        </div>

        {/* Results */}
        {result && (
          <div className="card">
            <h3 className="card-title">Classification Result</h3>

            <div className="alert alert-success">
              <CheckCircle size={16} />
              <span>Successfully classified!</span>
            </div>

            {/* Waste Type */}
            <div style={{ marginBottom: '20px' }}>
              <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '5px' }}>WASTE TYPE</p>
              <div style={{
                fontSize: '24px',
                fontWeight: '700',
                color: wasteColors[result.waste_type.toLowerCase()] || '#808080',
                marginBottom: '10px'
              }}>
                {result.waste_type.charAt(0).toUpperCase() + result.waste_type.slice(1)}
              </div>
              <div style={{
                width: '100%',
                height: '8px',
                backgroundColor: '#f3f4f6',
                borderRadius: '4px',
                overflow: 'hidden'
              }}>
                <div style={{
                  width: `${result.confidence * 100}%`,
                  height: '100%',
                  backgroundColor: wasteColors[result.waste_type.toLowerCase()] || '#808080',
                  transition: 'width 0.3s ease'
                }}></div>
              </div>
              <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '5px' }}>
                Confidence: {(result.confidence * 100).toFixed(1)}%
              </p>
            </div>

            {/* Recommendations */}
            {result.recommendations && (
              <div style={{
                backgroundColor: '#f9fafb',
                padding: '15px',
                borderRadius: '6px',
                marginBottom: '15px'
              }}>
                <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '8px' }}>RECOMMENDATIONS</p>
                <p style={{ fontWeight: '600', marginBottom: '8px' }}>
                  Bin Color: <span style={{ color: wasteColors[result.waste_type.toLowerCase()] }}>
                    {result.recommendations.bin_color}
                  </span>
                </p>
                <p style={{ fontSize: '14px', marginBottom: '8px' }}>{result.recommendations.description}</p>
                <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '5px' }}>Items:</p>
                <ul style={{ fontSize: '13px', marginLeft: '20px', color: '#6b7280' }}>
                  {(result.recommendations.items || []).map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
                <p style={{ fontSize: '12px', marginTop: '10px', color: '#6b7280' }}>
                  Disposal: {result.recommendations.disposal}
                </p>
              </div>
            )}

            {/* Classification Details */}
            {result.details && result.details.all_scores && (
              <div style={{
                backgroundColor: '#f9fafb',
                padding: '15px',
                borderRadius: '6px'
              }}>
                <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '10px', fontWeight: '600' }}>ALL SCORES</p>
                {Object.entries(result.details.all_scores).map(([type, score]) => (
                  <div key={type} style={{ marginBottom: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                      <span>{type}</span>
                      <span>{(score * 100).toFixed(1)}%</span>
                    </div>
                    <div style={{
                      width: '100%',
                      height: '4px',
                      backgroundColor: '#e5e7eb',
                      borderRadius: '2px',
                      overflow: 'hidden'
                    }}>
                      <div style={{
                        width: `${score * 100}%`,
                        height: '100%',
                        backgroundColor: wasteColors[type] || '#808080'
                      }}></div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p style={{ fontSize: '12px', color: '#9ca3af', marginTop: '15px', textAlign: 'center' }}>
              Record ID: {result.record_id}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Classifier;
