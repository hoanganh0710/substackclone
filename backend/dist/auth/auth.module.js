"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const jwt_1 = require("@nestjs/jwt");
const typeorm_1 = require("@nestjs/typeorm");
const user_entity_1 = require("../entities/user.entity");
const role_entity_1 = require("../entities/role.entity");
const refresh_token_entity_1 = require("../entities/refresh-token.entity");
const auth_controller_1 = require("./auth.controller");
const auth_service_1 = require("./auth.service");
const mail_service_1 = require("./mail.service");
const jwt_auth_guard_1 = require("./jwt-auth.guard");
let AuthModule = class AuthModule {
};
exports.AuthModule = AuthModule;
exports.AuthModule = AuthModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([user_entity_1.User, role_entity_1.Role, refresh_token_entity_1.RefreshToken]),
            jwt_1.JwtModule.registerAsync({
                imports: [config_1.ConfigModule],
                inject: [config_1.ConfigService],
                useFactory: (config) => {
                    const secret = (config.get('JWT_SECRET') || '').trim() || (0, jwt_auth_guard_1.getJwtSecret)();
                    return {
                        secret,
                        signOptions: {
                            expiresIn: '15m',
                            issuer: config.get('JWT_ISSUER') || jwt_auth_guard_1.JWT_ISSUER,
                            audience: config.get('JWT_AUDIENCE') || jwt_auth_guard_1.JWT_AUDIENCE,
                        },
                    };
                },
            }),
        ],
        controllers: [auth_controller_1.AuthController],
        providers: [
            auth_service_1.AuthService,
            mail_service_1.MailService,
            jwt_auth_guard_1.JwtAuthGuard,
            jwt_auth_guard_1.OptionalJwtAuthGuard,
            jwt_auth_guard_1.RolesGuard,
        ],
        exports: [
            auth_service_1.AuthService,
            jwt_1.JwtModule,
            jwt_auth_guard_1.JwtAuthGuard,
            jwt_auth_guard_1.OptionalJwtAuthGuard,
            jwt_auth_guard_1.RolesGuard,
        ],
    })
], AuthModule);
//# sourceMappingURL=auth.module.js.map