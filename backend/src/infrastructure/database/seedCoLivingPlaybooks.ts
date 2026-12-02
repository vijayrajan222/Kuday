import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";
import { CoLivingPlaybookModel } from "@infrastructure/database/model/CoLivingPlaybookModel";

export interface SeedPlaybookEntry {
    slug: string;
    title: string;
    category: string;
    guidance: string;
    clauseTemplate: string;
}

export const COLIVING_PLAYBOOKS: SeedPlaybookEntry[] = [
    {
        slug: "sleep-schedule-night-shift",
        title: "Divergent Sleep Schedules & Night-Shift Arrival Etiquette",
        category: "Sleep & Quiet Hours",
        guidance:
            "When one occupant is a night owl, night-shift worker, or late-night commuter while the other wakes early, friction usually stems from hallway lights, main door locks, phone calls, and kitchen clatter between 11:00 PM and 7:30 AM. Agree on soft-close door habits, dim entry lighting, muted phone notifications, and avoiding loud blender or pressure-cooker usage during sleeping hours.",
        clauseTemplate:
            "Both occupants agree to observe quiet hours between 11:00 PM and 7:30 AM. Late-night entry or early-morning departure shall be carried out quietly without loud conversations, speaker audio, or bright common-area lighting.",
    },
    {
        slug: "wfh-calls-vs-entertainment",
        title: "Work-From-Home Calls, Study Focus & Audio Discipline",
        category: "Work & Study Routine",
        guidance:
            "Remote engineers, freelancers, and students taking morning standups or exams clash easily with flatmates who listen to music, play multiplayer games, or stream videos on speakers. Establish headphone usage during workdays and share recurring call or exam blocks in advance.",
        clauseTemplate:
            "During daytime work hours (9:00 AM to 6:30 PM on weekdays), both parties shall use headphones for music, gaming, or entertainment audio and refrain from loud background disturbances near active workspaces.",
    },
    {
        slug: "diet-veg-nonveg-kitchen",
        title: "Vegetarian & Non-Vegetarian Kitchen Hygiene & Storage",
        category: "Dietary & Kitchen",
        guidance:
            "In Indian shared apartments, mixing vegetarian/vegan and non-vegetarian cooking without clear boundaries causes major discomfort. Prevent friction by dedicating separate shelves in the refrigerator, color-coded or separate pans/knives, and immediate stove ventilation plus sink sanitization after cooking meat, eggs, or strong spices.",
        clauseTemplate:
            "The shared refrigerator and cooking utensils shall follow clearly demarcated vegetarian and non-vegetarian zones. Occupants shall clean countertops, wash used cookware promptly, and run exhaust ventilation after preparing strong-smelling or non-vegetarian meals.",
    },
    {
        slug: "cleanliness-chore-rotation",
        title: "Common-Area Cleanliness & Weekly Chore Rotation",
        category: "Cleanliness & Hygiene",
        guidance:
            "When one flatmate prefers spotless surfaces ('very clean') and the other is relaxed ('casual'), unwashed dishes and hair in shared washrooms trigger resentment within weeks. Replace vague expectations with a 24-hour dishwashing rule and an alternating weekly sweep/mop and trash-disposal rotation (or split domestic help cost equally).",
        clauseTemplate:
            "All dishes and cooking utensils shall be washed within 12 hours of use. Shared spaces including the kitchen counter, living room, and common bathroom shall be maintained under a mutually agreed weekly cleaning rotation or shared housekeeping arrangement.",
    },
    {
        slug: "guests-overnight-visitors",
        title: "Day Visitors, Friends & Overnight Guest Protocol",
        category: "Guests & Visitors",
        guidance:
            "Unannounced overnight guests or frequent weekend gatherings quickly strain roommate trust. Align early on advance chat notice (e.g., 24 hours before overnight visitors), maximum consecutive stay nights per month, and ensuring guests never occupy common sofas without mutual consent.",
        clauseTemplate:
            "Occasional daytime visitors are permitted provided common-area privacy is respected. Any overnight guest stay shall require at least 24 hours advance notice and mutual consent of the co-occupant, capped at reasonable monthly frequency.",
    },
    {
        slug: "smoking-vaping-alcohol",
        title: "Indoor Smoking, Vaping & Alcohol Boundaries",
        category: "Smoking & Substances",
        guidance:
            "Even when one resident only smokes occasionally or socially, smoke odor lingers in curtains and shared hallways for non-smokers. Strictly confine smoking or vaping to designated outdoor balconies with doors shut, or enforce a zero-smoke indoor boundary, and keep social drinking noise within quiet-hour limits.",
        clauseTemplate:
            "Smoking and vaping are strictly prohibited inside enclosed rooms and common indoor areas of the premises. Social consumption of alcohol, where permitted by house rules, shall remain respectful and free from noise disturbances.",
    },
    {
        slug: "ac-utilities-fair-split",
        title: "AC Usage, Geyser & Electricity Bill Splitting",
        category: "Utilities & Cost Sharing",
        guidance:
            "Unequal air-conditioner hours or work-from-home appliance usage often causes billing arguments. Establish transparent electricity splitting (e.g., equal 50/50 split on base bills, or sub-meter / mutually reviewed summer AC surcharge if one bedroom runs AC substantially longer).",
        clauseTemplate:
            "Monthly electricity, water, and broadband charges shall be shared equally based on actual utility bills, with both occupants committing to turn off air conditioners, geysers, and common lights when rooms are unoccupied.",
    },
    {
        slug: "cooking-timing-fridge-space",
        title: "Peak Kitchen Timing & Equal Fridge Shelf Allocation",
        category: "Kitchen Logistics",
        guidance:
            "Two working professionals cooking dinner at 8:30 PM in a compact kitchen can cause bottlenecks. Assign equal refrigerator shelves and dry-pantry racks, label personal groceries, and coordinate peak stove slots or shared staple items (oil, salt, drinking water cans).",
        clauseTemplate:
            "Each occupant shall receive equal shelf allocation in the refrigerator and dry storage cabinet. Personal groceries shall remain separate unless mutually agreed for shared staples such as drinking water and basic condiments.",
    },
    {
        slug: "pets-allergies-care",
        title: "Pets, Allergies & Shared-Space Hygiene",
        category: "Pets & Animals",
        guidance:
            "Before co-living with pets, verify allergies, shedding tolerances, and landlord/society rules. Keep pet food bowls, litter boxes, and bedding restricted to designated zones, and agree on immediate cleanup and damage responsibility.",
        clauseTemplate:
            "Keeping domestic pets on the premises is subject to mutual resident consent and building society rules. The pet owner assumes full responsibility for daily hygiene, odor control, and any pet-related property wear.",
    },
    {
        slug: "privacy-personal-belongings",
        title: "Personal Room Privacy & Borrowing Boundaries",
        category: "Privacy & Boundaries",
        guidance:
            "Respecting closed doors, knocking before entering private bedrooms, and asking before using personal toiletries, chargers, or kitchenware builds high trust between flatmates who start as strangers.",
        clauseTemplate:
            "Both occupants shall strictly respect private bedroom boundaries, knock before entering occupied spaces, and refrain from using personal belongings or consumables without prior permission.",
    },
    {
        slug: "notice-period-deposit-fairness",
        title: "Deposit Protection, Notice Period & Move-Out Handover",
        category: "Tenancy & Financial Norms",
        guidance:
            "Under Indian residential leasing norms, disputes commonly happen at move-out over paint/cleaning deductions or early exit. Document room condition via photos on move-in day, honor the agreed notice period, and settle final utility bills clearly against the security deposit.",
        clauseTemplate:
            "Both parties shall document the condition of the premises at move-in. Upon serving the agreed notice period and clearing pending rent and utility dues, the security deposit shall be settled fairly excluding normal wear and tear.",
    },
    {
        slug: "high-harmony-monthly-checkin",
        title: "High-Harmony Flatmate Sync & Monthly House Check-In",
        category: "Communication & Harmony",
        guidance:
            "Even highly compatible roommates (85%+) avoid hidden passive-aggressive friction by scheduling a quick 10-minute monthly chat to review shared bills, cleaning supplies, and upcoming travel or guest plans.",
        clauseTemplate:
            "Both occupants agree to communicate house-rule concerns constructively and review shared utility expenses, domestic supplies, and maintenance requests on a monthly basis.",
    },
];

