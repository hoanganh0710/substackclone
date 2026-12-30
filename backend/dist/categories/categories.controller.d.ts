import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
export declare class CategoriesController {
    private readonly categoriesService;
    constructor(categoriesService: CategoriesService);
    findAll(active?: string): Promise<{
        success: boolean;
        data: any;
    }>;
    create(dto: CreateCategoryDto): Promise<{
        success: boolean;
        data: any;
    }>;
    update(id: number, dto: UpdateCategoryDto): Promise<{
        success: boolean;
        data: any;
    }>;
    remove(id: number): Promise<{
        success: boolean;
        message: string;
    }>;
}
