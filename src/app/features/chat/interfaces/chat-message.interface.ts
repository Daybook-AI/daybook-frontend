export type ChatRole = 'USER' | 'ASSISTANT';

export interface IChatMessage {
    id: number;
    role: ChatRole;
    content: string;
    createdAt: Date | string;
    status?: 'sending' | 'streaming' | 'sent' | 'error' | 'stopped';
}

export type IChatStreamEvent =
    | {
        event: 'meta';
        data: {
            conversation: IChatConversation;
            userMessage: IChatMessage;
        };
    }
    | {
        event: 'delta';
        data: {
            text: string;
        };
    }
    | {
        event: 'title';
        data: {
            conversation: IChatConversation;
        };
    }
    | {
        event: 'done';
        data: {
            conversation: IChatConversation;
            assistantMessage: IChatMessage;
        };
    }
    | {
        event: 'error';
        data: {
            message: string;
        };
    };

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