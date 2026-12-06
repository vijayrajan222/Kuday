import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { S3StorageService } from "@infrastructure/services/S3StorageService";

describe("S3StorageService URL handling", () => {
    const originalEnv = { ...process.env };

    beforeEach(() => {
        process.env.AWS_REGION = "ap-southeast-2";
        process.env.AWS_S3_BUCKET_NAME = "amzn-s3-kuday";
        process.env.AWS_ACCESS_KEY_ID = "AKIAIOSFODNN7EXAMPLE";
        process.env.AWS_SECRET_ACCESS_KEY = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY";
    });

    afterEach(() => {
        process.env = { ...originalEnv };
    });

    it("strips temporary X-Amz query params back to canonical S3 URL", () => {
        const service = new S3StorageService();
        const canonical = "https://amzn-s3-kuday.s3.ap-southeast-2.amazonaws.com/kuday_selfies/avatar.png";
        const signed = `${canonical}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=deadbeef`;

        assert.equal(service.normalizeUrl(signed), canonical);
    });

    it("signs owned S3 URLs with SigV4 query parameters", async () => {
        const service = new S3StorageService();
        const canonical = "https://amzn-s3-kuday.s3.ap-southeast-2.amazonaws.com/kuday_identity_cards/id.jpg";
        const signed = await service.getSignedReadUrl(canonical, 300);

        assert.match(signed, /X-Amz-Algorithm=AWS4-HMAC-SHA256/);
        assert.match(signed, /X-Amz-Expires=300/);
        assert.match(signed, /X-Amz-Signature=/);
    });

    it("leaves external OAuth or legacy URLs untouched", async () => {
        const service = new S3StorageService();
        const googleAvatar = "https://lh3.googleusercontent.com/a/test-user";

        assert.equal(service.normalizeUrl(googleAvatar), googleAvatar);
        assert.equal(await service.getSignedReadUrl(googleAvatar), googleAvatar);
    });
});
