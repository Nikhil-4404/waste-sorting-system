"""
Smart Waste Sorting System - Backend API
Flask-based REST API for waste classification and tracking
"""

import os
import json
from datetime import datetime
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from werkzeug.utils import secure_filename
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize Flask app
app = Flask(__name__)
CORS(app)

# Configuration
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///waste_sorting.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size
app.config['UPLOAD_FOLDER'] = 'uploads'

# Create upload folder if it doesn't exist
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Initialize database
db = SQLAlchemy(app)

# Database Models
class WasteRecord(db.Model):
    """Model for storing waste classification records"""
    id = db.Column(db.Integer, primary_key=True)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    waste_type = db.Column(db.String(50), nullable=False)
    confidence = db.Column(db.Float, nullable=False)
    image_path = db.Column(db.String(200))
    location = db.Column(db.String(100))
    weight = db.Column(db.Float)
    status = db.Column(db.String(20), default='pending')  # pending, processed, sorted
    
    def to_dict(self):
        return {
            'id': self.id,
            'timestamp': self.timestamp.isoformat(),
            'waste_type': self.waste_type,
            'confidence': self.confidence,
            'image_path': self.image_path,
            'location': self.location,
            'weight': self.weight,
            'status': self.status
        }


class WasteCategory(db.Model):
    """Model for waste categories"""
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), unique=True, nullable=False)
    description = db.Column(db.String(200))
    color = db.Column(db.String(7))  # Hex color code
    bin_capacity = db.Column(db.Float)  # in kg
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'color': self.color,
            'bin_capacity': self.bin_capacity
        }


class SystemStats(db.Model):
    """Model for system statistics"""
    id = db.Column(db.Integer, primary_key=True)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    total_waste_processed = db.Column(db.Float)
    organic_count = db.Column(db.Integer, default=0)
    plastic_count = db.Column(db.Integer, default=0)
    metal_count = db.Column(db.Integer, default=0)
    paper_count = db.Column(db.Integer, default=0)
    glass_count = db.Column(db.Integer, default=0)
    other_count = db.Column(db.Integer, default=0)
    
    def to_dict(self):
        return {
            'id': self.id,
            'timestamp': self.timestamp.isoformat(),
            'total_waste_processed': self.total_waste_processed,
            'organic_count': self.organic_count,
            'plastic_count': self.plastic_count,
            'metal_count': self.metal_count,
            'paper_count': self.paper_count,
            'glass_count': self.glass_count,
            'other_count': self.other_count
        }


# Import ML model
from ml_model.classifier import WasteClassifier

# Initialize classifier
classifier = WasteClassifier()


# Routes
@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.utcnow().isoformat(),
        'service': 'Smart Waste Sorting System'
    }), 200


