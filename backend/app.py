"""
Smart Waste Sorting System - Backend API
Flask-based REST API for waste classification and tracking
"""

import logging
import math
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from functools import cache
from importlib.util import find_spec
from pathlib import Path
from uuid import uuid4

from dotenv import load_dotenv
from flask import Blueprint, Flask, current_app, jsonify, request
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.exc import IntegrityError
from werkzeug.exceptions import HTTPException
from werkzeug.local import LocalProxy
from werkzeug.utils import secure_filename

BACKEND_DIR = Path(__file__).resolve().parent
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'}
if find_spec('ml_model') is None:
    sys.path.insert(0, str(BACKEND_DIR.parent))

from ml_model.classifier import WasteClassifier

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

db = SQLAlchemy()
api = Blueprint('api', __name__)
classifier = WasteClassifier()


def utc_now():
    """Return naive UTC for SQLite DateTime columns."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


# Database Models
class WasteRecord(db.Model):
    """Model for storing waste classification records"""
    id = db.Column(db.Integer, primary_key=True)
    timestamp = db.Column(db.DateTime, default=utc_now)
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
    timestamp = db.Column(db.DateTime, default=utc_now)
    total_waste_processed = db.Column(db.Float)
    organic_count = db.Column(db.Integer, default=0)
    plastic_count = db.Column(db.Integer, default=0)
    metal_count = db.Column(db.Integer, default=0)
    paper_count = db.Column(db.Integer, default=0)
    glass_count = db.Column(db.Integer, default=0)
    other_count = db.Column(db.Integer, default=0)

    @classmethod
    def empty(cls):
        # SQLAlchemy column defaults only apply when the row is inserted.
        return cls(
            total_waste_processed=0,
            organic_count=0,
            plastic_count=0,
            metal_count=0,
            paper_count=0,
            glass_count=0,
            other_count=0,
        )

    def to_dict(self):
        return {
            'id': self.id,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None,
            'total_waste_processed': int(self.total_waste_processed or 0),
            'organic_count': self.organic_count,
            'plastic_count': self.plastic_count,
            'metal_count': self.metal_count,
            'paper_count': self.paper_count,
            'glass_count': self.glass_count,
            'other_count': self.other_count
        }


# Routes
@api.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'timestamp': utc_now().isoformat(),
        'service': 'Smart Waste Sorting System'
    }), 200


@api.app_errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Resource not found'}), 404


@api.app_errorhandler(405)
def method_not_allowed(error):
    return jsonify({'error': 'Method not allowed'}), 405


@api.app_errorhandler(413)
def upload_too_large(error):
    return jsonify({'error': 'Uploaded file exceeds the 16MB size limit'}), 413


@api.app_errorhandler(Exception)
def internal_error(error):
    if isinstance(error, HTTPException) and error.code != 500:
        return error
    logger.exception("Request failed")
    db.session.rollback()
    return jsonify({'error': 'Internal server error'}), 500


def nonnegative_float(value):
    number = float(value)
    if not math.isfinite(number) or number < 0:
        raise ValueError
    return number


def remove_upload(filepath):
    try:
        os.remove(filepath)
    except FileNotFoundError:
        pass
    except OSError:
        logger.exception("Failed to remove upload %s", filepath)


@api.route('/api/classify', methods=['POST'])
def classify_waste():
    """Classify an upload and persist its record and statistics together."""
    image_file = request.files.get('image')
    if image_file is None:
        return jsonify({'error': 'No image provided'}), 400
    if not image_file.filename:
        return jsonify({'error': 'No image selected'}), 400

    basename = image_file.filename.strip().replace('\\', '/').rsplit('/', 1)[-1]
    stem, _, extension = basename.rpartition('.')
    extension = extension.lower()
    if not stem.strip() or extension not in ALLOWED_EXTENSIONS:
        return jsonify({'error': 'Invalid image extension'}), 400

    location = request.form.get('location', '').strip() or 'Unknown'
    if len(location) > 100:
        return jsonify({'error': 'Location must be at most 100 characters'}), 400
    weight_raw = request.form.get('weight', '').strip()
    try:
        weight = nonnegative_float(weight_raw) if weight_raw else None
    except ValueError:
        return jsonify({'error': 'Weight must be a finite non-negative number'}), 400

    timestamp = utc_now().strftime('%Y%m%d_%H%M%S')
    stem = secure_filename(stem)[:80] or 'upload'
    filename = f'{timestamp}_{uuid4().hex[:8]}_{stem}.{extension}'
    filepath = os.path.join(current_app.config['UPLOAD_FOLDER'], filename)

    # Exclusive creation keeps a name collision from overwriting an earlier upload.
    upload = open(filepath, 'xb')
    try:
        with upload:
            image_file.save(upload)
        try:
            waste_type, confidence, details = classifier.classify_image(filepath)
        except ValueError:
            remove_upload(filepath)
            return jsonify({'error': 'Invalid or unreadable image file'}), 400

        record = WasteRecord(
            waste_type=waste_type,
            confidence=float(confidence),
            image_path=filepath,
            location=location,
            weight=weight,
            status='pending'
        )
        db.session.add(record)
        update_statistics(waste_type, commit=False)
        db.session.flush()
        response = jsonify({
            'record_id': record.id,
            'waste_type': waste_type,
            'confidence': float(confidence),
            'details': details,
            'recommendations': get_sorting_recommendations(waste_type),
            'timestamp': record.timestamp.isoformat()
        })
        db.session.commit()
    except Exception:
        remove_upload(filepath)
        raise  # The app error handler rolls back and logs the failure.

    return response, 200


@api.route('/api/records', methods=['GET'])
def get_records():
    """Filter waste records by type substring and exact status before pagination."""
    try:
        page = max(1, int(request.args.get('page', 1)))
        per_page = min(100, max(1, int(request.args.get('per_page', 20))))
    except ValueError:
        return jsonify({'error': 'page and per_page must be integers'}), 400

    waste_type = request.args.get('waste_type', '').strip().lower()
    status = request.args.get('status', '').strip().lower()
    if len(waste_type) > 50:
        return jsonify({'error': 'waste_type must be at most 50 characters'}), 400
    if status and status not in ('pending', 'processed', 'sorted'):
        return jsonify({'error': 'Invalid status'}), 400

    query = WasteRecord.query
    if waste_type:
        query = query.filter(WasteRecord.waste_type.icontains(waste_type, autoescape=True, escape='\\'))
    if status:
        query = query.filter(db.func.lower(WasteRecord.status) == status)

    records = query.order_by(
        WasteRecord.timestamp.desc(), WasteRecord.id.desc()
    ).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({
        'total': records.total,
        'pages': records.pages,
        'current_page': page,
        'records': [r.to_dict() for r in records.items]
    }), 200


@api.route('/api/records/<int:record_id>', methods=['GET'])
def get_record(record_id):
    """Get specific waste record"""
    record = db.get_or_404(WasteRecord, record_id)
    return jsonify(record.to_dict()), 200


@api.route('/api/records/<int:record_id>/status', methods=['PUT'])
def update_record_status(record_id):
    """Update waste record status"""
    record = db.get_or_404(WasteRecord, record_id)
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or data.get('status') not in ('pending', 'processed', 'sorted'):
        return jsonify({'error': 'Invalid status'}), 400

    record.status = data['status']
    db.session.commit()
    return jsonify(record.to_dict()), 200


@api.route('/api/categories', methods=['GET'])
def get_categories():
    """Get all waste categories"""
    categories = WasteCategory.query.all()
    return jsonify([c.to_dict() for c in categories]), 200


@api.route('/api/categories', methods=['POST'])
def create_category():
    """Create new waste category"""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'Expected a JSON object'}), 400

    name = data.get('name')
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 50:
        return jsonify({'error': 'Name must be 1 to 50 characters'}), 400
    description = data.get('description')
    if description is not None and (not isinstance(description, str) or len(description) > 200):
        return jsonify({'error': 'Description must be a string of at most 200 characters'}), 400
    color = data.get('color', '#808080')
    if not isinstance(color, str) or not re.fullmatch(r'#[0-9a-fA-F]{6}', color):
        return jsonify({'error': 'Color must be a hex value like #808080'}), 400
    capacity = data.get('bin_capacity')
    if capacity is not None:
        if isinstance(capacity, bool) or not isinstance(capacity, (int, float)):
            return jsonify({'error': 'Bin capacity must be a number or null'}), 400
        try:
            capacity = nonnegative_float(capacity)
        except (ValueError, OverflowError):
            return jsonify({'error': 'Bin capacity must be a finite non-negative number'}), 400

    category = WasteCategory(
        name=name.strip(), description=description, color=color, bin_capacity=capacity
    )
    try:
        db.session.add(category)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({'error': 'Category already exists'}), 409
    return jsonify(category.to_dict()), 201


@api.route('/api/statistics', methods=['GET'])
def get_statistics():
    """Get system statistics"""
    stats = latest_statistics() or SystemStats.empty()
    return jsonify(stats.to_dict()), 200


@api.route('/api/statistics/history', methods=['GET'])
def get_statistics_history():
    """Get cumulative statistics for the requested UTC calendar days."""
    try:
        days = min(365, max(1, int(request.args.get('days', 7))))
    except ValueError:
        return jsonify({'error': 'days must be an integer'}), 400

    midnight = utc_now().replace(hour=0, minute=0, second=0, microsecond=0)
    cutoff = midnight - timedelta(days=days - 1)
    stats = SystemStats.query.filter(SystemStats.timestamp >= cutoff).order_by(
        SystemStats.timestamp.asc(), SystemStats.id.asc()
    ).all()
    return jsonify([s.to_dict() for s in stats]), 200


@api.route('/api/waste-by-type', methods=['GET'])
def get_waste_by_type():
    """Get waste count by type"""
    results = db.session.query(
        WasteRecord.waste_type,
        db.func.count(WasteRecord.id).label('count')
    ).group_by(WasteRecord.waste_type).all()

    return jsonify({
        'data': [{'type': r[0], 'count': r[1]} for r in results]
    }), 200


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


def latest_statistics():
    return SystemStats.query.order_by(
        SystemStats.timestamp.desc(), SystemStats.id.desc()
    ).first()


def update_statistics(waste_type, commit=True):
    """Keep one cumulative snapshot per UTC day."""
    latest = latest_statistics()
    now = utc_now()
    if latest and latest.timestamp.date() == now.date():
        stats = latest
    else:
        stats = SystemStats.empty()
        if latest:
            for category in WasteClassifier.CATEGORIES:
                field = f'{category}_count'
                setattr(stats, field, getattr(latest, field) or 0)

    stats.timestamp = now
    category = waste_type.lower()
    if category not in WasteClassifier.CATEGORIES:
        category = 'other'
    field = f'{category}_count'
    setattr(stats, field, (getattr(stats, field) or 0) + 1)
    stats.total_waste_processed = sum(
        int(getattr(stats, f'{category}_count') or 0)
        for category in WasteClassifier.CATEGORIES
    )
    db.session.add(stats)
    if commit:
        db.session.commit()


def init_db(app):
    """Prepare storage only after the app's configuration is final."""
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    with app.app_context():
        db.create_all()
        if WasteCategory.query.count() != 0:
            return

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


