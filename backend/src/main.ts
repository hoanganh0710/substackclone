import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import helmet from 'helmet';
import * as express from 'express';
import { getJwtSecret } from './auth/jwt-auth.guard';

async function bootstrap() {
  getJwtSecret();

  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');

  app.use(helmet({ crossOriginResourcePolicy: false }));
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

  const allowedOrigins = Array.from(
    new Set([
      ...defaultOrigins,
      ...(process.env.CORS_ORIGINS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ]),
  );

  app.enableCors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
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
