import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/jwt-auth.guard';
import { CreateReportPayload, ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Req() req: any, @Body() body: CreateReportPayload) {
    const userId = req?.user?.id ?? req?.user?.sub ?? null;
    return this.reportsService.createReport(userId, body);
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  listForAdmin(@Query('status') status?: string) {
    return this.reportsService.listReports(status);
  }

  @Patch('admin/:id/handle')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  handle(
    @Param('id') id: string,
    @Req() req: any,
    @Body()
    body: {
      status?: 'reviewed' | 'resolved' | 'dismissed';
      action?: string | null;
      handle_note?: string | null;
    },
  ) {
    const handlerId = req?.user?.id ?? req?.user?.sub ?? null;
    return this.reportsService.handleReport(id, handlerId, body);
  }
}