export interface IStorageService {
    uploadImage(fileData: string, folder?: string): Promise<string>;
    deleteFile?(fileUrl: string): Promise<void>;
    getSignedReadUrl?(urlOrKey: string, expiresInSeconds?: number): Promise<string>;
    normalizeUrl?(urlOrKey: string): string;
}
