import {
    S3Client,
    PutObjectCommand,
    DeleteObjectCommand,
    GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import crypto from "crypto";
import type { IStorageService } from "@application/interfaces/services/IStorageService";

const DEFAULT_SIGNED_URL_EXPIRES_IN = 3600; // 1 hour

export class S3StorageService implements IStorageService {
    private readonly s3Client: S3Client;
    private readonly bucketName: string;
    private readonly region: string;
    private readonly customDomain?: string | undefined;
    private readonly endpoint?: string | undefined;
    private readonly defaultSignedExpiresIn: number;

    constructor() {
        this.region = process.env.AWS_REGION || "ap-south-1";
        this.bucketName = process.env.AWS_S3_BUCKET_NAME || "kuday-uploads";
        this.customDomain = process.env.AWS_S3_CUSTOM_DOMAIN;
        this.endpoint = process.env.AWS_S3_ENDPOINT;

        const envExpiry = Number(process.env.AWS_S3_SIGNED_URL_EXPIRES_IN);
        this.defaultSignedExpiresIn =
            Number.isFinite(envExpiry) && envExpiry >= 60 && envExpiry <= 604800
                ? Math.floor(envExpiry)
                : DEFAULT_SIGNED_URL_EXPIRES_IN;

        const accessKeyId = process.env.AWS_ACCESS_KEY_ID || "";
        const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || "";

        this.s3Client = new S3Client({
            region: this.region,
            ...(accessKeyId && secretAccessKey
                ? {
                      credentials: {
                          accessKeyId,
                          secretAccessKey,
                      },
                  }
                : {}),
            ...(this.endpoint ? { endpoint: this.endpoint, forcePathStyle: true } : {}),
        });
    }

    /**
     * Extracts the S3 object key if the input belongs to this service's S3 bucket/domain
     * or is a bare relative object key. Returns null for external URLs (Google, Cloudinary, data URLs).
     */
    private extractOwnedS3Key(urlOrKey: string): string | null {
        const trimmed = (urlOrKey || "").trim();
        if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
            return null;
        }

        if (!/^https?:\/\//i.test(trimmed)) {
            return trimmed.startsWith("/") ? null : trimmed.replace(/^\/+/, "");
        }

        try {
            const parsed = new URL(trimmed);
            const host = parsed.hostname.toLowerCase();
            const bucketLower = this.bucketName.toLowerCase();
            const pathname = decodeURIComponent(parsed.pathname).replace(/^\/+/, "");

            if (!pathname) return null;

            // Virtual-hosted-style: <bucket>.s3.<region>.amazonaws.com/<key> or <bucket>.s3.amazonaws.com/<key>
            if (host.startsWith(`${bucketLower}.s3.`) || host === `${bucketLower}.s3.amazonaws.com`) {
                return pathname;
            }

            // Path-style: s3.<region>.amazonaws.com/<bucket>/<key> or s3.amazonaws.com/<bucket>/<key>
            if (
                (host === `s3.${this.region.toLowerCase()}.amazonaws.com` ||
                    host === "s3.amazonaws.com" ||
                    host.startsWith("s3.")) &&
                pathname.toLowerCase().startsWith(`${bucketLower}/`)
            ) {
                return pathname.slice(this.bucketName.length + 1);
            }

            // Custom domain (e.g., CloudFront)
            if (this.customDomain) {
                const customHost = new URL(this.customDomain).hostname.toLowerCase();
                if (host === customHost) {
                    return pathname;
                }
            }

            // Custom endpoint (e.g., LocalStack / MinIO path-style)
            if (this.endpoint) {
                const endpointHost = new URL(this.endpoint).hostname.toLowerCase();
                if (host === endpointHost && pathname.toLowerCase().startsWith(`${bucketLower}/`)) {
                    return pathname.slice(this.bucketName.length + 1);
                }
            }

            return null;
        } catch {
            return null;
        }
    }

    private buildCanonicalUrl(key: string): string {
        if (this.customDomain) {
            const cleanDomain = this.customDomain.replace(/\/+$/, "");
            return `${cleanDomain}/${key}`;
        }
        return `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${key}`;
    }

    /**
     * Strips temporary presigned query parameters from owned S3 URLs so permanent canonical URLs
     * are saved in MongoDB. External URLs are returned unchanged.
     */
    normalizeUrl(urlOrKey: string): string {
        const key = this.extractOwnedS3Key(urlOrKey);
        if (!key) return urlOrKey;
        return this.buildCanonicalUrl(key);
    }

    async uploadImage(fileData: string, folder: string = "uploads"): Promise<string> {
        try {
            let mimeType = "image/jpeg";
            let extension = "jpg";
            let base64Payload = fileData;

            // Handle data URL prefix (e.g. data:image/png;base64,...)
            const match = fileData.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
            if (match && match[1] && match[2]) {
                mimeType = match[1];
                base64Payload = match[2];

                if (mimeType.includes("png")) extension = "png";
                else if (mimeType.includes("webp")) extension = "webp";
                else if (mimeType.includes("gif")) extension = "gif";
                else if (mimeType.includes("svg")) extension = "svg";
                else if (mimeType.includes("pdf")) extension = "pdf";
                else extension = "jpg";
            }

            const buffer = Buffer.from(base64Payload, "base64");
            const cleanFolder = folder.replace(/^\/+|\/+$/g, "");
            const uniqueFileName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${extension}`;
            const key = cleanFolder ? `${cleanFolder}/${uniqueFileName}` : uniqueFileName;

            await this.s3Client.send(
                new PutObjectCommand({
                    Bucket: this.bucketName,
                    Key: key,
                    Body: buffer,
                    ContentType: mimeType,
                })
            );

            return this.buildCanonicalUrl(key);
        } catch (error: unknown) {
            throw new Error(`S3 upload failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getSignedReadUrl(
        urlOrKey: string,
        expiresInSeconds: number = this.defaultSignedExpiresIn
    ): Promise<string> {
        const key = this.extractOwnedS3Key(urlOrKey);
        if (!key) {
            return urlOrKey;
        }

        try {
            const command = new GetObjectCommand({
                Bucket: this.bucketName,
                Key: key,
            });
            return await getSignedUrl(this.s3Client, command, { expiresIn: expiresInSeconds });
        } catch (error: unknown) {
            console.warn(
                `[S3StorageService] Failed to generate signed URL for key "${key}":`,
                error instanceof Error ? error.message : String(error)
            );
            return urlOrKey;
        }
    }

    async deleteFile(fileUrl: string): Promise<void> {
        try {
            const key = this.extractOwnedS3Key(fileUrl);
            if (!key) return;

            await this.s3Client.send(
                new DeleteObjectCommand({
                    Bucket: this.bucketName,
                    Key: key,
                })
            );
        } catch (error: unknown) {
            console.error("Failed to delete file from S3:", error);
        }
    }
}
