import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BloggerRequestsController } from './blogger-requests.controller';
import { BloggerRequestsService } from './blogger-requests.service';

@Module({
  imports: [AuthModule],
  controllers: [BloggerRequestsController],
  providers: [BloggerRequestsService],
  exports: [BloggerRequestsService],
})
export class BloggerRequestsModule {}
