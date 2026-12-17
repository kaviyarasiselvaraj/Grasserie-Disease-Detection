
const API_URL = `http://${window.location.hostname}:5000`;

const camera = document.getElementById("camera");
const canvas = document.getElementById("canvas");
const placeholder = document.getElementById("cameraPlaceholder");

const startButton = document.getElementById("startCamera");
const captureButton = document.getElementById("captureImage");
const stopButton = document.getElementById("stopCamera");
const uploadButton = document.getElementById("uploadButton");
const fileInput = document.getElementById("fileInput");
const analyzeButton = document.getElementById("analyzeButton");

const preview = document.getElementById("capturedPreview");

let cameraStream = null;
let capturedBlob = null;
let capturedFileName = "silkworm.jpg";
let previewURL = null;

let detectionChart = null;
let dailyChart = null;

function getElement(id) {
    return document.getElementById(id);
}

function updateText(id, value) {
    const element = getElement(id);
    if (element) element.textContent = value;
}

// IMAGE PREVIEW

function showPreview(blob, message, fileName = "silkworm.jpg") {
    if (!blob || !blob.type.startsWith("image/")) {
        alert("Please select a valid image.");
        return;
    }

    capturedBlob = blob;
    capturedFileName = fileName;

    if (previewURL) {
        URL.revokeObjectURL(previewURL);
    }

    previewURL = URL.createObjectURL(blob);

    preview.src = previewURL;
    preview.hidden = false;

    updateText("previewMessage", message);
    analyzeButton.disabled = false;

    const resultContent = getElement("resultContent");
    const resultPlaceholder = getElement("resultPlaceholder");

    if (resultContent) resultContent.hidden = true;

    if (resultPlaceholder) {
        resultPlaceholder.hidden = false;

        const heading = resultPlaceholder.querySelector("h3");
        const paragraph = resultPlaceholder.querySelector("p");

        if (heading) heading.textContent = "Awaiting Analysis";

        if (paragraph) {
            paragraph.textContent =
                "Capture or upload an image to view the prediction.";
        }
    }
}

// START CAMERA

async function startCamera() {
    try {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("Camera requires localhost or a secure connection.");
        }

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: "user",
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        });

        camera.srcObject = cameraStream;
        await camera.play();

        camera.style.display = "block";
        placeholder.style.display = "none";

        const overlay = document.querySelector(".camera-overlay");
        if (overlay) overlay.style.display = "block";

        startButton.disabled = true;
        captureButton.disabled = false;
        stopButton.disabled = false;

        updateText("systemStatus", "Camera connected");

    } catch (error) {
        alert("Unable to access laptop camera: " + error.message);
        console.error(error);
    }
}

// STOP CAMERA

function stopCamera() {
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    camera.srcObject = null;
    camera.style.display = "none";
    placeholder.style.display = "block";

    const overlay = document.querySelector(".camera-overlay");
    if (overlay) overlay.style.display = "none";

    startButton.disabled = false;
    captureButton.disabled = true;
    stopButton.disabled = true;

    updateText("systemStatus", "Camera stopped");
}

// CAPTURE IMAGE

function captureImage() {
    if (!cameraStream) {
        alert("Please start the camera first.");
        return;
    }

    const width = camera.videoWidth;
    const height = camera.videoHeight;

    if (!width || !height) {
        alert("Camera is not ready. Try again.");
        return;
    }

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    context.drawImage(camera, 0, 0, width, height);

    canvas.toBlob(blob => {
        if (!blob) {
            alert("Unable to capture image.");
            return;
        }

        showPreview(blob, "Camera image captured successfully.");
    }, "image/jpeg", 0.95);
}

// UPLOAD IMAGE

uploadButton.addEventListener("click", () => {
    fileInput.click();
});

fileInput.addEventListener("change", event => {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("Please select an image file.");
        fileInput.value = "";
        return;
    }

    showPreview(file, "Uploaded image ready for analysis.", file.name);
    fileInput.value = "";
});

