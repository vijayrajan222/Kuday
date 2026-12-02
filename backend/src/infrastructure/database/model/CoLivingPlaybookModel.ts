import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

export const coLivingPlaybookSchema = new mongoose.Schema(
    {
        slug: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        category: {
            type: String,
            required: true,
            trim: true,
        },
        guidance: {
            type: String,
            required: true,
        },
        clauseTemplate: {
            type: String,
            required: true,
        },
        contentHash: {
            type: String,
            required: true,
        },
        embedding: {
            type: [Number],
            default: [],
        },
        embeddingModel: {
            type: String,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);

export type CoLivingPlaybookDoc = HydratedDocument<InferSchemaType<typeof coLivingPlaybookSchema>>;
export const CoLivingPlaybookModel = mongoose.model<CoLivingPlaybookDoc>(
    "CoLivingPlaybook",
    coLivingPlaybookSchema
);
