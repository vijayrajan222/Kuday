import type { ICreateAgreementPaymentOrderUseCase } from "@application/interfaces/use-case/agreement/ICreateAgreementPaymentOrderUseCase";
import type { AgreementPaymentOrderResponseDto } from "@application/dto/agreement/AgreementPaymentOrderDto";
import type { IAgreementRepository } from "@application/interfaces/repository/IAgreementRepository";
import type { IUserRepository } from "@application/interfaces/repository/IUserRepository";
import type { IRoomRepository } from "@application/interfaces/repository/IRoomRepository";
import type { IInterestRepository } from "@application/interfaces/repository/IInterestRepository";
import type { ISeekerPreferenceRepository } from "@application/interfaces/repository/ISeekerPreferenceRepository";
import type { IAgreementPaymentService } from "@application/interfaces/services/IAgreementPaymentService";
import type { ISocketNotificationService } from "@application/interfaces/services/ISocketNotificationService";
import type { IOfferRepository } from "@application/interfaces/repository/IOfferRepository";
import { getAgreementFee } from "@domain/services/agreementFeeCalculator";
import { NotFoundError, UnauthorizedError, ValidationError } from "@application/errors/AppError";
import { enrichAgreement } from "./helpers/enrichAgreement";
import { activateAgreement } from "./helpers/occupancyHelper";

export class CreateAgreementPaymentOrderUseCase implements ICreateAgreementPaymentOrderUseCase {
  constructor(
    private readonly agreementRepository: IAgreementRepository,
    private readonly userRepository: IUserRepository,
    private readonly roomRepository: IRoomRepository,
    private readonly paymentService: IAgreementPaymentService,
    private readonly socketService?: ISocketNotificationService,
    private readonly interestRepository?: IInterestRepository,
    private readonly seekerPreferenceRepository?: ISeekerPreferenceRepository,
    private readonly offerRepository?: IOfferRepository
  ) {}

