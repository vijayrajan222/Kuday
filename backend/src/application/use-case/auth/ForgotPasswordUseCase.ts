import type { ForgotPasswordRequestDto, ForgotPasswordResponseDto } from "@application/dto/auth/ForgotPasswordDto";
import type { IUserRepository } from "@application/interfaces/repository/IUserRepository";
import type { IOtpService } from "@application/interfaces/services/IOtpServices";
import type { IOtpRepository } from "@application/interfaces/repository/IOtpRepository";
import type { IMailService } from "@application/interfaces/services/IMailServices";
import type { IForgotPasswordUseCase } from "@application/interfaces/use-case/auth/IForgotPasswordUseCase";
import { ApplicationError } from "@application/errors/AppError";

export class ForgotPasswordUseCase implements IForgotPasswordUseCase {
    constructor(
        private readonly _userRepo: IUserRepository,
        private readonly _otpService: IOtpService,
        private readonly _otpRepo: IOtpRepository,
        private readonly _mailService: IMailService
    ) {}

    async execute(dto: ForgotPasswordRequestDto): Promise<ForgotPasswordResponseDto> {
        const cleanedEmail = dto.email.trim().toLowerCase();
        const existingUser = await this._userRepo.findByEmail(cleanedEmail);
        if (!existingUser) {
            throw new Error("User with this email address does not exist.");
        }

        if (!existingUser.isVerified) {
            throw new Error("Please verify your email address before requesting a password reset.");
        }

        if (existingUser.isBlocked) {
            throw new Error("Your account has been blocked. Please contact support.");
        }

        // Clean up any existing OTPs for this email before generating a new one
        await this._otpRepo.deleteByEmail(cleanedEmail);

        const otpCode = this._otpService.generateOtp(6);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        await this._otpRepo.save({
            email: cleanedEmail,
            otp: otpCode,
            expiresAt: expiresAt,
        });

        try {
            await this._mailService.sendOtpEmail(cleanedEmail, otpCode);
        } catch (mailError: unknown) {
            await this._otpRepo.deleteByEmail(cleanedEmail);
            if (mailError instanceof ApplicationError) {
                throw mailError;
            }
            const errorMsg = mailError instanceof Error ? mailError.message : "Failed to deliver email";
            console.error("[ForgotPassword] Mail delivery failed:", errorMsg);
            throw new ApplicationError("Unable to send password reset email right now. Please try again later.", 502);
        }

        return {
            email: cleanedEmail,
            message: "OTP sent to your email address.",
        };
    }
}