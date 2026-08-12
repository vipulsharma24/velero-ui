import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'node:path';

import { AppController } from './app.controller';
import { AppService } from './app.service';

const frontendPath =
  process.env.VELERO_UI_STATIC_DIR ??
  join(process.cwd(), '../velero-ui/dist');

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: frontendPath,
      exclude: ['/api/{*path}'],
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
