import { DataSource } from 'typeorm';
export declare class TagsService {
    private readonly dataSource;
    constructor(dataSource: DataSource);
    findAll(): Promise<{
        success: boolean;
        data: any;
    }>;
}
