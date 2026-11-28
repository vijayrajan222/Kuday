import type { OfferEntity, OfferApplicableTo } from "@domain/entities/OfferEntity";

export interface IOfferRepository {
    create(data: Omit<OfferEntity, "id" | "createdAt" | "updatedAt">): Promise<OfferEntity>;
    findById(id: string): Promise<OfferEntity | null>;
    findAll(): Promise<OfferEntity[]>;
    findActiveOffers(): Promise<OfferEntity[]>;
    findActiveOfferFor(target: "premium" | "agreement"): Promise<OfferEntity | null>;
    update(id: string, updates: Partial<OfferEntity>): Promise<OfferEntity | null>;
    delete(id: string): Promise<boolean>;
}
