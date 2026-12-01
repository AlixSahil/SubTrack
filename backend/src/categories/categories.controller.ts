import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CategoriesService } from './categories.service';

@ApiTags('Categories & Catalog')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'List all subscription categories' })
  @ApiResponse({ status: 200, description: 'Categories returned' })
  findAll() {
    return this.categoriesService.findAll();
  }

  @Get('catalog')
  @ApiOperation({ summary: 'Get the predefined subscription service catalog (no assumed pricing)' })
  @ApiResponse({ status: 200, description: 'Predefined service catalog returned' })
  getCatalog() {
    return this.categoriesService.getCatalog();
  }
}
