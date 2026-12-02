export interface VibeCheckComparisonItem {
  category: string;
  viewerValue: string;
  targetValue: string;
  match: boolean;
}

export interface VibeCheckGroundingSource {
  slug: string;
  title: string;
  category: string;
  similarity: number;
}

export interface VibeCheckResult {
  overallScore: number;
  compatibilityLevel: 'Exceptional' | 'Strong' | 'Moderate' | 'Challenging';
  tagline: string;
  summary: string;
  harmonyPoints: string[];
  frictionRisks: string[];
  recommendedClause?: {
    title: string;
    plainText: string;
  };
  lifestyleComparison: VibeCheckComparisonItem[];
  groundingSources?: VibeCheckGroundingSource[];
}
