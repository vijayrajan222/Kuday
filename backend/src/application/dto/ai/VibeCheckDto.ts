export interface VibeCheckResultDto {
    overallScore: number;
    compatibilityLevel: "Exceptional" | "Strong" | "Moderate" | "Challenging";
    tagline: string;
    summary: string;
    harmonyPoints: string[];
    frictionRisks: string[];
    recommendedClause?: {
        title: string;
        plainText: string;
    } | undefined;
    lifestyleComparison: Array<{
        category: string;
        viewerValue: string;
        targetValue: string;
        match: boolean;
    }>;
    groundingSources?: Array<{
        slug: string;
        title: string;
        category: string;
        similarity: number;
    }> | undefined;
}