  async execute(userId: string, agreementId: string): Promise<AgreementPaymentOrderResponseDto> {
    const agreement = await this.agreementRepository.findById(agreementId);
    if (!agreement) {
      throw new NotFoundError("Agreement not found.");
    }

    if (agreement.hostId !== userId && agreement.seekerId !== userId) {
      throw new UnauthorizedError("You are not authorized to access this agreement.");
    }

    if (agreement.status === "completed" || agreement.lockedAt) {
      throw new ValidationError("Agreement is already finalized and completed.");
    }

    if (agreement.status === "cancelled") {
      throw new ValidationError("Cannot process payment for a cancelled agreement.");
    }

    // Fetch parties, room, and active promotional offer in parallel
    const [host, seeker, room, activeOffer] = await Promise.all([
      this.userRepository.findById(agreement.hostId),
      this.userRepository.findById(agreement.seekerId),
      this.roomRepository.findById(agreement.roomId),
      this.offerRepository
        ? this.offerRepository.findActiveOfferFor("agreement")
        : Promise.resolve(null),
    ]);

    if (!host || !seeker) {
      throw new NotFoundError("Host or Seeker profile could not be located.");
    }

    if (!room || (!agreement.slotReserved && (room.availableSlots ?? 0) <= 0)) {
      throw new ValidationError("No available slots remaining for this room.");
    }

    // Calculate agreement fee (applying any active promotional offer)
    const fee = getAgreementFee(host, seeker, activeOffer);

    // If fee is waived (e.g. seeker has active subscription)
    if (fee.isWaived || !fee.required) {
      const { agreement: updated, slotReserved } = await activateAgreement(
        {
          agreementRepository: this.agreementRepository,
          roomRepository: this.roomRepository,
          userRepository: this.userRepository,
          interestRepository: this.interestRepository,
          seekerPreferenceRepository: this.seekerPreferenceRepository,
          socketService: this.socketService,
        },
        agreement.id,
        {
          payment: {
            required: false,
            payerId: seeker.id,
            amount: 0,
            status: "waived",
          },
        }
      );

      if (!slotReserved) {
        throw new ValidationError("No available slots remaining for this room.");
      }

      const enriched = await enrichAgreement(updated || agreement, this.userRepository, this.roomRepository, {
        host,
        seeker,
        room,
      });

      if (this.socketService) {
        this.socketService.emitToAgreement?.(agreement.id, "agreement_updated", enriched);
        this.socketService.emitToAgreement?.(agreement.id, "agreement_finalized", enriched);
        this.socketService.notifyUser(host.id, "agreement_updated", enriched);
        this.socketService.notifyUser(seeker.id, "agreement_updated", enriched);
      }

      return {
        waived: true,
        waiverReason: fee.waiverReason || "Fee waived for Kuday subscriber.",
        agreement: enriched,
      };
    }

    // If already paid
    if (agreement.payment?.status === "completed") {
      const enriched = await enrichAgreement(agreement, this.userRepository, this.roomRepository, {
        host,
        seeker,
        room,
      });
      return {
        waived: false,
        agreement: enriched,
      };
    }

    // Only seeker pays the agreement fee
    if (userId !== seeker.id) {
      const enriched = await enrichAgreement(agreement, this.userRepository, this.roomRepository, {
        host,
        seeker,
        room,
      });
      return {
        waived: false,
        agreement: enriched,
      };
    }

    // Generate or reuse order with payment service abstraction
    let orderId = agreement.payment?.orderId;
    let providerName = agreement.payment?.provider || this.paymentService.getProviderName();
    let keyId: string | undefined;

    // Check if the existing order was already paid on Razorpay (e.g. if verification failed previously)
    if (orderId && this.paymentService.getProviderName() === "razorpay" && this.paymentService.fetchOrder) {
      try {
        const orderInfo = await this.paymentService.fetchOrder(orderId);
        if (orderInfo.status === "paid") {
          // The order was already captured on Razorpay! Activate agreement now.
          let paymentId = agreement.payment?.paymentId;
          if (!paymentId && this.paymentService.fetchOrderPayments) {
            const payments = await this.paymentService.fetchOrderPayments(orderId);
            const captured = payments.find((p) => p.status === "captured") || payments[0];
            paymentId = captured?.id;
          }

          const { agreement: activatedAg, slotReserved } = await activateAgreement(
            {
              agreementRepository: this.agreementRepository,
              roomRepository: this.roomRepository,
              userRepository: this.userRepository,
              interestRepository: this.interestRepository,
              seekerPreferenceRepository: this.seekerPreferenceRepository,
              socketService: this.socketService,
            },
            agreement.id,
            {
              payment: {
                required: true,
                payerId: seeker.id,
                amount: fee.amount,
                provider: "razorpay",
                orderId,
                paymentId: paymentId || `pay_${orderId}`,
                status: "completed",
              },
            }
          );

          if (!slotReserved) {
            throw new ValidationError("No available slots remaining for this room.");
          }

          const enriched = await enrichAgreement(activatedAg || agreement, this.userRepository, this.roomRepository, {
            host,
            seeker,
            room,
          });

          if (this.socketService) {
            this.socketService.emitToAgreement?.(agreement.id, "agreement_updated", enriched);
            this.socketService.emitToAgreement?.(agreement.id, "agreement_finalized", enriched);
            this.socketService.notifyUser(host.id, "agreement_updated", enriched);
            this.socketService.notifyUser(seeker.id, "agreement_updated", enriched);
          }

          return {
            waived: false,
            orderId,
            amount: fee.amountPaise,
            currency: "INR",
            provider: providerName,
            keyId: this.paymentService.getKeyId?.(),
            agreement: enriched,
            appliedOffer: fee.appliedOffer,
          };
        }

        // If an offer changed the payable fee since the previous unpaid order was created, mint a new order
        if (orderInfo.amount !== fee.amountPaise) {
          orderId = undefined;
        }
      } catch (checkErr: any) {
        console.warn("[AgreementPayment] Existing order invalid or not found on Razorpay; creating fresh order:", checkErr?.message);
        orderId = undefined;
      }
    }

    let latestAgreement = agreement;
    if (!orderId || agreement.payment?.provider !== this.paymentService.getProviderName()) {
      const receipt = `agr_${agreement.id.slice(-8)}_${Date.now().toString().slice(-4)}`;
      const order = await this.paymentService.createOrder(
        receipt,
        fee.amountPaise,
        {
          agreementId: agreement.id,
          seekerId: seeker.id,
          hostId: host.id,
          roomId: agreement.roomId,
        }
      );

      orderId = order.orderId;
      providerName = order.provider;
      keyId = order.keyId;

      const updated = await this.agreementRepository.update(agreement.id, {
        status: "awaiting_payment",
        payment: {
          required: true,
          payerId: seeker.id,
          amount: fee.amount,
          provider: providerName,
          orderId,
          status: "pending",
        },
      });
      if (updated) {
        latestAgreement = updated;
      }
    }

    const enriched = await enrichAgreement(latestAgreement, this.userRepository, this.roomRepository, {
      host,
      seeker,
      room,
    });

    keyId = keyId || this.paymentService.getKeyId?.();

    return {
      waived: false,
      orderId,
      amount: fee.amountPaise,
      currency: "INR",
      provider: providerName,
      keyId,
      agreement: enriched,
      appliedOffer: fee.appliedOffer,
    };
  }
}
