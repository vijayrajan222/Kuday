import { GoogleGenAI } from "@google/genai";
import type { IVibeCheckService, UserLifestyleProfile } from "@application/interfaces/services/IVibeCheckService";
import type { VibeCheckResultDto } from "@application/dto/ai/VibeCheckDto";

const SYSTEM_INSTRUCTION = `You are an expert residential compatibility psychologist for Kudai, a modern flatmate and roommate platform.
Your task is to analyze two flatmate lifestyle profiles and predict their co-living compatibility.

Guidelines:
1. Objectively evaluate harmony and friction across:
   - Sleep Schedule (e.g. night owl vs early riser)
   - Cleanliness and chore standards
   - Dietary & cooking habits
   - Smoking, drinking, and party preferences
   - Visitor and guest policies
   - Professional focus or study routines from their occupation and bio
2. Score realistic compatibility between 50 and 98 (do not give generic 100).
3. Identify 2-4 tangible "harmonyPoints" (positive lifestyle synergies).
4. Identify 1-3 honest "frictionRisks" (potential friction or adjustment areas).
5. Suggest a constructive "recommendedClause" (plain-English rule or boundary) that would protect their co-living relationship if they sign an agreement.
6. Provide an engaging 3-6 word "tagline" and a warm, constructive 2-3 sentence "summary".

Respond ONLY with valid JSON conforming to:
{
  "overallScore": number,
  "compatibilityLevel": "Exceptional" | "Strong" | "Moderate" | "Challenging",
  "tagline": string,
  "summary": string,
  "harmonyPoints": string[],
  "frictionRisks": string[],
  "recommendedClause": {
    "title": string,
    "plainText": string
  }
}`;

function buildLifestyleComparison(
    viewer: UserLifestyleProfile,
    target: UserLifestyleProfile
): VibeCheckResultDto["lifestyleComparison"] {
    const categories: Array<{
        category: string;
        viewerVal?: string | undefined;
        targetVal?: string | undefined;
    }> = [
        { category: "Sleep Schedule", viewerVal: viewer.sleepSchedule, targetVal: target.sleepSchedule },
        { category: "Dietary Habits", viewerVal: viewer.diet, targetVal: target.diet },
        { category: "Cleanliness", viewerVal: viewer.cleanliness, targetVal: target.cleanliness },
        { category: "Smoking", viewerVal: viewer.smoking, targetVal: target.smoking },
        { category: "Drinking", viewerVal: viewer.drinking, targetVal: target.drinking },
        { category: "Visitor Policy", viewerVal: viewer.visitorPolicy, targetVal: target.visitorPolicy },
    ];

    return categories.map((cat) => {
        const v = (cat.viewerVal || "Flexible").trim();
        const t = (cat.targetVal || "Flexible").trim();
        const isMatch =
            v.toLowerCase() === t.toLowerCase() ||
            v.toLowerCase().includes("flexible") ||
            t.toLowerCase().includes("flexible");

        return {
            category: cat.category,
            viewerValue: v.replace(/_/g, " "),
            targetValue: t.replace(/_/g, " "),
            match: isMatch,
        };
    });
}

function fallbackCompatibilityAnalysis(
    viewer: UserLifestyleProfile,
    target: UserLifestyleProfile,
    baselineScore?: number | undefined
): VibeCheckResultDto {
    const comparison = buildLifestyleComparison(viewer, target);
    const matchedCount = comparison.filter((c) => c.match).length;
    const baseScore = baselineScore !== undefined && baselineScore > 0
        ? baselineScore
        : Math.min(95, Math.max(60, 62 + matchedCount * 6));

    const harmonyPoints: string[] = [];
    const frictionRisks: string[] = [];

    // Sleep
    if (viewer.sleepSchedule && target.sleepSchedule) {
        if (viewer.sleepSchedule.toLowerCase() === target.sleepSchedule.toLowerCase()) {
            harmonyPoints.push(`Synchronized sleep cycles (${viewer.sleepSchedule.replace(/_/g, " ")})`);
        } else {
            frictionRisks.push(`Different sleep routines (${viewer.sleepSchedule} vs ${target.sleepSchedule})`);
        }
    } else {
        harmonyPoints.push("Both have flexible daily schedules");
    }

    // Cleanliness
    if (viewer.cleanliness && target.cleanliness) {
        if (viewer.cleanliness.toLowerCase() === target.cleanliness.toLowerCase()) {
            harmonyPoints.push(`Matching cleanliness standards (${viewer.cleanliness.replace(/_/g, " ")})`);
        } else {
            frictionRisks.push("Differing expectations on daily tidiness and chore routines");
        }
    }

    // Diet
    if (viewer.diet && target.diet) {
        if (viewer.diet.toLowerCase() === target.diet.toLowerCase()) {
            harmonyPoints.push(`Compatible kitchen & meal lifestyle (${viewer.diet.replace(/_/g, " ")})`);
        }
    }

    // Smoking / Drinking
    const isSmokeMatch = (viewer.smoking || "no").toLowerCase() === (target.smoking || "no").toLowerCase();
    if (isSmokeMatch) {
        harmonyPoints.push("Aligned preferences regarding indoor smoking");
    } else {
        frictionRisks.push("Different comfort levels with indoor smoking");
    }

    if (harmonyPoints.length === 0) {
        harmonyPoints.push("Complementary lifestyles with room for shared routine building");
    }
    if (frictionRisks.length === 0) {
        frictionRisks.push("Clarify guest notification preferences before move-in");
    }

    const level: VibeCheckResultDto["compatibilityLevel"] =
        baseScore >= 85 ? "Exceptional" : baseScore >= 75 ? "Strong" : baseScore >= 65 ? "Moderate" : "Challenging";

    return {
        overallScore: baseScore,
        compatibilityLevel: level,
        tagline: `${level} Lifestyle Synergy`,
        summary: `${viewer.name} and ${target.name} exhibit high foundational synergy. Aligning on routine cleaning and guest expectations will create a peaceful shared living experience.`,
        harmonyPoints: harmonyPoints.slice(0, 4),
        frictionRisks: frictionRisks.slice(0, 3),
        recommendedClause: {
            title: "Quiet Hours & Cleaning Rotation",
            plainText: "Both flatmates agree to observe quiet hours between 11:00 PM and 7:00 AM and follow an alternating weekly schedule for shared space maintenance.",
        },
        lifestyleComparison: comparison,
    };
}

