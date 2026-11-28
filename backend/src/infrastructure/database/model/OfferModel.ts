import mongoose, { Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

export const OfferSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        description: { type: String, default: "" },
        discountPercentage: { type: Number, required: true, min: 1, max: 100 },
        applicableTo: {
            type: String,
            enum: ["all", "premium", "agreement"],
            default: "all",
            index: true,
        },
        isActive: { type: Boolean, default: true, index: true },
        startDate: { type: Date, default: null },
        endDate: { type: Date, default: null },
    },
    {
        timestamps: true,
    }
);

OfferSchema.index({ isActive: 1, applicableTo: 1 });

export type OfferDoc = HydratedDocument<InferSchemaType<typeof OfferSchema>>;

export const OfferModel = mongoose.model<OfferDoc>("Offer", OfferSchema);
