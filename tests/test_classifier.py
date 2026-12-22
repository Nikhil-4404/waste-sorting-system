import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import cv2
import numpy as np

from ml_model.classifier import WasteClassifier


class ClassifierTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "sample.png"
        self.classifier = WasteClassifier()
        self.green = np.full((224, 224, 3), (0, 255, 0), dtype=np.uint8)

    def test_repeat_predictions(self):
        self.assertTrue(cv2.imwrite(str(self.path), self.green))
        predict = self.classifier.classify_image
        self.assertEqual(predict(str(self.path)), predict(str(self.path)))

    def test_checkerboard_edge_density(self):
        y, x = np.indices((224, 224))
        board = (((x // 8 + y // 8) % 2) * 255).astype(np.uint8)
        image = cv2.cvtColor(board, cv2.COLOR_GRAY2BGR)
        density = self.classifier.extract_features(image)["edge_density"]
        self.assertGreater(density, 0.0)
        self.assertLessEqual(density, 1.0)

    def test_hue_histogram(self):
        self.assertEqual(self.classifier.extract_features(self.green)["hist_h"].shape, (180, 1))

    def test_green_is_organic(self):
        self.assertTrue(cv2.imwrite(str(self.path), self.green))
        label, confidence, details = self.classifier.classify_image(str(self.path))
        scores = details["all_scores"]
        self.assertEqual(label, "organic")
        self.assertEqual(confidence, scores["organic"])
        self.assertEqual(max(scores, key=scores.get), "organic")
        self.assertAlmostEqual(sum(scores.values()), 1.0)

    def test_unicode_filename(self):
        path = self.path.with_name("café_waste.png")
        ok, png = cv2.imencode(".png", self.green)
        self.assertTrue(ok)
        path.write_bytes(png.tobytes())
        label, _, _ = self.classifier.classify_image(str(path))
        self.assertEqual(label, "organic")

    def test_image_limits_reject_before_decode(self):
        self.assertTrue(cv2.imwrite(str(self.path), self.green[:4, :5]))
        for limit, value in (("MAX_IMAGE_PIXELS", 19), ("MAX_IMAGE_DIMENSION", 4)):
            with self.subTest(limit=limit), patch("ml_model.classifier." + limit, value):
                with patch("cv2.imdecode") as decode:
                    with self.assertRaisesRegex(ValueError, "Invalid or unreadable image file"):
                        self.classifier.classify_image(str(self.path))
                    decode.assert_not_called()

    def test_corrupt_image(self):
        self.path.write_bytes(b"not an image")
        with self.assertRaises(ValueError):
            self.classifier.classify_image(str(self.path))

    def test_missing_image(self):
        with self.assertRaises(ValueError):
            self.classifier.classify_image(str(self.path))
