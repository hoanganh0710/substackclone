import { type CreateLanguageDto, LanguagesService, type UpdateLanguageDto } from './languages.service';
export declare class LanguagesController {
    private readonly languagesService;
    constructor(languagesService: LanguagesService);
    findAll(active?: string): Promise<{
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
    create(body: CreateLanguageDto): Promise<{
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
    patch(id: string, body: UpdateLanguageDto): Promise<{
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
    put(id: string, body: UpdateLanguageDto): Promise<{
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
    remove(id: string): Promise<{
        success: boolean;
        message: string;
    }>;
}
