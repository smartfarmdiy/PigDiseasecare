export enum HealthStatus {
  HEALTHY = 'Healthy',
  ILL = 'Ill',
  UNKNOWN = 'Unknown'
}

export interface DiseaseRegion {
  box_2d: number[]; // [ymin, xmin, ymax, xmax] normalized 0-1000
  polygon?: number[][]; // Array of [y, x] points for precise segmentation mask
  label: string;
}

export interface DiseaseInfo {
  name: string;
  scientificName?: string;
  description: string;
  isSkinDisease: boolean;
  severity: number; // 1 to 5
  symptoms?: string[];
  prevention?: string[];
  treatment?: string[];
  icon?: string;
  synonyms?: string[];
}

export interface DetectionResult {
  id: string;
  timestamp: number;
  status: HealthStatus;
  detectedDiseases: string[];
  detectedRegions?: DiseaseRegion[];
  confidence: number;
  imageUrl?: string;
  fileName?: string;
  aiAnalysis?: string;
  isImportant?: boolean;
  isVerifiedHealthy?: boolean;
}

export interface Stats {
  totalScans: number;
  healthyCount: number;
  illCount: number;
  diseaseDistribution: Record<string, number>;
}