import { DataSource } from 'typeorm';
export interface CreateLanguageDto {
    code: string;
    name?: string;
    name_vi?: string;
    name_en?: string;
    is_default?: boolean;
    is_active?: boolean;
}
export interface UpdateLanguageDto {
    code?: string;
    name?: string;
    name_vi?: string;
    name_en?: string;
    is_default?: boolean;
    is_active?: boolean;
}
export declare class LanguagesService {
    private readonly dataSource;
    constructor(dataSource: DataSource);
    private normalizeRow;
    findAll(includeInactive?: boolean): Promise<{
        success: boolean;
        data: {
            id: number;
            code: string;
            name: string;
            name_vi: string;
            name_en: string;
            is_default: boolean;
            is_active: boolean;
        }[];
    }>;
    create(dto: CreateLanguageDto): Promise<{
        success: boolean;
        message: string;
        data: {
            id: number;
            code: string;
            name: string;
            name_vi: string;
            name_en: string;
            is_default: boolean;
            is_active: boolean;
        };
    }>;
    update(id: string | number, dto: UpdateLanguageDto): Promise<{
        success: boolean;
        message: string;
        data: {
            id: number;
            code: string;
            name: string;
            name_vi: string;
            name_en: string;
            is_default: boolean;
            is_active: boolean;
        };
    }>;
    remove(id: string | number): Promise<{
        success: boolean;
        message: string;
    }>;
}
