export interface RetrievedPlaybookChunk {
    slug: string;
    title: string;
    category: string;
    guidance: string;
    clauseTemplate: string;
    similarity: number;
}

export interface IRagKnowledgeRetriever {
    retrieveRelevantPlaybooks(queryText: string, topK?: number): Promise<RetrievedPlaybookChunk[]>;
}
