import type { IOfferRepository } from "@application/interfaces/repository/IOfferRepository";
import type { OfferResponseDto } from "@application/dto/offer/OfferDto";

export class GetOffersUseCase {
    constructor(private readonly offerRepo: IOfferRepository) {}

    async execute(): Promise<OfferResponseDto[]> {
        return await this.offerRepo.findAll();
    }
}
