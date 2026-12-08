# PulmoVision AI — Pneumonia Detection & 3D Grad-CAM

A full-stack clinical decision-support web application and deep learning pipeline for **AI-Powered X-Ray Visualization and Damage Detection for Pneumonia**, featuring:

- **DenseNet-121 Transfer Learning** (`1024 -> 512 -> 2`) on PyTorch CPU/GPU
- **Native DICOM (`.dcm`) Support** via `pydicom` (RescaleSlope/Intercept, `MONOCHROME1` inversion, VOI LUT / percentile windowing, de-identified technical metadata)
- **Grad-CAM Explainability** hooking the final convolutional block with green-to-red impact colormaps, live opacity blending, and lung ROI tissue damage breakdown
- **Interactive 3D Dual-Lung Surface Viewer** built with `react-plotly.js` (`plotly.js-dist-min`, `ssr: false`)
- **Downloadable PDF Medical Reports** generated via ReportLab
- **Monorepo Deployment**: `frontend/` on Vercel + `backend/` via Docker

> **Clinical Disclaimer:** This software is a decision-support & screening tool only and is not a replacement for licensed medical professionals.

---

## Repository Structure

```
.
├── backend/
│   ├── app/
│   │   ├── main.py             # FastAPI server (/health, /api/analyze, /api/report, /api/metrics)
│   │   ├── model.py            # DenseNet-121 architecture & CPU loader (supports MODEL_URL)
│   │   ├── dataset.py          # Kaggle Chest X-Ray dataset & preprocessing pipeline
│   │   ├── dicom_utils.py      # Native .dcm parser & safe metadata extractor
│   │   ├── gradcam.py          # Grad-CAM engine & tissue damage breakdown
│   │   ├── lung_3d.py          # Parametric 3D dual-lung surface generator
│   │   ├── recommendations.py  # Rule-based screening recommendations
│   │   └── report.py           # PDF medical report generator
│   ├── models/                 # Trained weights (densenet121_pneumonia.pth), metrics.json, training_history.png
│   ├── train.py                # End-to-end training & test evaluation script
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── public/samples/         # Quick-test sample chest X-ray PNGs
│   ├── src/
│   │   ├── app/                # Next.js App Router (/ and /metrics)
│   │   ├── components/         # UploadPanel, DiagnosticCards, GradCamViewer, SeverityBreakdown, Lung3DViewer, RecommendationsCard
│   │   ├── lib/api.ts          # Typed API client using NEXT_PUBLIC_API_URL
│   │   └── types/analysis.ts
│   ├── vercel.json
│   └── Dockerfile
└── docker-compose.yml
```

---

## 1. Training the Model (Kaggle Chest X-Ray Dataset)

Dataset URL: https://www.kaggle.com/datasets/paultimothymooney/chest-xray-pneumonia

1. Extract the dataset to `backend/data/chest_xray/` with structure:
   `backend/data/chest_xray/{train,val,test}/{NORMAL,PNEUMONIA}/`
2. Run training:
   ```bash
   cd backend
   python train.py --data-dir ./data/chest_xray --epochs 10 --batch-size 32
   ```
   This saves:
   - `backend/models/densenet121_pneumonia.pth`
   - `backend/models/metrics.json`
   - `backend/models/training_history.png`

> If `densenet121_pneumonia.pth` is not present, the backend cleanly starts in **Demo Mode** (`demo_mode: true`) using ImageNet-initialized weights so you can test the full pipeline immediately.

---

## 2. Local Development

### Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend (Next.js)
```bash
cd frontend
npm install
# Optional: set NEXT_PUBLIC_API_URL=http://localhost:8000 in .env.local
npm run dev
```
Open http://localhost:3000.

---

## 3. Full-Stack Local Docker

Run both `backend` (port `8000`) and `frontend` (port `3000`) together with one command:

```bash
docker compose up --build
```

---

## 4. Production Deployment (GitHub -> Vercel + Docker Backend)

1. **Push the monorepo to GitHub.**
2. **Deploy Backend (Docker)** from the same GitHub repository on **Render**, **Railway**, **Google Cloud Run**, or **Hugging Face Spaces (Docker)**:
   - Point the service to `backend/Dockerfile`.
   - Set environment variable `ALLOWED_ORIGINS=https://<your-app>.vercel.app`.
   - Optionally set `MODEL_URL=https://<your-storage>/densenet121_pneumonia.pth` to auto-download trained weights at startup.
3. **Deploy Frontend on Vercel**:
   - Import the GitHub repository in Vercel.
   - Set **Root Directory** to `frontend`.
   - Add environment variable: `NEXT_PUBLIC_API_URL=https://<your-backend-url>`.
   - Click **Deploy**. Every `git push` to `main` automatically triggers a new Vercel deployment.
