import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import type { IReportController } from "@presentation/interface/IReportController";
import type { ICreateReportUseCase } from "@application/interfaces/use-case/report/ICreateReportUseCase";
import type { IGetReportsUseCase } from "@application/interfaces/use-case/report/IGetReportsUseCase";
import { createReportSchema } from "@presentation/utils/validators/zod/ReportSchema";
import { HttpStatusCodes } from "@presentation/utils/HttpStatusCodes";
import { ApiResponse } from "@presentation/utils/ApiResponse";

export class ReportController implements IReportController {
    constructor(
        private readonly createReportUseCase: ICreateReportUseCase,
        private readonly getReportsUseCase: IGetReportsUseCase
    ) {}

    createReport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reporterId = (req as any).user?.id || req.body.reporterId;
            const validated = createReportSchema.parse(req.body);

            const report = await this.createReportUseCase.execute({
                reporterId,
                reportedUserId: validated.reportedUserId,
                reason: validated.reason,
                message: validated.message,
                screenshotBase64: validated.screenshotBase64,
                screenshotUrl: validated.screenshotUrl,
            });

            res.status(HttpStatusCodes.CREATED).json(
                ApiResponse.success(
                    report,
                    "Report submitted successfully. Our safety and moderation team will review this promptly."
                )
            );
        } catch (error) {
            if (error instanceof ZodError) {
                res.status(HttpStatusCodes.BAD_REQUEST).json(
                    ApiResponse.error(error.issues[0]?.message ?? "Invalid report data", HttpStatusCodes.BAD_REQUEST)
                );
                return;
            }
            next(error);
        }
    };

    getReports = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const status = req.query.status as string | undefined;
            const reportedUserId = req.query.reportedUserId as string | undefined;
            const reporterId = req.query.reporterId as string | undefined;

            const reports = await this.getReportsUseCase.execute({
                status,
                reportedUserId,
                reporterId,
            });

            res.status(HttpStatusCodes.OK).json(
                ApiResponse.success(reports, "Reports retrieved successfully")
            );
        } catch (error) {
            next(error);
        }
    };
}
