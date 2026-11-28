export type OfferApplicableTo = "all" | "premium" | "agreement";

export interface OfferEntity {
    id: string;
    name: string;
    description?: string | undefined;
    discountPercentage: number;
    applicableTo: OfferApplicableTo;
    isActive: boolean;
    startDate?: string | undefined;
    endDate?: string | undefined;
    createdAt?: string | undefined;
    updatedAt?: string | undefined;
}
