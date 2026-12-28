import { DataSource } from 'typeorm';
import { CreateNoteDto } from './dto/create-note.dto';
export interface NoteItem {
    id: number;
    author_id: number;
    content: string;
    image_url: string | null;
    source_post: {
        id: number | null;
        title: string;
        slug: string;
        author_name: string;
    } | null;
    created_at: string;
}
export declare class NotesService {
    private readonly dataSource;
    constructor(dataSource: DataSource);
    private parseSourcePost;
    private mapRow;
    findAll(authorId?: number): Promise<NoteItem[]>;
    create(authorId: number, dto: CreateNoteDto): Promise<NoteItem>;
    remove(id: number, currentUserId: number): Promise<{
        deleted: boolean;
        id: number;
    }>;
}
