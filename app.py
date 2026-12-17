
from flask import Flask, request, jsonify
from flask_cors import CORS
from ultralytics import YOLO
from PIL import Image
from pathlib import Path
from io import BytesIO
from datetime import datetime
import sqlite3
import uuid

app = Flask(__name__)
CORS(app)

BASE_DIR = Path(__file__).parent

MODEL_PATH = (
    BASE_DIR / "runs" / "detect" / "runs" /
    "grasserie" / "grasserie_model" / "weights" / "best.pt"
)

DATABASE = BASE_DIR / "detection_history.db"

model = YOLO(str(MODEL_PATH))


def get_db_connection():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    connection = get_db_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS detections (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            detection_id TEXT UNIQUE,
            prediction TEXT NOT NULL,
            confidence REAL NOT NULL,
            image_name TEXT,
            detection_date TEXT NOT NULL
        )
    """)

    connection.commit()
    connection.close()


initialize_database()


@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "Grasserie Disease Detection API is running"
    })


@app.route("/predict", methods=["POST"])
def predict():

    if "image" not in request.files:
        return jsonify({"error": "Please upload an image"}), 400

    file = request.files["image"]

    if file.filename == "":
        return jsonify({"error": "No image selected"}), 400

    try:
        image = Image.open(BytesIO(file.read())).convert("RGB")

        results = model.predict(
            source=image,
            conf=0.25,
            imgsz=640,
            device="cpu",
            verbose=False
        )

        boxes = results[0].boxes

        if boxes is None or len(boxes) == 0:
            return jsonify({
                "success": True,
                "prediction": "No detection",
                "confidence": 0,
                "message": "No silkworm detected clearly. Try another image."
            })

        best_index = int(boxes.conf.argmax())

        confidence = float(boxes.conf[best_index])
        class_id = int(boxes.cls[best_index])
        class_name = model.names[class_id]

        detection_id = str(uuid.uuid4())[:8].upper()
        detection_date = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        connection = get_db_connection()

        connection.execute("""
            INSERT INTO detections (
                detection_id,
                prediction,
                confidence,
                image_name,
                detection_date
            )
            VALUES (?, ?, ?, ?, ?)
        """, (
            detection_id,
            class_name,
            round(confidence * 100, 2),
            file.filename,
            detection_date
        ))

        connection.commit()
        connection.close()

        return jsonify({
            "success": True,
            "detection_id": detection_id,
            "prediction": class_name,
            "confidence": round(confidence * 100, 2),
            "image_name": file.filename,
            "detection_date": detection_date
        })

    except Exception as e:
        return jsonify({
            "error": str(e)
        }), 500


@app.route("/history", methods=["GET"])
def history():

    try:
        connection = get_db_connection()

        records = connection.execute("""
            SELECT * FROM detections
            ORDER BY id DESC
        """).fetchall()

        connection.close()

        return jsonify({
            "success": True,
            "history": [dict(record) for record in records]
        })

    except Exception as e:
        return jsonify({
            "error": str(e)
        }), 500


@app.route("/analytics", methods=["GET"])
def analytics():

    try:
        connection = get_db_connection()

        total = connection.execute("""
            SELECT COUNT(*) FROM detections
        """).fetchone()[0]

        healthy = connection.execute("""
            SELECT COUNT(*) FROM detections
            WHERE prediction = 'Healthy'
        """).fetchone()[0]

        grasserie = connection.execute("""
            SELECT COUNT(*) FROM detections
            WHERE prediction = 'Grasserie'
        """).fetchone()[0]

        daily = connection.execute("""
            SELECT
                DATE(detection_date) AS date,
                COUNT(*) AS total,
                SUM(CASE WHEN prediction = 'Healthy' THEN 1 ELSE 0 END) AS healthy,
                SUM(CASE WHEN prediction = 'Grasserie' THEN 1 ELSE 0 END) AS grasserie
            FROM detections
            GROUP BY DATE(detection_date)
            ORDER BY date ASC
        """).fetchall()

        connection.close()

        return jsonify({
            "success": True,
            "total": total,
            "healthy": healthy,
            "grasserie": grasserie,
            "daily": [dict(record) for record in daily]
        })

    except Exception as e:
        return jsonify({
            "error": str(e)
        }), 500


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=5000,
        debug=True
    )
