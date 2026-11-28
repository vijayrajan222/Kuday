import { Router } from "express";
import type { Request, Response } from "express";
import type { OfferController } from "@presentation/controller/OfferController";

export function createOfferRouter(offerController: OfferController): Router {
    const router = Router();

    router.get("/active", async (req: Request, res: Response) => {
        return await offerController.getActiveOffers(req, res);
    });

    return router;
}