@app.route('/api/classify', methods=['POST'])
def classify_waste():
    """
    Classify waste from uploaded image
    Returns: waste type, confidence, and recommendations
    """
    try:
        if 'image' not in request.files:
            return jsonify({'error': 'No image provided'}), 400
        
        image_file = request.files['image']
        if image_file.filename == '':
            return jsonify({'error': 'No image selected'}), 400
        
        # Save uploaded image
        filename = secure_filename(image_file.filename)
        timestamp = datetime.utcnow().strftime('%Y%m%d_%H%M%S_')
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], timestamp + filename)
        image_file.save(filepath)
        
        # Classify waste
        waste_type, confidence, details = classifier.classify_image(filepath)
        
        # Store record in database
        location = request.form.get('location', 'Unknown')
        weight = request.form.get('weight', type=float)
        
        record = WasteRecord(
            waste_type=waste_type,
            confidence=float(confidence),
            image_path=filepath,
            location=location,
            weight=weight,
            status='pending'
        )
        db.session.add(record)
        db.session.commit()
        
        # Update statistics
        update_statistics(waste_type)
        
        response = {
            'record_id': record.id,
            'waste_type': waste_type,
            'confidence': float(confidence),
            'details': details,
            'recommendations': get_sorting_recommendations(waste_type),
            'timestamp': record.timestamp.isoformat()
        }
        
        logger.info(f"Classified waste: {waste_type} (confidence: {confidence})")
        return jsonify(response), 200
        
    except Exception as e:
        logger.error(f"Classification error: {str(e)}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/records', methods=['GET'])
def get_records():
    """Get all waste records with pagination"""
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 20, type=int)
        
        records = WasteRecord.query.paginate(page=page, per_page=per_page)
        
        return jsonify({
            'total': records.total,
            'pages': records.pages,
            'current_page': page,
            'records': [r.to_dict() for r in records.items]
        }), 200
    except Exception as e:
        logger.error(f"Error fetching records: {str(e)}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/records/<int:record_id>', methods=['GET'])
def get_record(record_id):
    """Get specific waste record"""
    try:
        record = WasteRecord.query.get_or_404(record_id)
        return jsonify(record.to_dict()), 200
    except Exception as e:
        return jsonify({'error': 'Record not found'}), 404


@app.route('/api/records/<int:record_id>/status', methods=['PUT'])
def update_record_status(record_id):
    """Update waste record status"""
    try:
        record = WasteRecord.query.get_or_404(record_id)
        data = request.get_json()
        
        if 'status' in data:
            record.status = data['status']
            db.session.commit()
        
        return jsonify(record.to_dict()), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/categories', methods=['GET'])
def get_categories():
    """Get all waste categories"""
    try:
        categories = WasteCategory.query.all()
        return jsonify([c.to_dict() for c in categories]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/categories', methods=['POST'])
def create_category():
    """Create new waste category"""
    try:
        data = request.get_json()
        
        category = WasteCategory(
            name=data['name'],
            description=data.get('description'),
            color=data.get('color', '#808080'),
            bin_capacity=data.get('bin_capacity')
        )
        
        db.session.add(category)
        db.session.commit()
        
        return jsonify(category.to_dict()), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/statistics', methods=['GET'])
def get_statistics():
    """Get system statistics"""
    try:
        stats = SystemStats.query.order_by(SystemStats.timestamp.desc()).first()
        
        if not stats:
            return jsonify({'error': 'No statistics available'}), 404
        
        return jsonify(stats.to_dict()), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/statistics/history', methods=['GET'])
def get_statistics_history():
    """Get statistics history"""
    try:
        days = request.args.get('days', 7, type=int)
        stats = SystemStats.query.order_by(SystemStats.timestamp.desc()).limit(days).all()
        
        return jsonify([s.to_dict() for s in reversed(stats)]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/waste-by-type', methods=['GET'])
def get_waste_by_type():
    """Get waste count by type"""
    try:
        results = db.session.query(
            WasteRecord.waste_type,
            db.func.count(WasteRecord.id).label('count')
        ).group_by(WasteRecord.waste_type).all()
        
        return jsonify({
            'data': [{'type': r[0], 'count': r[1]} for r in results]
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# Helper functions
def get_sorting_recommendations(waste_type):
    """Get sorting recommendations based on waste type"""
    recommendations = {
        'organic': {
            'bin_color': 'Green',
            'description': 'Biodegradable waste',
            'items': ['Food waste', 'Leaves', 'Paper napkins'],
            'disposal': 'Composting facility'
        },
        'plastic': {
            'bin_color': 'Yellow',
            'description': 'Plastic materials',
            'items': ['Bottles', 'Bags', 'Containers'],
            'disposal': 'Recycling facility'
        },
        'metal': {
            'bin_color': 'Orange',
            'description': 'Metal materials',
            'items': ['Cans', 'Aluminum foil', 'Metal parts'],
            'disposal': 'Metal recycling facility'
        },
        'paper': {
            'bin_color': 'Blue',
            'description': 'Paper and cardboard',
            'items': ['Newspapers', 'Cardboard', 'Magazines'],
            'disposal': 'Paper recycling facility'
        },
        'glass': {
            'bin_color': 'Clear',
            'description': 'Glass materials',
            'items': ['Bottles', 'Jars', 'Glass containers'],
            'disposal': 'Glass recycling facility'
        },
        'other': {
            'bin_color': 'Gray',
            'description': 'Mixed waste',
            'items': ['Mixed materials'],
            'disposal': 'General waste disposal'
        }
    }
    return recommendations.get(waste_type.lower(), recommendations['other'])


def update_statistics(waste_type):
    """Update system statistics"""
    stats = SystemStats.query.order_by(SystemStats.timestamp.desc()).first()
    
    if not stats:
        stats = SystemStats()
    
    # Update counts based on waste type
    waste_type_lower = waste_type.lower()
    if waste_type_lower == 'organic':
        stats.organic_count += 1
    elif waste_type_lower == 'plastic':
        stats.plastic_count += 1
    elif waste_type_lower == 'metal':
        stats.metal_count += 1
    elif waste_type_lower == 'paper':
        stats.paper_count += 1
    elif waste_type_lower == 'glass':
        stats.glass_count += 1
    else:
        stats.other_count += 1
    
    stats.total_waste_processed = (
        stats.organic_count + stats.plastic_count + stats.metal_count +
        stats.paper_count + stats.glass_count + stats.other_count
    )
    
    db.session.add(stats)
    db.session.commit()


# Initialize database tables
with app.app_context():
    db.create_all()
    
    # Add default categories if they don't exist
    if WasteCategory.query.count() == 0:
        default_categories = [
            WasteCategory(name='Organic', description='Food and biodegradable waste', color='#228B22', bin_capacity=50),
            WasteCategory(name='Plastic', description='Plastic materials and containers', color='#FFD700', bin_capacity=50),
            WasteCategory(name='Metal', description='Metal and aluminum materials', color='#FFA500', bin_capacity=50),
            WasteCategory(name='Paper', description='Paper and cardboard', color='#4169E1', bin_capacity=50),
            WasteCategory(name='Glass', description='Glass materials', color='#E0FFFF', bin_capacity=50),
            WasteCategory(name='Other', description='Other waste types', color='#808080', bin_capacity=50),
        ]
        db.session.add_all(default_categories)
        db.session.commit()


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
