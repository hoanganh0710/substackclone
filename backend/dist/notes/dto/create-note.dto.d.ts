export declare class CreateNoteDto {
    content?: string;
    image_url?: string;
    source_post?: {
        id?: number | null;
        title?: string;
        slug?: string;
        author_name?: string;
    } | null;
}
