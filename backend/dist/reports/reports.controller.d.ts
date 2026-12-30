import { CreateReportPayload, ReportsService } from './reports.service';
export declare class ReportsController {
    private readonly reportsService;
    constructor(reportsService: ReportsService);
    create(req: any, body: CreateReportPayload): Promise<{
        success: boolean;
        message: string;
        data: {
            id: any;
            reporter_id: number;
            target_type: import("./reports.service").ReportTargetType;
            target_id: number;
            reason: string;
            status: string;
        };
    }>;
    listForAdmin(status?: string): Promise<{
        success: boolean;
        data: any[];
    }>;
    handle(id: string, req: any, body: {
        status?: 'reviewed' | 'resolved' | 'dismissed';
        action?: string | null;
        handle_note?: string | null;
    }): Promise<{
        success: boolean;
        message: string;
        data: {
            report_id: number;
            status: "reviewed" | "resolved" | "dismissed";
            action: string | null;
            offender_id: number | null;
            deleted_target: boolean;
            warned_user: boolean;
            banned_user: boolean;
        };
    }>;
}
