import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import crypto from "crypto";
import type { IStorageService } from "@application/interfaces/services/IStorageService";

export class S3StorageService implements IStorageService {
    private readonly s3Client: S3Client;
    private readonly bucketName: string;
    private readonly region: string;
    private readonly customDomain?: string | undefined;

    constructor() {
        this.region = process.env.AWS_REGION || "ap-south-1";
        this.bucketName = process.env.AWS_S3_BUCKET_NAME || "kuday-uploads";
        this.customDomain = process.env.AWS_S3_CUSTOM_DOMAIN;

        const accessKeyId = process.env.AWS_ACCESS_KEY_ID || "";
        const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || "";
        const endpoint = process.env.AWS_S3_ENDPOINT;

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
            ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
        });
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

            // Construct and return the public URL
            if (this.customDomain) {
                const cleanDomain = this.customDomain.replace(/\/+$/, "");
                return `${cleanDomain}/${key}`;
            }

            return `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${key}`;
        } catch (error: unknown) {
            throw new Error(`S3 upload failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async deleteFile(fileUrl: string): Promise<void> {
        try {
            const urlObj = new URL(fileUrl);
            const key = urlObj.pathname.replace(/^\/+/, "");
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