// ANALYZE IMAGE

async function analyzeImage() {
    if (!capturedBlob) {
        alert("Please capture or upload an image first.");
        return;
    }

    analyzeButton.disabled = true;
    analyzeButton.textContent = "Analyzing...";

    const formData = new FormData();
    formData.append("image", capturedBlob, capturedFileName);

    try {
        const response = await fetch(`${API_URL}/predict`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Prediction failed.");
        }

        if (!data.success) {
            throw new Error(data.message || "Unable to analyze image.");
        }

        if (data.prediction === "No detection") {
            showNoDetection(data.message);
            return;
        }

        showResult(data);

        // Refresh history and analytics after successful prediction
        await Promise.all([
            loadHistory(),
            loadAnalytics()
        ]);

    } catch (error) {
        alert("Backend connection error: " + error.message);
        console.error(error);

    } finally {
        analyzeButton.disabled = false;
        analyzeButton.textContent = "✧  Analyze Silkworm";
    }
}

// NO DETECTION

function showNoDetection(message) {
    const resultContent = getElement("resultContent");
    const resultPlaceholder = getElement("resultPlaceholder");

    if (resultContent) resultContent.hidden = true;

    if (resultPlaceholder) {
        resultPlaceholder.hidden = false;

        const heading = resultPlaceholder.querySelector("h3");
        const paragraph = resultPlaceholder.querySelector("p");

        if (heading) heading.textContent = "No Silkworm Detected";

        if (paragraph) {
            paragraph.textContent =
                message || "Please try another clear image.";
        }
    }

    updateText("systemStatus", "No detection");
}

// DISPLAY PREDICTION

function showResult(data) {
    const prediction = data.prediction;
    const confidence = Number(data.confidence);

    const resultPlaceholder = getElement("resultPlaceholder");
    const resultContent = getElement("resultContent");

    const status = getElement("predictionStatus");
    const predictionText = getElement("predictionText");
    const predictionIcon = getElement("predictionIcon");

    const confidenceText = getElement("confidenceText");
    const confidenceBar = getElement("confidenceBar");
    const resultMessage = getElement("resultMessage");

    if (
        !resultPlaceholder ||
        !resultContent ||
        !status ||
        !predictionText ||
        !predictionIcon ||
        !confidenceText ||
        !confidenceBar ||
        !resultMessage
    ) {
        alert("Result display elements are missing. Check index.html.");
        return;
    }

    resultPlaceholder.hidden = true;
    resultContent.hidden = false;

    predictionText.textContent = prediction;
    confidenceText.textContent = confidence + "%";

    confidenceBar.style.width =
        Math.max(0, Math.min(100, confidence)) + "%";

    if (prediction.toLowerCase() === "healthy") {
        status.style.background = "rgba(145,223,82,.09)";
        predictionText.style.color = "#9bea36";
        predictionIcon.textContent = "✓";

        resultMessage.textContent =
            "The model classified this image as Healthy. Continue regular observation.";

    } else if (prediction.toLowerCase() === "grasserie") {
        status.style.background = "rgba(243,199,90,.09)";
        predictionText.style.color = "#f3c75a";
        predictionIcon.textContent = "⚠";

        resultMessage.textContent =
            "The model detected Grasserie-like signs. Seek confirmation from a sericulture expert.";

    } else {
        resultMessage.textContent =
            "Unexpected prediction: " + prediction;
    }

    updateText("systemStatus", "Analysis completed");

    const resultsSection = getElement("results");

    if (resultsSection) {
        resultsSection.scrollIntoView({
            behavior: "smooth",
            block: "nearest"
        });
    }
}

// LOAD DETECTION HISTORY

