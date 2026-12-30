import { DataSource } from 'typeorm';
export type ReportTargetType = 'post' | 'comment' | 'note';
export interface CreateReportPayload {
    target_type: ReportTargetType;
    target_id?: number | string | null;
    post_id?: number | string | null;
    comment_id?: number | string | null;
    note_id?: number | string | null;
    reason: string;
}
export declare class ReportsService {
    private readonly dataSource;
    constructor(dataSource: DataSource);
    private parseId;
    private resolveTarget;
    private getTableColumns;
    private resolveOffenderId;
    private softDeleteTarget;
    private ensureWarningsTable;
    private issueWarning;
    private banUser;
    createReport(reporterIdRaw: number | string | null, body: CreateReportPayload): Promise<{
        success: boolean;
        message: string;
        data: {
            id: any;
            reporter_id: number;
            target_type: ReportTargetType;
            target_id: number;
            reason: string;
            status: string;
        };
    }>;
    listReports(status?: string): Promise<{
        success: boolean;
        data: any[];
    }>;
    handleReport(reportIdRaw: string, handlerIdRaw: number | string | null, body: {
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