export class GeminiVibeCheckService implements IVibeCheckService {
    async analyzeCompatibility(
        viewer: UserLifestyleProfile,
        target: UserLifestyleProfile,
        baselineScore?: number | undefined
    ): Promise<VibeCheckResultDto> {
        const comparison = buildLifestyleComparison(viewer, target);
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return fallbackCompatibilityAnalysis(viewer, target, baselineScore);
        }

        const preferredModel = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
        const candidateModels = Array.from(
            new Set([preferredModel, "gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.8-flash"])
        );
        const ai = new GoogleGenAI({ apiKey });

        const promptPayload = {
            viewerProfile: viewer,
            targetProfile: target,
            lifestyleComparison: comparison,
            ...(baselineScore !== undefined && baselineScore > 0 ? {
                baselineScore,
                instruction: `The calibrated residential compatibility score between these two members is established as exactly ${baselineScore}%. Your output overallScore MUST be ${baselineScore}. Align your compatibilityLevel, tagline, and narrative summary to reflect this ${baselineScore}% score.`,
            } : {}),
        };

        for (const modelName of candidateModels) {
            try {
                const response = await ai.models.generateContent({
                    model: modelName,
                    contents: JSON.stringify(promptPayload),
                    config: {
                        systemInstruction: SYSTEM_INSTRUCTION,
                        responseMimeType: "application/json",
                        temperature: 0.35,
                    },
                });

                const rawText = response.text || "";
                const cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
                const parsed = JSON.parse(cleaned) as {
                    overallScore?: number;
                    compatibilityLevel?: VibeCheckResultDto["compatibilityLevel"];
                    tagline?: string;
                    summary?: string;
                    harmonyPoints?: string[];
                    frictionRisks?: string[];
                    recommendedClause?: { title: string; plainText: string };
                };

                const score = baselineScore !== undefined && baselineScore > 0
                    ? baselineScore
                    : Math.max(50, Math.min(99, Math.round(Number(parsed.overallScore) || 75)));

                const level: VibeCheckResultDto["compatibilityLevel"] =
                    score >= 85 ? "Exceptional" : score >= 75 ? "Strong" : score >= 65 ? "Moderate" : "Challenging";

                return {
                    overallScore: score,
                    compatibilityLevel: level,
                    tagline: parsed.tagline || `${level} Lifestyle Synergy`,
                    summary: parsed.summary || `${viewer.name} and ${target.name} show promising shared living habits.`,
                    harmonyPoints: Array.isArray(parsed.harmonyPoints) && parsed.harmonyPoints.length > 0
                        ? parsed.harmonyPoints.slice(0, 4)
                        : ["Aligned foundational habits", "Comfortable shared living space"],
                    frictionRisks: Array.isArray(parsed.frictionRisks) && parsed.frictionRisks.length > 0
                        ? parsed.frictionRisks.slice(0, 3)
                        : ["Establish clear guest expectations before move-in"],
                    recommendedClause: parsed.recommendedClause || {
                        title: "Quiet Hours & Mutual Courtesy",
                        plainText: "Both occupants agree to observe quiet hours from 11:00 PM to 7:00 AM and keep common areas tidy.",
                    },
                    lifestyleComparison: comparison,
                };
            } catch (err: unknown) {
                console.warn(`[GeminiVibeCheckService] Model ${modelName} failed, trying next candidate:`, (err as Error).message);
            }
        }

        return fallbackCompatibilityAnalysis(viewer, target, baselineScore);
    }
}
