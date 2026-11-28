import type { IOfferRepository } from "@application/interfaces/repository/IOfferRepository";
import type { ActiveOffersResponseDto } from "@application/dto/offer/OfferDto";

export class GetActiveOffersUseCase {
    constructor(private readonly offerRepo: IOfferRepository) {}

    async execute(): Promise<ActiveOffersResponseDto> {
        const [premiumOffer, agreementOffer, allActiveOffers] = await Promise.all([
            this.offerRepo.findActiveOfferFor("premium"),
            this.offerRepo.findActiveOfferFor("agreement"),
            this.offerRepo.findActiveOffers(),
        ]);

        return {
            premiumOffer,
            agreementOffer,
            allActiveOffers,
        };
    }
}
