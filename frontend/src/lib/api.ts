import type {
  AnalysisResponse,
  HealthResponse,
  MetricsResponse,
} from "@/types/analysis";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:8000";

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE_URL}/health`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Health check failed (${res.status})`);
  }
  return res.json();
}

export async function analyzeXray(
  file: File,
  opacity: number = 0.45
): Promise<AnalysisResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("opacity", opacity.toString());

  const res = await fetch(`${API_BASE_URL}/api/analyze`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    let message = `Analysis failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        message = errBody.detail;
      }
    } catch {
      // ignore JSON parse failure
    }
    throw new Error(message);
  }

  return res.json();
}

export async function downloadPdfReport(
  analysis: AnalysisResponse
): Promise<Blob> {
  const res = await fetch(`${API_BASE_URL}/api/report`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(analysis),
  });

  if (!res.ok) {
    throw new Error(`Failed to generate PDF report (${res.status})`);
  }

  return res.blob();
}

export async function fetchMetrics(): Promise<MetricsResponse> {
  const res = await fetch(`${API_BASE_URL}/api/metrics`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Failed to load model metrics (${res.status})`);
  }
  return res.json();
}
