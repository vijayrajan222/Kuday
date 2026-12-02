import type {
    IRagKnowledgeRetriever,
    RetrievedPlaybookChunk,
} from "@application/interfaces/services/IRagKnowledgeRetriever";
import { CoLivingPlaybookModel } from "@infrastructure/database/model/CoLivingPlaybookModel";
import {
    COLIVING_PLAYBOOKS,
    generateGeminiEmbedding,
    seedCoLivingPlaybooks,
} from "@infrastructure/database/seedCoLivingPlaybooks";

interface CachedPlaybook {
    slug: string;
    title: string;
    category: string;
    guidance: string;
    clauseTemplate: string;
    embedding: number[];
}

function cosineSimilarity(a: number[], b: number[]): number {
    if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;

    let dot = 0;
    let magA = 0;
    let magB = 0;

    for (let i = 0; i < a.length; i++) {
        const va = a[i] ?? 0;
        const vb = b[i] ?? 0;
        dot += va * vb;
        magA += va * va;
        magB += vb * vb;
    }

    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom === 0 ? 0 : dot / denom;
}

function lexicalSimilarity(queryText: string, doc: CachedPlaybook): number {
    const queryTokens = new Set(
        queryText
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, " ")
            .split(/\s+/)
            .filter((t) => t.length > 2)
    );
    if (queryTokens.size === 0) return 0.5;

    const corpus = `${doc.title} ${doc.category} ${doc.guidance}`.toLowerCase();
    let hits = 0;
    for (const token of queryTokens) {
        if (corpus.includes(token)) hits++;
    }
    return Math.min(0.92, 0.45 + (hits / Math.max(4, queryTokens.size)) * 0.47);
}

export class MongoCoLivingRagRetriever implements IRagKnowledgeRetriever {
    private cache: CachedPlaybook[] | null = null;
    private cacheLoadedAt = 0;
    private readonly CACHE_TTL_MS = 5 * 60 * 1000;

    private async loadPlaybooks(): Promise<CachedPlaybook[]> {
        const now = Date.now();
        if (this.cache && this.cache.length > 0 && now - this.cacheLoadedAt < this.CACHE_TTL_MS) {
            return this.cache;
        }

        let docs = await CoLivingPlaybookModel.find({}).lean();
        if (docs.length === 0) {
            await seedCoLivingPlaybooks();
            docs = await CoLivingPlaybookModel.find({}).lean();
        }

        if (docs.length > 0) {
            this.cache = docs.map((d) => ({
                slug: d.slug,
                title: d.title,
                category: d.category,
                guidance: d.guidance,
                clauseTemplate: d.clauseTemplate,
                embedding: Array.isArray(d.embedding) ? d.embedding : [],
            }));
        } else {
            this.cache = COLIVING_PLAYBOOKS.map((entry) => ({
                ...entry,
                embedding: [],
            }));
        }

        this.cacheLoadedAt = now;
        return this.cache;
    }

    async retrieveRelevantPlaybooks(
        queryText: string,
        topK: number = 3
    ): Promise<RetrievedPlaybookChunk[]> {
        const playbooks = await this.loadPlaybooks();
        if (playbooks.length === 0) return [];

        const queryVector = await generateGeminiEmbedding(queryText, "RETRIEVAL_QUERY");

        const scored = playbooks.map((doc) => {
            const sim =
                queryVector && doc.embedding.length === queryVector.length
                    ? cosineSimilarity(queryVector, doc.embedding)
                    : lexicalSimilarity(queryText, doc);

            return {
                slug: doc.slug,
                title: doc.title,
                category: doc.category,
                guidance: doc.guidance,
                clauseTemplate: doc.clauseTemplate,
                similarity: Number(Math.max(0, Math.min(1, sim)).toFixed(4)),
            };
        });

        scored.sort((a, b) => b.similarity - a.similarity);
        return scored.slice(0, topK);
    }
}
