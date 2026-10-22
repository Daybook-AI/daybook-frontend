export type ChatRole = 'user' | 'assistant';

export interface IChatMessage {
    id: string;
    role: ChatRole;
    content: string;
    createdAt: Date;
    status?: 'sending' | 'sent' | 'error';
}

export interface IChatConversation {
    id: string;
    title: string;
    updatedAt: Date;
    messages: IChatMessage[];
}