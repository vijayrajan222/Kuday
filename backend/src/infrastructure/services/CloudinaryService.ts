import { S3StorageService } from "./S3StorageService";

/**
 * Backward-compatible wrapper for CloudinaryService redirecting to S3StorageService.
 */
export class CloudinaryService extends S3StorageService {}
