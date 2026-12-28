import { NotesService } from './notes.service';
import { CreateNoteDto } from './dto/create-note.dto';
export declare class NotesController {
    private readonly notesService;
    constructor(notesService: NotesService);
    findAll(authorId?: string): Promise<{
        success: boolean;
        data: import("./notes.service").NoteItem[];
    }>;
    create(dto: CreateNoteDto, req: any, headerUserId?: string): Promise<{
        success: boolean;
        data: import("./notes.service").NoteItem;
    }>;
    remove(id: number, req: any, headerUserId?: string): Promise<{
        success: boolean;
        data: {
            deleted: boolean;
            id: number;
        };
    }>;
}
