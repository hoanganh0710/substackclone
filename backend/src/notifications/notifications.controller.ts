import { Controller, Get, Headers, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  list(
    @Req() req: any,
    @Headers('x-user-id') headerUserId?: string,
    @Query('lang') lang?: string,
  ) {
    const userId = req?.user?.id ?? req?.user?.sub ?? req?.user?.userId ?? headerUserId;
    return this.notificationsService.getNotifications(userId, lang);
  }

  @Patch('read-all')
  @UseGuards(OptionalJwtAuthGuard)
  markAllRead(
    @Req() req: any,
    @Headers('x-user-id') headerUserId?: string,
  ) {
    const userId = req?.user?.id ?? req?.user?.sub ?? req?.user?.userId ?? headerUserId;
    return this.notificationsService.markAllRead(userId);
  }
}
