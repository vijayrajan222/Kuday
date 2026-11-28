import type { OfferApplicableTo, OfferEntity } from "@domain/entities/OfferEntity";

export interface CreateOfferDto {
    name: string;
    description?: string;
    discountPercentage: number;
    applicableTo?: OfferApplicableTo;
    isActive?: boolean;
    startDate?: string;
    endDate?: string;
}

export interface UpdateOfferDto {
    name?: string;
    description?: string;
    discountPercentage?: number;
    applicableTo?: OfferApplicableTo;
    isActive?: boolean;
    startDate?: string;
    endDate?: string;
}

export type OfferResponseDto = OfferEntity;

export interface ActiveOffersResponseDto {
    premiumOffer: OfferEntity | null;
    agreementOffer: OfferEntity | null;
    allActiveOffers: OfferEntity[];
}
