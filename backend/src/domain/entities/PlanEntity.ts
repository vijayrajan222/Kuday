export interface PlanOfferDto {
    id: string;
    name: string;
    discountPercentage: number;
    originalPrice: number; // in paise
    discountedPrice: number; // in paise
}

export interface PlanEntity {
    id: string;
    name: string;
    price: number; // Integer in paise
    durationDays: number;
    audience?: "host" | undefined;
    description?: string | undefined;
    features?: string[] | undefined;
    offer?: PlanOfferDto | undefined;
    isActive: boolean;
    createdAt?: Date | undefined;
    updatedAt?: Date | undefined;
}
