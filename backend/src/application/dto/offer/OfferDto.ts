import type { OfferApplicableTo, OfferEntity } from "@domain/entities/OfferEntity";

export interface CreateOfferDto {
    name: string;
    description?: string | undefined;
    discountPercentage: number;
    applicableTo?: OfferApplicableTo | undefined;
    isActive?: boolean | undefined;
    startDate?: string | undefined;
    endDate?: string | undefined;
}

export interface UpdateOfferDto {
    name?: string | undefined;
    description?: string | undefined;
    discountPercentage?: number | undefined;
    applicableTo?: OfferApplicableTo | undefined;
    isActive?: boolean | undefined;
    startDate?: string | undefined;
    endDate?: string | undefined;
}

export type OfferResponseDto = OfferEntity;

export interface ActiveOffersResponseDto {
    premiumOffer: OfferEntity | null;
    agreementOffer: OfferEntity | null;
    allActiveOffers: OfferEntity[];
}
