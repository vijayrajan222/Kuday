import http from "http";
import express from "express";
import cors from "cors";
import { connectMongo } from "@infrastructure/database/ConnectMongoDB";
import { seedDefaultPlans } from "@infrastructure/database/seedPlans";
import { seedCoLivingPlaybooks } from "@infrastructure/database/seedCoLivingPlaybooks";
import { runMigration } from "@infrastructure/database/migrations/migratePostAgreementSchema";
import { setupAppDependencies } from "@infrastructure/di/AppFactory";
import { globalErrorHandler } from "@presentation/middleware/ErrorHandlerMiddleware";

async function startServer(): Promise<void> {
    console.log("Waiting for database connection...");
    await connectMongo();
    await seedDefaultPlans();
    await seedCoLivingPlaybooks();
    await runMigration();

    const PORT = process.env.PORT || 3000;
    const app = express();

    // Enable CORS for frontend requests
    app.use(
        cors({
            origin: ["http://localhost:5173", "http://localhost:3000"],
            credentials: true,
        })
    );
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

    // we need to create http server explicitly to create a server and pass it to socket gateway we are calling it outsdie 
    //because we want both the socket and the express to use the same server 
    const server = http.createServer(app);
    socketGateway.init(server);

    server.listen(PORT, () => {
        console.log(`Server is running with Socket.io on port ${PORT}`);
    });
}

startServer().catch((err: unknown) => {
    console.error("Failed to start server:", err);
});
