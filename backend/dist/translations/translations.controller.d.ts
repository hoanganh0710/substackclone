import { TranslationsService } from './translations.service';
export declare class TranslationsController {
    private readonly translationsService;
    constructor(translationsService: TranslationsService);
    getTranslations(code?: string): Promise<{
        code: string;
        name: string;
        translations: Record<string, string>;
    }>;
}
