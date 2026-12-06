const DEFAULT_ORIGINS = ["http://localhost:5173", "http://localhost:3000"];

/**
 * Resolves allowed CORS origins from CORS_ORIGIN or FRONTEND_URL (comma-separated),
 * trimming trailing slashes so Express and Socket.IO share identical origin rules.
 */
export function getAllowedOrigins(): string[] {
    const raw = process.env.CORS_ORIGIN || process.env.FRONTEND_URL || "";
    const configured = raw
        .split(",")
        .map((origin) => origin.trim().replace(/\/+$/, ""))
        .filter(Boolean);

    return configured.length > 0 ? Array.from(new Set(configured)) : DEFAULT_ORIGINS;
}
