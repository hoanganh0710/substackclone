"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
const helmet_1 = require("helmet");
const express = require("express");
const jwt_auth_guard_1 = require("./auth/jwt-auth.guard");
async function bootstrap() {
    (0, jwt_auth_guard_1.getJwtSecret)();
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    app.setGlobalPrefix('api');
    app.use((0, helmet_1.default)({ crossOriginResourcePolicy: false }));
    app.use(express.json({ limit: '2mb' }));
    app.use(express.urlencoded({ extended: true, limit: '2mb' }));
    const defaultOrigins = [
        'https://mikhangduong.id.vn',
        'https://hoanganh0710.github.io',
        'http://localhost:4200',
        'http://127.0.0.1:4200',
        'http://localhost:5500',
        'http://127.0.0.1:5500',
        'http://localhost:3000',
        'http://localhost:4000',
    ];
    const allowedOrigins = Array.from(new Set([
        ...defaultOrigins,
        ...(process.env.CORS_ORIGINS || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
    ]));
    app.enableCors({
        origin(origin, cb) {
            if (!origin || allowedOrigins.includes(origin))
                return cb(null, true);
            return cb(new Error('Origin không được phép bởi CORS.'), false);
        },
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: [
            'Content-Type',
            'Authorization',
            'x-user-id',
            'x-user-role',
            'x-user-lang',
        ],
    });
    const port = Number(process.env.PORT || 3000);
    await app.listen(port);
    console.log(`[Backend] Listening on http://127.0.0.1:${port}/api`);
}
bootstrap();
//# sourceMappingURL=main.js.map