def create_app(test_config=None):
    load_dotenv(BACKEND_DIR.parent / '.env')
    app = Flask(__name__, instance_path=str(BACKEND_DIR / 'instance'))
    app.config.from_mapping(
        SQLALCHEMY_DATABASE_URI=os.getenv('DATABASE_URL') or 'sqlite:///waste_sorting.db',
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        UPLOAD_FOLDER=os.getenv('UPLOAD_FOLDER') or str(BACKEND_DIR / 'uploads'),
        MAX_CONTENT_LENGTH=16 * 1024 * 1024,
        CORS_ORIGINS=os.getenv('CORS_ORIGINS', '*'),
    )
    if test_config is not None:
        app.config.update(test_config)

    origins = app.config['CORS_ORIGINS']
    if isinstance(origins, str) and origins != '*':
        app.config['CORS_ORIGINS'] = [s.strip() for s in origins.split(',') if s.strip()]

    CORS(app, resources={r"/api/*": {"origins": app.config['CORS_ORIGINS']}})
    db.init_app(app)
    app.register_blueprint(api)
    init_db(app)
    return app


# Defer the default app's storage setup when callers import the factory for tests.
app = LocalProxy(cache(create_app))


if __name__ == '__main__':
    application = create_app()
    host = os.getenv('HOST', '0.0.0.0')
    port = int(os.getenv('PORT', '5000'))
    debug = os.getenv('FLASK_DEBUG', '').strip().lower() in {'1', 'true', 'yes'}
    application.run(host=host, port=port, debug=debug)
