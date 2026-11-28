import { Router } from "express";
import type { Request, Response } from "express";
import type { IAdminController } from "@presentation/interface/IAdminController";
import type { OfferController } from "@presentation/controller/OfferController";

export function createAdminRouter(
    adminController: IAdminController,
    offerController?: OfferController
): Router {
    const router = Router();

    router.post("/login", async (req: Request, res: Response) => {
        return await adminController.login(req, res);
    });

    router.get("/stats", async (req: Request, res: Response) => {
        return await adminController.getStats(req, res);
    });

    router.get("/revenue", async (req: Request, res: Response) => {
        return await adminController.getRevenue(req, res);
    });

    router.get("/users", async (req: Request, res: Response) => {
        return await adminController.getUsers(req, res);
    });

    router.patch("/users/:userId/verify-identity", async (req: Request, res: Response) => {
        return await adminController.verifyIdentity(req, res);
    });

    router.patch("/users/:userId/toggle-block", async (req: Request, res: Response) => {
        return await adminController.toggleBlock(req, res);
    });

    router.get("/reports", async (req: Request, res: Response) => {
        return await adminController.getReports(req, res);
    });

    router.patch("/reports/:reportId/status", async (req: Request, res: Response) => {
        return await adminController.updateReportStatus(req, res);
    });

    router.post("/reports/:reportId/warn", async (req: Request, res: Response) => {
        return await adminController.warnReportedUser(req, res);
    });

    if (offerController) {
        router.get("/offers", async (req: Request, res: Response) => {
            return await offerController.getOffers(req, res);
        });

        router.post("/offers", async (req: Request, res: Response) => {
            return await offerController.createOffer(req, res);
        });

        router.patch("/offers/:offerId", async (req: Request, res: Response) => {
            return await offerController.updateOffer(req, res);
        });

        router.patch("/offers/:offerId/toggle-status", async (req: Request, res: Response) => {
            return await offerController.toggleOfferStatus(req, res);
        });

        router.delete("/offers/:offerId", async (req: Request, res: Response) => {
            return await offerController.deleteOffer(req, res);
        });
    }

    return router;
}
