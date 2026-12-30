import { DataSource } from 'typeorm';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
export declare class CategoriesService {
    private readonly dataSource;
    constructor(dataSource: DataSource);
    findAll(onlyActive?: boolean): Promise<{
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
