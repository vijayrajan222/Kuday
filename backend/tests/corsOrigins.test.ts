import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { getAllowedOrigins } from "@infrastructure/config/corsOrigins";

describe("getAllowedOrigins", () => {
    const originalCors = process.env.CORS_ORIGIN;
    const originalFrontend = process.env.FRONTEND_URL;

    afterEach(() => {
        if (originalCors === undefined) delete process.env.CORS_ORIGIN;
        else process.env.CORS_ORIGIN = originalCors;

        if (originalFrontend === undefined) delete process.env.FRONTEND_URL;
        else process.env.FRONTEND_URL = originalFrontend;
    });

    it("falls back to local dev origins when env is unset", () => {
        delete process.env.CORS_ORIGIN;
        delete process.env.FRONTEND_URL;
        assert.deepEqual(getAllowedOrigins(), ["http://localhost:5173", "http://localhost:3000"]);
    });

    it("parses comma-separated origins and trims whitespace and trailing slashes", () => {
        process.env.CORS_ORIGIN = " https://app.kudai.in/ , https://kudai.in , https://app.kudai.in ";
        assert.deepEqual(getAllowedOrigins(), ["https://app.kudai.in", "https://kudai.in"]);
    });
});
