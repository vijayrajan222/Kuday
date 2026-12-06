import http from "http";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { connectMongo } from "@infrastructure/database/ConnectMongoDB";
import { seedDefaultPlans } from "@infrastructure/database/seedPlans";
import { seedCoLivingPlaybooks } from "@infrastructure/database/seedCoLivingPlaybooks";
import { runMigration } from "@infrastructure/database/migrations/migratePostAgreementSchema";
import { setupAppDependencies } from "@infrastructure/di/AppFactory";
import { getAllowedOrigins } from "@infrastructure/config/corsOrigins";
import { globalErrorHandler } from "@presentation/middleware/ErrorHandlerMiddleware";

async function startServer(): Promise<void> {
    console.log("Waiting for database connection...");
    await connectMongo();
    await seedDefaultPlans();
    await seedCoLivingPlaybooks();
    await runMigration();

    const PORT = Number(process.env.PORT) || 3000;
    const app = express();

    // Respect X-Forwarded-* headers behind AWS ALB / Nginx so rate limiters and cookies see real client info
    app.set("trust proxy", 1);

    const allowedOrigins = getAllowedOrigins();
    app.use(
        cors({
            origin: allowedOrigins,
            credentials: true,
        })
    );

    // Health check endpoint for Docker HEALTHCHECK and AWS ALB target group probes
    app.get("/health", (_req, res) => {
        const dbConnected = mongoose.connection.readyState === 1;
        res.status(dbConnected ? 200 : 503).json({
            status: dbConnected ? "ok" : "degraded",
            db: dbConnected ? "connected" : "disconnected",
            uptime: Math.round(process.uptime()),
        });
    });

    app.use(
        express.json({
            limit: "50mb",
            verify: (req: any, _res, buf) => {
                req.rawBody = buf.toString("utf-8");
            },
        })
    );
    app.use(express.urlencoded({ extended: true, limit: "50mb" }));

    // Dependency Injection, Route Mounting, and Socket Gateway setup
    const socketGateway = setupAppDependencies(app);

    // Global Error Handler Middleware
    app.use(globalErrorHandler);

    const server = http.createServer(app);
    socketGateway.init(server);

    server.listen(PORT, () => {
        console.log(`Server is running with Socket.io on port ${PORT}`);
    });

    let isShuttingDown = false;
    const shutdown = async (signal: string) => {
        if (isShuttingDown) return;
        isShuttingDown = true;
        console.log(`[Server] Received ${signal}. Shutting down gracefully...`);

        const forceExitTimer = setTimeout(() => {
            console.error("[Server] Forced exit after graceful shutdown timeout.");
            process.exit(1);
        }, 10000);
        forceExitTimer.unref();

        server.close(async () => {
            try {
                await mongoose.disconnect();
                console.log("[Server] HTTP server and MongoDB connections closed cleanly.");
                process.exit(0);
            } catch (err) {
                console.error("[Server] Error closing MongoDB connection:", err);
                process.exit(1);
            }
        });
    };

    process.on("SIGTERM", () => void shutdown("SIGTERM"));
    process.on("SIGINT", () => void shutdown("SIGINT"));
}

startServer().catch((err: unknown) => {
    console.error("Failed to start server:", err);
    process.exit(1);
});
