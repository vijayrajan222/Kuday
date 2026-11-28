import type { IOfferRepository } from "@application/interfaces/repository/IOfferRepository";
import type { OfferEntity, OfferApplicableTo } from "@domain/entities/OfferEntity";
import { OfferModel, type OfferDoc } from "@infrastructure/database/model/OfferModel";

export class MongoOfferRepository implements IOfferRepository {
    private mapToEntity(doc: OfferDoc): OfferEntity {
        return {
            id: typeof doc._id === "string" ? doc._id : doc._id.toString(),
            name: doc.name,
            description: doc.description || undefined,
            discountPercentage: doc.discountPercentage,
            applicableTo: doc.applicableTo as OfferApplicableTo,
            isActive: Boolean(doc.isActive),
            startDate: doc.startDate ? new Date(doc.startDate).toISOString() : undefined,
            endDate: doc.endDate ? new Date(doc.endDate).toISOString() : undefined,
            createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
            updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
        };
    }

    async create(data: Omit<OfferEntity, "id" | "createdAt" | "updatedAt">): Promise<OfferEntity> {
        const doc = await OfferModel.create({
            name: data.name,
            description: data.description || "",
            discountPercentage: data.discountPercentage,
            applicableTo: data.applicableTo || "all",
            isActive: data.isActive !== undefined ? data.isActive : true,
            startDate: data.startDate ? new Date(data.startDate) : null,
            endDate: data.endDate ? new Date(data.endDate) : null,
        });
        return this.mapToEntity(doc);
    }

    async findById(id: string): Promise<OfferEntity | null> {
        const doc = await OfferModel.findById(id).exec();
        return doc ? this.mapToEntity(doc) : null;
    }

    async findAll(): Promise<OfferEntity[]> {
        const docs = await OfferModel.find().sort({ createdAt: -1 }).exec();
        return docs.map((doc) => this.mapToEntity(doc));
    }

    async findActiveOffers(): Promise<OfferEntity[]> {
        const now = new Date();
        const docs = await OfferModel.find({
            isActive: true,
            $and: [
                { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
                { $or: [{ endDate: null }, { endDate: { $gte: now } }] },
            ],
        })
            .sort({ discountPercentage: -1, createdAt: -1 })
            .exec();
        return docs.map((doc) => this.mapToEntity(doc));
    }

    async findActiveOfferFor(target: "premium" | "agreement"): Promise<OfferEntity | null> {
        const now = new Date();
        const doc = await OfferModel.findOne({
            isActive: true,
            applicableTo: { $in: [target, "all"] },
            $and: [
                { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
                { $or: [{ endDate: null }, { endDate: { $gte: now } }] },
            ],
        })
            .sort({ discountPercentage: -1, createdAt: -1 })
            .exec();
        return doc ? this.mapToEntity(doc) : null;
    }

    async update(id: string, updates: Partial<OfferEntity>): Promise<OfferEntity | null> {
        const payload: Record<string, unknown> = {};
        if (updates.name !== undefined) payload.name = updates.name;
        if (updates.description !== undefined) payload.description = updates.description;
        if (updates.discountPercentage !== undefined) payload.discountPercentage = updates.discountPercentage;
        if (updates.applicableTo !== undefined) payload.applicableTo = updates.applicableTo;
        if (updates.isActive !== undefined) payload.isActive = updates.isActive;
        if (updates.startDate !== undefined) payload.startDate = updates.startDate ? new Date(updates.startDate) : null;
        if (updates.endDate !== undefined) payload.endDate = updates.endDate ? new Date(updates.endDate) : null;

        const doc = await OfferModel.findByIdAndUpdate(id, { $set: payload }, { new: true }).exec();
        return doc ? this.mapToEntity(doc) : null;
    }

    async delete(id: string): Promise<boolean> {
        const result = await OfferModel.findByIdAndDelete(id).exec();
        return Boolean(result);
    }
}
