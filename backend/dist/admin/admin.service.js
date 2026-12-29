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
exports.AdminService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const user_entity_1 = require("../entities/user.entity");
const post_entity_1 = require("../entities/post.entity");
const language_entity_1 = require("../entities/language.entity");
let AdminService = class AdminService {
    userRepo;
    postRepo;
    langRepo;
    constructor(userRepo, postRepo, langRepo) {
        this.userRepo = userRepo;
        this.postRepo = postRepo;
        this.langRepo = langRepo;
    }
    async listUsers() {
        const users = await this.userRepo.find({
            select: [
                'id',
                'role_id',
                'handle',
                'email',
                'display_name',
                'bio',
                'preferred_language',
                'banned_at',
                'ban_reason',
                'created_at',
            ],
            order: { id: 'DESC' },
        });
        return { success: true, users };
    }
    async toggleBan(userId, action, reason) {
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (!user)
            throw new common_1.NotFoundException('Không tìm thấy người dùng.');
        if (action === 'ban') {
            user.banned_at = new Date();
            user.ban_reason = reason?.trim() || 'Vi phạm điều khoản';
        }
        else {
            user.banned_at = null;
            user.ban_reason = null;
        }
        await this.userRepo.save(user);
        return {
            success: true,
            message: action === 'ban' ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.',
        };
    }
    async listPendingPosts() {
        const posts = await this.postRepo.find({
            where: { status: 'pending' },
            order: { created_at: 'DESC' },
        });
        return { success: true, posts };
    }
    async moderatePost(postId, status, adminId, rejectionReason) {
        const post = await this.postRepo.findOne({ where: { id: postId } });
        if (!post)
            throw new common_1.NotFoundException('Không tìm thấy bài viết.');
        post.status = status;
        post.reviewed_by = adminId || null;
        post.reviewed_at = new Date();
        post.reject_reason =
            status === 'rejected'
                ? rejectionReason?.trim() || 'Không đạt chuẩn kiểm duyệt'
                : null;
        if (status === 'published')
            post.published_at = new Date();
        await this.postRepo.save(post);
        return {
            success: true,
            message: `Bài viết chuyển sang trạng thái "${status}".`,
        };
    }
    async listLanguages() {
        const languages = await this.langRepo.find({ order: { id: 'ASC' } });
        return { success: true, languages };
    }
};
exports.AdminService = AdminService;
exports.AdminService = AdminService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(1, (0, typeorm_1.InjectRepository)(post_entity_1.Post)),
    __param(2, (0, typeorm_1.InjectRepository)(language_entity_1.Language)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], AdminService);
//# sourceMappingURL=admin.service.js.map