async function loadHistory() {
    const tableBody = getElement("historyTableBody");
    if (!tableBody) return;

    try {
        const response = await fetch(`${API_URL}/history`);
        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error("Unable to load detection history.");
        }

        tableBody.innerHTML = "";

        if (!data.history || data.history.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5">No detection history available yet.</td>
                </tr>
            `;
            return;
        }

        data.history.forEach(record => {
            const row = document.createElement("tr");

            const values = [
                record.detection_id,
                record.image_name,
                record.prediction,
                `${record.confidence}%`,
                record.detection_date
            ];

            values.forEach((value, index) => {
                const cell = document.createElement("td");
                cell.textContent = value ?? "-";

                if (index === 2) {
                    cell.className =
                        String(value).toLowerCase() === "healthy"
                            ? "healthy-result"
                            : "grasserie-result";
                }

                row.appendChild(cell);
            });

            tableBody.appendChild(row);
        });

    } catch (error) {
        console.error("History error:", error);
        tableBody.innerHTML = `
            <tr>
                <td colspan="5">Unable to load detection history.</td>
            </tr>
        `;
    }
}

// LOAD ANALYTICS

async function loadAnalytics() {
    try {
        const response = await fetch(`${API_URL}/analytics`);
        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error("Unable to load analytics.");
        }

        updateText("analyticsTotal", data.total);
        updateText("analyticsHealthy", data.healthy);
        updateText("analyticsGrasserie", data.grasserie);

        // Keep the dashboard summary cards synchronized
        updateText("totalDetections", data.total);
        updateText("healthyCount", data.healthy);
        updateText("grasserieCount", data.grasserie);

        createDetectionChart(data);
        createDailyChart(data.daily || []);

    } catch (error) {
        console.error("Analytics error:", error);
    }
}

// HEALTHY VS GRASSERIE BAR CHART

function createDetectionChart(data) {
    const canvasElement = getElement("detectionChart");

    if (!canvasElement || typeof Chart === "undefined") return;

    if (detectionChart) {
        detectionChart.destroy();
    }

    detectionChart = new Chart(canvasElement, {
        type: "bar",
        data: {
            labels: ["Healthy", "Grasserie"],
            datasets: [{
                label: "Total Detections",
                data: [data.healthy, data.grasserie],
                backgroundColor: ["#9bea36", "#f3c75a"],
                borderRadius: 8,
                barThickness: 55
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: "#f1f7ed"
                    }
                }
            },
            scales: {
                x: {
                    ticks: { color: "#f1f7ed" },
                    grid: { display: false }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: "#f1f7ed",
                        precision: 0
                    },
                    grid: {
                        color: "rgba(177,224,161,0.12)"
                    }
                }
            }
        }
    });
}

// DAILY DETECTION CHART

function createDailyChart(dailyData) {
    const canvasElement = getElement("dailyChart");

    if (!canvasElement || typeof Chart === "undefined") return;

    if (dailyChart) {
        dailyChart.destroy();
    }

    dailyChart = new Chart(canvasElement, {
        type: "bar",
        data: {
            labels: dailyData.map(item => item.date),
            datasets: [
                {
                    label: "Healthy",
                    data: dailyData.map(item => item.healthy),
                    backgroundColor: "#9bea36",
                    borderRadius: 5
                },
                {
                    label: "Grasserie",
                    data: dailyData.map(item => item.grasserie),
                    backgroundColor: "#f3c75a",
                    borderRadius: 5
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: "#f1f7ed"
                    }
                }
            },
            scales: {
                x: {
                    stacked: false,
                    ticks: { color: "#f1f7ed" },
                    grid: { display: false }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: "#f1f7ed",
                        precision: 0
                    },
                    grid: {
                        color: "rgba(177,224,161,0.12)"
                    }
                }
            }
        }
    });
}

// BUTTON EVENTS

startButton.addEventListener("click", startCamera);
captureButton.addEventListener("click", captureImage);
stopButton.addEventListener("click", stopCamera);
analyzeButton.addEventListener("click", analyzeImage);

// INITIAL LOAD

loadHistory();
loadAnalytics();

// RELEASE CAMERA WHEN PAGE CLOSES

window.addEventListener("beforeunload", () => {
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
    }

    if (previewURL) {
        URL.revokeObjectURL(previewURL);
    }
});
