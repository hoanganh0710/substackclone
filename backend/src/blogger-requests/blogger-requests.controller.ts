import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  JwtAuthGuard,
  type AuthenticatedActor,
} from '../auth/jwt-auth.guard';
import { BloggerRequestsService } from './blogger-requests.service';

@Controller('api/blogger-requests')
@UseGuards(JwtAuthGuard)
export class BloggerRequestsController {
  constructor(
    private readonly bloggerRequestsService: BloggerRequestsService,
  ) {}

  @Get('me')
  async getMyRequest(@CurrentUser() user: AuthenticatedActor) {
    const data = await this.bloggerRequestsService.getMyLatestRequest(user.id);
    return { success: true, data };
  }

  @Post()
  createRequest(
    @CurrentUser() user: AuthenticatedActor,
    @Body() body: { reason?: string },
  ) {
    return this.bloggerRequestsService.createRequest(user.id, body?.reason);
  }

  @Get()
  async listRequests(
    @CurrentUser() user: AuthenticatedActor,
    @Query('status') status?: string,
  ) {
    const data = await this.bloggerRequestsService.listRequests(user.id, status);
    return { success: true, data };
  }

  @Patch(':id/review')
  reviewRequest(
    @CurrentUser() user: AuthenticatedActor,
    @Param('id') id: string,
    @Body() body: { action: 'approved' | 'rejected' },
  ) {
    return this.bloggerRequestsService.reviewRequest(user.id, id, body?.action);
  }
}
