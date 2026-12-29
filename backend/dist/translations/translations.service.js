"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TranslationsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const language_entity_1 = require("../entities/language.entity");
const ui_translation_entity_1 = require("../entities/ui-translation.entity");
let TranslationsService = class TranslationsService {
    langRepo;
    transRepo;
    constructor(langRepo, transRepo) {
        this.langRepo = langRepo;
        this.transRepo = transRepo;
    }
    async getByCode(code) {
        const lang = await this.langRepo.findOne({ where: { code, is_active: true } });
        if (!lang) {
            throw new common_1.NotFoundException(`Ngôn ngữ "${code}" không tồn tại hoặc đang tắt.`);
        }
        const items = await this.transRepo.find({ where: { language_id: lang.id } });
        const translations = {};
        for (const item of items) {
            translations[item.translation_key] = item.translation_value;
        }
        return { code: lang.code, name: lang.name, translations };
    }
};
exports.TranslationsService = TranslationsService;
exports.TranslationsService = TranslationsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(language_entity_1.Language)),
    __param(1, (0, typeorm_1.InjectRepository)(ui_translation_entity_1.UiTranslation)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository])
], TranslationsService);
//# sourceMappingURL=translations.service.js.map