import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { IVibeCheckService, UserLifestyleProfile } from "@application/interfaces/services/IVibeCheckService";
import type { VibeCheckResultDto } from "@application/dto/ai/VibeCheckDto";
import type {
    IRagKnowledgeRetriever,
    RetrievedPlaybookChunk,
} from "@application/interfaces/services/IRagKnowledgeRetriever";

const VibeCheckLlmSchema = z.object({
    overallScore: z.number().optional(),
    compatibilityLevel: z.enum(["Exceptional", "Strong", "Moderate", "Challenging"]).optional(),
    tagline: z.string().min(1).optional(),
    summary: z.string().min(1).optional(),
    harmonyPoints: z.array(z.string()).optional(),
    frictionRisks: z.array(z.string()).optional(),
    recommendedClause: z
        .object({
            title: z.string().min(1),
            plainText: z.string().min(1),
        })
        .optional(),
});

const SYSTEM_INSTRUCTION = `You are an expert residential compatibility psychologist for Kudai, a modern flatmate and roommate platform in India.
Your task is to analyze two flatmate lifestyle profiles and predict their co-living compatibility using the retrieved Kudai Co-Living Playbooks provided as grounding context.

Guidelines:
1. Objectively evaluate harmony and friction across:
   - Sleep Schedule (e.g. night owl vs early riser)
   - Cleanliness and chore standards
   - Dietary & cooking habits
   - Smoking, drinking, and party preferences
   - Visitor and guest policies
   - Work/study routines and hobbies inferred from their occupation and bio
2. Prioritize insights and practical compromises from the provided "groundingPlaybooks" so advice is specific, actionable, and consistent with Kudai's co-living standards (never generic filler).
3. Identify 2-4 tangible "harmonyPoints" (positive lifestyle synergies).
4. Identify 1-3 honest "frictionRisks" (potential friction or adjustment areas).
5. Formulate a constructive "recommendedClause" adapted from the most relevant retrieved playbook's clauseTemplate, tailored to these two residents' actual differences.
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

function buildSemanticRagQuery(
    viewer: UserLifestyleProfile,
    target: UserLifestyleProfile,
    comparison: VibeCheckResultDto["lifestyleComparison"]
): string {
    const mismatches = comparison
        .filter((c) => !c.match)
        .map((c) => `Mismatch in ${c.category}: ${c.viewerValue} vs ${c.targetValue}`);

    const parts = [
        `Flatmate co-living compatibility analysis.`,
        viewer.occupation ? `Resident 1 occupation: ${viewer.occupation}.` : "",
        viewer.bio ? `Resident 1 bio: ${viewer.bio}.` : "",
        target.occupation ? `Resident 2 occupation: ${target.occupation}.` : "",
        target.bio ? `Resident 2 bio: ${target.bio}.` : "",
        `Habits: sleep ${viewer.sleepSchedule || "flexible"} vs ${target.sleepSchedule || "flexible"},`,
        `diet ${viewer.diet || "flexible"} vs ${target.diet || "flexible"},`,
        `cleanliness ${viewer.cleanliness || "flexible"} vs ${target.cleanliness || "flexible"},`,
        `smoking ${viewer.smoking || "no"} vs ${target.smoking || "no"},`,
        `visitors ${viewer.visitorPolicy || "flexible"} vs ${target.visitorPolicy || "flexible"}.`,
        mismatches.length > 0
            ? `Key friction areas to resolve: ${mismatches.join("; ")}.`
            : "Both residents have aligned habits and want smooth communication, utility split, and deposit fairness.",
    ];

    return parts.filter(Boolean).join(" ");
}

function mapGroundingSources(
    chunks: RetrievedPlaybookChunk[]
): VibeCheckResultDto["groundingSources"] {
    if (chunks.length === 0) return undefined;
    return chunks.map((c) => ({
        slug: c.slug,
        title: c.title,
        category: c.category,
        similarity: c.similarity,
    }));
}

function fallbackCompatibilityAnalysis(
    viewer: UserLifestyleProfile,
    target: UserLifestyleProfile,
    baselineScore?: number | undefined,
    retrievedPlaybooks: RetrievedPlaybookChunk[] = []
): VibeCheckResultDto {
    const comparison = buildLifestyleComparison(viewer, target);
    const matchedCount = comparison.filter((c) => c.match).length;
    const baseScore =
        baselineScore !== undefined && baselineScore > 0
            ? baselineScore
            : Math.min(95, Math.max(60, 62 + matchedCount * 6));

    const harmonyPoints: string[] = [];
    const frictionRisks: string[] = [];

    if (viewer.sleepSchedule && target.sleepSchedule) {
        if (viewer.sleepSchedule.toLowerCase() === target.sleepSchedule.toLowerCase()) {
            harmonyPoints.push(`Synchronized sleep cycles (${viewer.sleepSchedule.replace(/_/g, " ")})`);
        } else {
            frictionRisks.push(`Different sleep routines (${viewer.sleepSchedule} vs ${target.sleepSchedule})`);
        }
    } else {
        harmonyPoints.push("Both have flexible daily schedules");
    }

    if (viewer.cleanliness && target.cleanliness) {
        if (viewer.cleanliness.toLowerCase() === target.cleanliness.toLowerCase()) {
            harmonyPoints.push(`Matching cleanliness standards (${viewer.cleanliness.replace(/_/g, " ")})`);
        } else {
            frictionRisks.push("Differing expectations on daily tidiness and chore routines");
        }
    }

    if (viewer.diet && target.diet) {
        if (viewer.diet.toLowerCase() === target.diet.toLowerCase()) {
            harmonyPoints.push(`Compatible kitchen & meal lifestyle (${viewer.diet.replace(/_/g, " ")})`);
        } else {
            frictionRisks.push(`Mixed dietary habits (${viewer.diet} vs ${target.diet}) require clear fridge/utensil zones`);
        }
    }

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
        frictionRisks.push("Clarify guest notification preferences and utility sharing before move-in");
    }

    const topPlaybook = retrievedPlaybooks[0];
    const level: VibeCheckResultDto["compatibilityLevel"] =
        baseScore >= 85 ? "Exceptional" : baseScore >= 75 ? "Strong" : baseScore >= 65 ? "Moderate" : "Challenging";

    return {
        overallScore: baseScore,
        compatibilityLevel: level,
        tagline: `${level} Lifestyle Synergy`,
        summary: `${viewer.name} and ${target.name} show ${level.toLowerCase()} living alignment. ${
            topPlaybook
                ? `Applying Kudai's ${topPlaybook.title} will prevent early friction.`
                : "Aligning on routine cleaning and guest expectations will create a peaceful shared living experience."
        }`,
        harmonyPoints: harmonyPoints.slice(0, 4),
        frictionRisks: frictionRisks.slice(0, 3),
        recommendedClause: topPlaybook
            ? {
                  title: topPlaybook.title,
                  plainText: topPlaybook.clauseTemplate,
              }
            : {
                  title: "Quiet Hours & Cleaning Rotation",
                  plainText:
                      "Both flatmates agree to observe quiet hours between 11:00 PM and 7:00 AM and follow an alternating weekly schedule for shared space maintenance.",
              },
        lifestyleComparison: comparison,
        groundingSources: mapGroundingSources(retrievedPlaybooks),
    };
}

export class GeminiVibeCheckService implements IVibeCheckService {
    constructor(private readonly ragRetriever?: IRagKnowledgeRetriever) {}

    async analyzeCompatibility(
        viewer: UserLifestyleProfile,
        target: UserLifestyleProfile,
        baselineScore?: number | undefined
    ): Promise<VibeCheckResultDto> {
        const comparison = buildLifestyleComparison(viewer, target);
        const ragQuery = buildSemanticRagQuery(viewer, target, comparison);
        const retrievedPlaybooks = this.ragRetriever
            ? await this.ragRetriever.retrieveRelevantPlaybooks(ragQuery, 3)
            : [];

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return fallbackCompatibilityAnalysis(viewer, target, baselineScore, retrievedPlaybooks);
        }

        const preferredModel = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
        const candidateModels = Array.from(
            new Set([preferredModel, "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"])
        );
        const ai = new GoogleGenAI({ apiKey });
        const aiDeadline = Date.now() + 9500;

        const promptPayload = {
            viewerProfile: viewer,
            targetProfile: target,
            lifestyleComparison: comparison,
            groundingPlaybooks: retrievedPlaybooks.map((p) => ({
                title: p.title,
                category: p.category,
                guidance: p.guidance,
                clauseTemplate: p.clauseTemplate,
                relevanceScore: p.similarity,
            })),
            ...(baselineScore !== undefined && baselineScore > 0
                ? {
                      baselineScore,
                      instruction: `The calibrated residential compatibility score between these two members is established as exactly ${baselineScore}%. Your output overallScore MUST be ${baselineScore}. Align your compatibilityLevel, tagline, and narrative summary to reflect this ${baselineScore}% score.`,
                  }
                : {}),
        };

        for (const modelName of candidateModels) {
            const remainingMs = aiDeadline - Date.now();
            if (remainingMs < 1500) break;

            let timeout: ReturnType<typeof setTimeout> | undefined;
            try {
                const attemptTimeoutMs = Math.min(5500, remainingMs);
                const response = await Promise.race([
                    ai.models.generateContent({
                        model: modelName,
                        contents: JSON.stringify(promptPayload),
                        config: {
                            systemInstruction: SYSTEM_INSTRUCTION,
                            responseMimeType: "application/json",
                            temperature: 0.35,
                        },
                    }),
                    new Promise<never>((_, reject) => {
                        timeout = setTimeout(() => reject(new Error("Gemini Vibe Check timed out")), attemptTimeoutMs);
                    }),
                ]);

                const rawText = response.text || "";
                const cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
                const parsedResult = VibeCheckLlmSchema.safeParse(JSON.parse(cleaned));

                if (!parsedResult.success) {
                    throw new Error("Gemini returned invalid Vibe Check JSON schema");
                }

                const parsed = parsedResult.data;
                const score =
                    baselineScore !== undefined && baselineScore > 0
                        ? baselineScore
                        : Math.max(50, Math.min(99, Math.round(Number(parsed.overallScore) || 75)));

                const level: VibeCheckResultDto["compatibilityLevel"] =
                    score >= 85 ? "Exceptional" : score >= 75 ? "Strong" : score >= 65 ? "Moderate" : "Challenging";

                const topPlaybook = retrievedPlaybooks[0];

                return {
                    overallScore: score,
                    compatibilityLevel: level,
                    tagline: parsed.tagline || `${level} Lifestyle Synergy`,
                    summary: parsed.summary || `${viewer.name} and ${target.name} show promising shared living habits.`,
                    harmonyPoints:
                        Array.isArray(parsed.harmonyPoints) && parsed.harmonyPoints.length > 0
                            ? parsed.harmonyPoints.slice(0, 4)
                            : ["Aligned foundational habits", "Comfortable shared living space"],
                    frictionRisks:
                        Array.isArray(parsed.frictionRisks) && parsed.frictionRisks.length > 0
                            ? parsed.frictionRisks.slice(0, 3)
                            : ["Establish clear guest expectations before move-in"],
                    recommendedClause:
                        parsed.recommendedClause ||
                        (topPlaybook
                            ? { title: topPlaybook.title, plainText: topPlaybook.clauseTemplate }
                            : {
                                  title: "Quiet Hours & Mutual Courtesy",
                                  plainText:
                                      "Both occupants agree to observe quiet hours from 11:00 PM to 7:00 AM and keep common areas tidy.",
                              }),
                    lifestyleComparison: comparison,
                    groundingSources: mapGroundingSources(retrievedPlaybooks),
                };
            } catch (err: unknown) {
                console.warn(
                    `[GeminiVibeCheckService] Model ${modelName} failed, trying next candidate:`,
                    (err as Error).message
                );
            } finally {
                if (timeout) clearTimeout(timeout);
            }
        }

        return fallbackCompatibilityAnalysis(viewer, target, baselineScore, retrievedPlaybooks);
    }
}