export const PLAYBOOK_EMBEDDING_MODEL = "gemini-embedding-001";
export const PLAYBOOK_EMBEDDING_DIM = 768;

function computeHash(entry: SeedPlaybookEntry): string {
    return crypto
        .createHash("sha256")
        .update(`${entry.title}|${entry.category}|${entry.guidance}|${entry.clauseTemplate}`)
        .digest("hex");
}

/**
 * Generates an embedding vector for a document or query using Gemini Embeddings.
 */
export async function generateGeminiEmbedding(
    text: string,
    taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY",
    timeoutMs: number = 3500
): Promise<number[] | null> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;

    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
        const ai = new GoogleGenAI({ apiKey });
        const res = await Promise.race([
            ai.models.embedContent({
                model: PLAYBOOK_EMBEDDING_MODEL,
                contents: text,
                config: {
                    outputDimensionality: PLAYBOOK_EMBEDDING_DIM,
                    taskType,
                },
            }),
            new Promise<never>((_, reject) => {
                timeout = setTimeout(() => reject(new Error("Gemini embedding timed out")), timeoutMs);
            }),
        ]);
        const values = res.embeddings?.[0]?.values;
        return Array.isArray(values) && values.length > 0 ? values : null;
    } catch (err: unknown) {
        console.warn("[CoLivingRAG] Failed to generate Gemini embedding:", (err as Error).message);
        return null;
    } finally {
        if (timeout) clearTimeout(timeout);
    }
}

