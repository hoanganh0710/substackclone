"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const typeorm_1 = require("@nestjs/typeorm");
const role_entity_1 = require("./entities/role.entity");
const user_entity_1 = require("./entities/user.entity");
const language_entity_1 = require("./entities/language.entity");
const ui_translation_entity_1 = require("./entities/ui-translation.entity");
const post_entity_1 = require("./entities/post.entity");
const refresh_token_entity_1 = require("./entities/refresh-token.entity");
const auth_module_1 = require("./auth/auth.module");
const translations_module_1 = require("./translations/translations.module");
const admin_module_1 = require("./admin/admin.module");
const posts_module_1 = require("./posts/posts.module");
const users_controller_1 = require("./users/users.controller");
const users_service_1 = require("./users/users.service");
const follows_module_1 = require("./follows/follows.module");
const notifications_module_1 = require("./notifications/notifications.module");
const reports_module_1 = require("./reports/reports.module");
const publications_module_1 = require("./publications/publications.module");
const categories_module_1 = require("./categories/categories.module");
const tags_module_1 = require("./tags/tags.module");
const notes_module_1 = require("./notes/notes.module");
const interactions_module_1 = require("./interactions/interactions.module");
const blogger_requests_module_1 = require("./blogger-requests/blogger-requests.module");
const languages_module_1 = require("./languages/languages.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({ isGlobal: true }),
            typeorm_1.TypeOrmModule.forRootAsync({
                imports: [config_1.ConfigModule],
                inject: [config_1.ConfigService],
                useFactory: (config) => ({
                    type: 'mysql',
                    host: config.get('DB_HOST', '127.0.0.1'),
                    port: Number(config.get('DB_PORT', 3306)),
                    username: config.get('DB_USER', 'root'),
                    password: config.get('DB_PASSWORD', ''),
                    database: config.get('DB_NAME', 'blog_database'),
                    entities: [role_entity_1.Role, user_entity_1.User, language_entity_1.Language, ui_translation_entity_1.UiTranslation, post_entity_1.Post, refresh_token_entity_1.RefreshToken],
                    autoLoadEntities: true,
                    synchronize: false,
                }),
            }),
            typeorm_1.TypeOrmModule.forFeature([user_entity_1.User]),
            auth_module_1.AuthModule,
            translations_module_1.TranslationsModule,
            admin_module_1.AdminModule,
            posts_module_1.PostsModule,
            follows_module_1.FollowsModule,
            notifications_module_1.NotificationsModule,
            reports_module_1.ReportsModule,
            publications_module_1.PublicationsModule,
            categories_module_1.CategoriesModule,
            tags_module_1.TagsModule,
            notes_module_1.NotesModule,
            interactions_module_1.InteractionsModule,
            blogger_requests_module_1.BloggerRequestsModule,
            languages_module_1.LanguagesModule,
        ],
        controllers: [users_controller_1.UsersController],
        providers: [users_service_1.UsersService],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map