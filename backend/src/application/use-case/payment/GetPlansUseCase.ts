import type { IPlanRepository } from "@application/interfaces/repository/IPlanRepository";
import type { IOfferRepository } from "@application/interfaces/repository/IOfferRepository";
import type { IGetPlansUseCase } from "@application/interfaces/use-case/payment/IGetPlansUseCase";
import type { GetPlansInputDto, GetPlansOutputDto } from "@application/dto/payment/PaymentDto";

export class GetPlansUseCase implements IGetPlansUseCase {
    constructor(
        private readonly planRepo: IPlanRepository,
        private readonly offerRepo?: IOfferRepository
    ) {}

    async execute(input?: GetPlansInputDto | string): Promise<GetPlansOutputDto> {
        const audience = typeof input === "object" && input !== null ? input.audience : input;
        const plans = await this.planRepo.findAllActive(audience);

        if (!this.offerRepo) {
            return plans;
        }

        const activeOffer = await this.offerRepo.findActiveOfferFor("premium");
        if (!activeOffer) {
            return plans;
        }

        return plans.map((plan) => {
            const discountedPrice = Math.round(plan.price * (1 - activeOffer.discountPercentage / 100));
            return {
                ...plan,
                offer: {
                    id: activeOffer.id,
                    name: activeOffer.name,
                    discountPercentage: activeOffer.discountPercentage,
                    originalPrice: plan.price,
                    discountedPrice,
                },
            };
        });
    }
}
