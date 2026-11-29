export interface CreateSeekerPreferenceDto {
    userId: string;
    preferredLocation: string;
    maxBudget: number;
    roomTypePreference?: string | undefined;
    requiredAmenities?: string[] | undefined;
}
