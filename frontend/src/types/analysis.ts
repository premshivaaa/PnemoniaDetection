export interface DamageBreakdown {
  healthy_tissue: number;
  mild_damage: number;
  moderate_damage: number;
  severe_damage: number;
}

export interface AnalysisImages {
  original_base64: string;
  heatmap_base64: string;
  overlay_base64: string;
}

export interface LungLobeSurface {
  x: number[][];
  y: number[][];
  z: number[][];
  intensity: number[][];
}

export interface AirwaySurface {
  x: number[][];
  y: number[][];
  z: number[][];
}

export interface LungHotspots {
  x: number[];
  y: number[];
  z: number[];
  intensity: number[];
}

export interface Lung3DPayload {
  right_lung: LungLobeSurface;
  left_lung: LungLobeSurface;
  airways?: {
    trachea: AirwaySurface;
    bronchus_right: AirwaySurface;
    bronchus_left: AirwaySurface;
  };
  hotspots?: LungHotspots;
}

export interface RecommendationItem {
  priority: string;
  title: string;
  detail: string;
}

export interface DicomMetadata {
  Modality: string | null;
  BodyPartExamined: string | null;
  ViewPosition: string | null;
  Rows: number | null;
  Columns: number | null;
  PhotometricInterpretation: string | null;
}

export interface AnalysisResponse {
  analysis_id: string;
  prediction: "NORMAL" | "PNEUMONIA";
  confidence: number;
  severity: "Normal" | "Mild" | "Moderate" | "Severe" | string;
  inference_time_sec: number;
  damage_breakdown: DamageBreakdown;
  images: AnalysisImages;
  lung_3d: Lung3DPayload;
  recommendations: RecommendationItem[];
  dicom_metadata: DicomMetadata | null;
  demo_mode: boolean;
}

export interface HealthResponse {
  status: string;
  device: string;
  weights_loaded: boolean;
  demo_mode: boolean;
}

export interface MetricsResponse {
  metrics_available: boolean;
  demo_mode: boolean;
  metrics: {
    accuracy: number | null;
    precision: number | null;
    recall: number | null;
    f1_score: number | null;
    best_val_accuracy?: number;
    epochs?: number;
    target_benchmarks?: {
      accuracy: number;
      precision: number;
      recall: number;
      f1_score: number;
    };
  };
  training_history_base64: string | null;
  architecture: {
    backbone: string;
    classifier: string;
    optimizer: string;
    loss: string;
    scheduler: string;
  };
}
