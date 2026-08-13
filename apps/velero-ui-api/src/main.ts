import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import express from 'express';
import { join } from 'path';
import { AppModule } from './app/app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix);

  const staticDir =
    process.env.VELERO_UI_STATIC_DIR ||
    join(__dirname, '../frontend');

  const expressApp = app.getHttpAdapter().getInstance();

  expressApp.use(express.static(staticDir));

  expressApp.get(/^(?!\/api).*/, (_req: express.Request, res: express.Response) => {
    res.sendFile(join(staticDir, 'index.html'));
  });

  const port = process.env.PORT || 3000;

  await app.listen(port, process.env.HOSTNAME || '0.0.0.0');

  Logger.log(
    `🚀 Application is running on: http://localhost:${port}`,
  );
}

bootstrap();
