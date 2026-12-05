import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { AppConstants } from "../constants/app.constants";
import { IChatConversation, IChatThreadResponse } from "../../features/chat/interfaces/chat-message.interface";
import { IApiResponse } from "../../features/auth/interfaces/auth.interface";

@Injectable({ providedIn: 'root' })
export class ChatService {
    private readonly _httpClient = inject(HttpClient);
    private readonly _apiUrl = `${AppConstants.domain}/chat`;

    getConversations(): Observable<IApiResponse<IChatConversation[]>> {
        return this._httpClient.get<IApiResponse<IChatConversation[]>>(`${this._apiUrl}/conversations`);
    }

    getConversation(conversationId: number): Observable<IApiResponse<IChatThreadResponse>> {
        return this._httpClient.get<IApiResponse<IChatThreadResponse>>(`${this._apiUrl}/conversations/${conversationId}`);
    }

    sendMessage(content: string, conversationId: number | null = null): Observable<IApiResponse<IChatThreadResponse>> {
        return this._httpClient.post<IApiResponse<IChatThreadResponse>>(`${this._apiUrl}/message`, { content, conversationId });
    }

    renameConversation(id: number, title: string): Observable<IApiResponse<IChatConversation>> {
        return this._httpClient.patch<IApiResponse<IChatConversation>>(`${this._apiUrl}/conversations/${id}`, { title });
    }

    deleteConversation(id: number): Observable<IApiResponse<{ success: boolean }>> {
        return this._httpClient.delete<IApiResponse<{ success: boolean }>>(`${this._apiUrl}/conversations/${id}`);
    }
}