/**
 * Idempotently seeds curated Co-Living Playbooks and generates/persists their Gemini embeddings in MongoDB.
 */
export async function seedCoLivingPlaybooks(): Promise<void> {
    try {
        const existingDocs = await CoLivingPlaybookModel.find({}).lean();
        const existingBySlug = new Map(existingDocs.map((doc) => [doc.slug, doc]));

        const results = await Promise.all(
            COLIVING_PLAYBOOKS.map(async (entry) => {
                const contentHash = computeHash(entry);
                const existing = existingBySlug.get(entry.slug);

                const hasValidEmbedding =
                    existing &&
                    existing.contentHash === contentHash &&
                    Array.isArray(existing.embedding) &&
                    existing.embedding.length === PLAYBOOK_EMBEDDING_DIM;

                if (hasValidEmbedding) {
                    return false;
                }

                const textToEmbed = `${entry.title}. Category: ${entry.category}. Guidance: ${entry.guidance} Recommended Clause: ${entry.clauseTemplate}`;
                const embedding = await generateGeminiEmbedding(textToEmbed, "RETRIEVAL_DOCUMENT", 6000);

                await CoLivingPlaybookModel.findOneAndUpdate(
                    { slug: entry.slug },
                    {
                        $set: {
                            slug: entry.slug,
                            title: entry.title,
                            category: entry.category,
                            guidance: entry.guidance,
                            clauseTemplate: entry.clauseTemplate,
                            contentHash,
                            ...(embedding
                                ? { embedding, embeddingModel: PLAYBOOK_EMBEDDING_MODEL }
                                : {}),
                        },
                    },
                    { upsert: true, returnDocument: "after", runValidators: true }
                );

                return Boolean(embedding);
            })
        );

        const embeddedCount = results.filter(Boolean).length;
        if (embeddedCount > 0) {
            console.log(`✓ Co-Living RAG playbooks embedded & synced in MongoDB (${embeddedCount} updated).`);
        } else {
            console.log(`✓ Co-Living RAG playbooks up to date (${COLIVING_PLAYBOOKS.length} vectors ready).`);
        }
    } catch (error) {
        console.error("Failed to seed Co-Living RAG playbooks:", error);
    }
}
