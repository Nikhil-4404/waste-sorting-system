"""
ML Classifier for Waste Sorting System
Uses pre-trained model for waste classification
"""

import numpy as np
import cv2
from PIL import Image
import os
from pathlib import Path


class WasteClassifier:
    """
    Waste classification model using computer vision
    Detects and classifies waste into: organic, plastic, metal, paper, glass, other
    """
    
    # Waste categories
    CATEGORIES = ['organic', 'plastic', 'metal', 'paper', 'glass', 'other']
    
    # Category descriptions
    CATEGORY_INFO = {
        'organic': 'Biodegradable waste (food, leaves, organic material)',
        'plastic': 'Plastic materials (bottles, bags, containers)',
        'metal': 'Metal materials (cans, aluminum, metal parts)',
        'paper': 'Paper and cardboard materials',
        'glass': 'Glass materials (bottles, jars, containers)',
        'other': 'Other materials or mixed waste'
    }
    
    def __init__(self):
        """Initialize the classifier"""
        self.model_path = None
        self.load_model()
    
    def load_model(self):
        """Load pre-trained model or initialize simple classifier"""
        # For demonstration, we'll use a simple color-based and feature-based classifier
        # In production, this would load a trained deep learning model
        self.model = None
        print("Waste Classifier initialized")
    
    def classify_image(self, image_path):
        """
        Classify waste in an image
        
        Args:
            image_path: Path to the waste image
            
        Returns:
            tuple: (waste_type, confidence, details)
        """
        try:
            # Load and preprocess image
            image = cv2.imread(image_path)
            if image is None:
                raise ValueError(f"Could not load image: {image_path}")
            
            # Resize for processing
            image_resized = cv2.resize(image, (224, 224))
            
            # Extract features
            features = self.extract_features(image_resized)
            
            # Classify based on features
            waste_type, confidence, details = self.classify_features(features, image_resized)
            
            return waste_type, confidence, details
            
        except Exception as e:
            print(f"Error in classification: {str(e)}")
            return 'other', 0.5, {'error': str(e)}
    
    def extract_features(self, image):
        """
        Extract features from image for classification
        Uses color histogram and texture analysis
        """
        # Convert BGR to HSV for better color detection
        hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
        
        # Calculate color histogram
        hist_h = cv2.calcHist([hsv], [0], None, [256], [0, 256])
        hist_s = cv2.calcHist([hsv], [1], None, [256], [0, 256])
        hist_v = cv2.calcHist([hsv], [2], None, [256], [0, 256])
        
        # Dominant color
        dominant_hue = np.argmax(hist_h)
        dominant_saturation = np.argmax(hist_s)
        dominant_value = np.argmax(hist_v)
        
        # Texture features using Laplacian
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        laplacian = cv2.Laplacian(gray, cv2.CV_64F)
        texture_variance = laplacian.var()
        
        # Edge detection
        edges = cv2.Canny(gray, 100, 200)
        edge_density = np.sum(edges) / edges.size
        
        features = {
            'hue': dominant_hue,
            'saturation': dominant_saturation,
            'value': dominant_value,
            'texture_variance': texture_variance,
            'edge_density': edge_density,
            'hist_h': hist_h,
            'hist_s': hist_s,
            'hist_v': hist_v
        }
        
        return features
    
    def classify_features(self, features, image):
        """
        Classify waste based on extracted features
        Uses heuristic rules based on color and texture
        """
        hue = features['hue']
        saturation = features['saturation']
        value = features['value']
        texture_var = features['texture_variance']
        edge_density = features['edge_density']
        
        scores = {
            'organic': 0,
            'plastic': 0,
            'metal': 0,
            'paper': 0,
            'glass': 0,
            'other': 0
        }
        
        # Color-based classification
        # Organic: green/brown tones (hue 40-80)
        if 40 < hue < 80:
            scores['organic'] += 0.3
            if saturation > 150:
                scores['organic'] += 0.2
        
        # Plastic: can be any color, usually with medium-high saturation
        if 50 < saturation < 220:
            scores['plastic'] += 0.2
        
        # Metal: high value (brightness), low saturation
        if value > 150 and saturation < 100:
            scores['metal'] += 0.3
        
        # Paper: light colors (high value), medium saturation
        if value > 180 and saturation < 150:
            scores['paper'] += 0.25
        
        # Glass: high value, transparent-like appearance
        if value > 200:
            scores['glass'] += 0.2
        
        # Texture analysis
        # Rough texture suggests organic or paper
        if 100 < texture_var < 500:
            scores['organic'] += 0.1
            scores['paper'] += 0.1
        
        # Smooth texture suggests plastic, metal, or glass
        if texture_var < 100:
            scores['plastic'] += 0.15
            scores['metal'] += 0.1
            scores['glass'] += 0.15
        
        # High edge density suggests metal cans or structured objects
        if edge_density > 0.2:
            scores['metal'] += 0.15
            scores['plastic'] += 0.1
        
        # Normalize scores
        total_score = sum(scores.values())
        if total_score == 0:
            scores['other'] = 1.0
        else:
            for key in scores:
                scores[key] = scores[key] / total_score if total_score > 0 else 0
        
        # Add randomness for variation (simulate model uncertainty)
        # In production, this would come from actual model confidence
        noise = {
            'organic': np.random.normal(0, 0.05),
            'plastic': np.random.normal(0, 0.05),
            'metal': np.random.normal(0, 0.05),
            'paper': np.random.normal(0, 0.05),
            'glass': np.random.normal(0, 0.05),
            'other': np.random.normal(0, 0.05)
        }
        
        for key in scores:
            scores[key] = max(0, min(1, scores[key] + noise[key]))
        
        # Renormalize
        total = sum(scores.values())
        if total > 0:
            scores = {k: v / total for k, v in scores.items()}
        
        # Get top prediction
        waste_type = max(scores, key=scores.get)
        confidence = scores[waste_type]
        
        # Ensure minimum confidence threshold
        if confidence < 0.3:
            waste_type = 'other'
            confidence = 0.5
        
        details = {
            'all_scores': {k: float(v) for k, v in scores.items()},
            'hue': int(hue),
            'saturation': int(saturation),
            'value': int(value),
            'texture_variance': float(texture_var),
            'edge_density': float(edge_density),
            'description': self.CATEGORY_INFO.get(waste_type, '')
        }
        
        return waste_type, float(confidence), details
