export type ChatRole = 'USER' | 'ASSISTANT';

export interface IChatMessage {
    id: number;
    role: ChatRole;
    content: string;
    createdAt: Date | string;
    status?: 'sending' | 'sent' | 'error' | 'stopped';
}

export interface IChatConversation {
    id: number;
    title: string;
    updatedAt: Date | string;
    messages?: IChatMessage[];
}

export interface ISendMessage {
    conversationId: number | null;
    content: string;
}

export interface IChatThreadResponse {
    conversation: IChatConversation;
    messages: IChatMessage[];
}