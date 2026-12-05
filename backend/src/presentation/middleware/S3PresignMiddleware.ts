import type { Request, Response, NextFunction } from "express";
import type { IStorageService } from "@application/interfaces/services/IStorageService";

const MEDIA_KEYS = new Set([
    "selfieUrl",
    "idCardUrl",
    "screenshotUrl",
    "imageUrl",
    "avatar",
    "hostAvatar",
    "partnerAvatar",
    "reportedUserAvatar",
    "images",
]);

function looksLikeHttpUrl(value: string): boolean {
    return /^https?:\/\//i.test(value);
}

async function signValue(
    value: unknown,
    storageService: IStorageService,
    cache: Map<string, Promise<string>>,
    seen: WeakSet<object>,
    depth: number,
    parentKey?: string
): Promise<unknown> {
    if (value === null || value === undefined || depth > 15) {
        return value;
    }

    if (typeof value === "string") {
        const shouldInspect =
            (parentKey !== undefined && MEDIA_KEYS.has(parentKey)) ||
            (looksLikeHttpUrl(value) && value.includes(".amazonaws.com/"));

        if (!shouldInspect || !looksLikeHttpUrl(value) || !storageService.getSignedReadUrl) {
            return value;
        }

        let pending = cache.get(value);
        if (!pending) {
            pending = storageService.getSignedReadUrl(value);
            cache.set(value, pending);
        }
        return pending;
    }

    if (typeof value !== "object") {
        return value;
    }

    if (
        value instanceof Date ||
        value instanceof RegExp ||
        Buffer.isBuffer(value)
    ) {
        return value;
    }

    if (seen.has(value)) {
        return value;
    }
    seen.add(value);

    // Convert Mongoose documents or custom toJSON objects (excluding Date) before walking keys
    const maybeToJson = value as { toJSON?: () => unknown; _bsontype?: string };
    if (maybeToJson._bsontype === "ObjectId" || maybeToJson._bsontype === "ObjectID") {
        return value;
    }

    const normalized =
        typeof maybeToJson.toJSON === "function" ? maybeToJson.toJSON() : value;

    if (normalized === null || typeof normalized !== "object") {
        return normalized;
    }

    if (Array.isArray(normalized)) {
        return Promise.all(
            normalized.map((item) =>
                signValue(item, storageService, cache, seen, depth + 1, parentKey)
            )
        );
    }

    const entries = Object.entries(normalized as Record<string, unknown>);
    const signedEntries = await Promise.all(
        entries.map(async ([k, v]) => {
            const signedVal = await signValue(v, storageService, cache, seen, depth + 1, k);
            return [k, signedVal] as const;
        })
    );

    return Object.fromEntries(signedEntries);
}

/**
 * Middleware that automatically signs outbound S3 media URLs in JSON API responses
 * using short-lived AWS S3 presigned GET URLs, leaving MongoDB records untouched.
 */
export function createS3PresignMiddleware(storageService: IStorageService) {
    return (_req: Request, res: Response, next: NextFunction): void => {
        if (!storageService.getSignedReadUrl) {
            next();
            return;
        }

        const originalJson = res.json.bind(res);

        res.json = ((body?: unknown) => {
            if (res.headersSent) {
                return originalJson(body);
            }

            const cache = new Map<string, Promise<string>>();
            const seen = new WeakSet<object>();

            signValue(body, storageService, cache, seen, 0)
                .then((signedBody) => {
                    if (!res.headersSent) {
                        originalJson(signedBody);
                    }
                })
                .catch((err) => {
                    console.warn(
                        "[S3PresignMiddleware] Signing failed, sending unsigned response:",
                        err instanceof Error ? err.message : String(err)
                    );
                    if (!res.headersSent) {
                        originalJson(body);
                    }
                });

            return res;
        }) as Response["json"];

        next();
    };
}
