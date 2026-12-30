import {
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  private resolveUserId(req: any, headerUserId?: string) {
    return (
      req?.user?.id ??
      req?.user?.sub ??
      req?.user?.userId ??
      headerUserId
    );
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  list(
    @Req() req: any,
    @Headers('x-user-id') headerUserId?: string,
    @Query('lang') lang?: string,
  ) {
    const userId = this.resolveUserId(req, headerUserId);
    return this.notificationsService.getNotifications(userId, lang);
  }

  @Patch('read-all')
  @UseGuards(OptionalJwtAuthGuard)
  markAllRead(
    @Req() req: any,
    @Headers('x-user-id') headerUserId?: string,
  ) {
    const userId = this.resolveUserId(req, headerUserId);
    return this.notificationsService.markAllRead(userId);
  }

  @Patch(':id/read')
  @UseGuards(OptionalJwtAuthGuard)
  markRead(
    @Param('id') id: string,
    @Req() req: any,
    @Headers('x-user-id') headerUserId?: string,
  ) {
    const userId = this.resolveUserId(req, headerUserId);
    return this.notificationsService.markRead(userId, id);
  }
} 