import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from '../auth/jwt-auth.guard';
import {
  type CreateLanguageDto,
  LanguagesService,
  type UpdateLanguageDto,
} from './languages.service';

@Controller('languages')
export class LanguagesController {
  constructor(private readonly languagesService: LanguagesService) {}

  @Get()
  findAll(@Query('active') active?: string) {
    const onlyActive = active === '1' || active === 'true';
    return this.languagesService.findAll(!onlyActive);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(@Body() body: CreateLanguageDto) {
    return this.languagesService.create(body);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  patch(@Param('id') id: string, @Body() body: UpdateLanguageDto) {
    return this.languagesService.update(id, body);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  put(@Param('id') id: string, @Body() body: UpdateLanguageDto) {
    return this.languagesService.update(id, body);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  remove(@Param('id') id: string) {
    return this.languagesService.remove(id);
  }
}