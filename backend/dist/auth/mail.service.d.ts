import { ConfigService } from '@nestjs/config';
export declare class MailService {
    private readonly config;
    private readonly logger;
    private transporter;
    private smtpFrom;
    constructor(config: ConfigService);
    sendOtpEmail(to: string, otp: string): Promise<{
        sent: boolean;
        error?: string;
    }>;
}
