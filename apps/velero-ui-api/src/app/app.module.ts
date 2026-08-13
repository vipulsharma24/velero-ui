import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { VeleroModule } from '../velero/velero.module';

@Module({
  imports: [VeleroModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
