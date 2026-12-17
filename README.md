
# AI-Based Grasserie Disease Detection in Silkworms

## Project Overview

SilkGuard AI is an AI-based web application that detects Healthy and Grasserie-affected silkworms using YOLOv8.

Users can capture images using a laptop camera or upload images from their computer. The trained model analyzes the image and displays the prediction with its confidence score.

## Features

- Laptop camera image capture
- Image upload
- AI-based Healthy and Grasserie detection
- Prediction confidence display
- Detection history
- Analytics dashboard
- Daily detection statistics

## Technologies Used

- Python
- Flask
- YOLOv8
- OpenCV
- HTML
- CSS
- JavaScript
- SQLite
- Chart.js

## Project Structure

```text
Grasserie-Disease-Detection/
│
├── app.py
├── data.yaml
├── data_filtered.yaml
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
└── README.md
```

## How to Run

### 1. Install Dependencies

```bash
pip install flask flask-cors ultralytics pillow
```

### 2. Add the Trained Model

Place your trained `best.pt` file at:

```text
runs/detect/runs/grasserie/grasserie_model/weights/best.pt
```

### 3. Start Flask Backend

```bash
python app.py
```

### 4. Start Frontend

Open another terminal:

```bash
cd frontend
python -m http.server 5500
```

### 5. Open Website

```text
http://127.0.0.1:5500
```

## Note

The trained model weights and dataset are not included in this repository. Model predictions are intended as decision-support outputs and should be confirmed by an expert.

## Developer

Kaviyarasi Selvaraj
