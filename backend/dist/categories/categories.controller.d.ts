import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
export declare class CategoriesController {
    private readonly categoriesService;
    constructor(categoriesService: CategoriesService);
    private assertAdmin;
    findAll(): Promise<{
        success: boolean;
        data: any;
    }>;
    create(req: any, dto: CreateCategoryDto): Promise<{
        success: boolean;
        data: any;
    }>;
    update(req: any, id: number, dto: UpdateCategoryDto): Promise<{
        success: boolean;
        data: any;
    }>;
    remove(req: any, id: number): Promise<{
        success: boolean;
        message: string;
    }>;
}
