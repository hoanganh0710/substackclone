import { Repository } from 'typeorm';
import { Language } from '../entities/language.entity';
import { UiTranslation } from '../entities/ui-translation.entity';
export declare class TranslationsService {
    private readonly langRepo;
    private readonly transRepo;
    constructor(langRepo: Repository<Language>, transRepo: Repository<UiTranslation>);
    getByCode(code: string): Promise<{
        code: string;
        name: string;
        translations: Record<string, string>;
    }>;
}
