import { HttpClient } from "@angular/common/http";
import { inject, Injectable, NgZone } from "@angular/core";
import { Observable, Subject, tap } from "rxjs";
import { AppConstants } from "../constants/app.constants";
import { AuthService } from "./auth.service";
import { IChatConversation, IChatStreamEvent, IChatThreadResponse } from "../../features/chat/interfaces/chat-message.interface";
import { IApiResponse } from "../../features/auth/interfaces/auth.interface";

export class ChatRateLimitError extends Error {
    constructor(readonly retryAfterSeconds: number) {
        super('You have reached the chat request limit.');
        this.name = 'ChatRateLimitError';
    }
}

@Injectable({ providedIn: 'root' })
export class ChatService {
    private readonly _httpClient = inject(HttpClient);
    private readonly _authService = inject(AuthService);
    private readonly _ngZone = inject(NgZone);
    private readonly _apiUrl = `${AppConstants.domain}/chat`;
    private readonly _generationStatusChanged = new Subject<void>();
    readonly generationStatusChanged$ = this._generationStatusChanged.asObservable();

    getConversations(): Observable<IApiResponse<IChatConversation[]>> {
        return this._httpClient.get<IApiResponse<IChatConversation[]>>(`${this._apiUrl}/conversations`);
    }

    getConversation(conversationId: number): Observable<IApiResponse<IChatThreadResponse>> {
        return this._httpClient.get<IApiResponse<IChatThreadResponse>>(`${this._apiUrl}/conversations/${conversationId}`);
    }

    sendMessage(content: string, conversationId: number | null = null): Observable<IApiResponse<IChatThreadResponse>> {
        return this._httpClient.post<IApiResponse<IChatThreadResponse>>(`${this._apiUrl}/message`, { content, conversationId }).pipe(
            tap({ next: () => this._generationStatusChanged.next(), error: () => this._generationStatusChanged.next() }),
        );
    }

    sendMessageStream(
        content: string,
        conversationId: number | null = null,
    ): Observable<IChatStreamEvent> {
        return new Observable<IChatStreamEvent>((subscriber) => {
            const abortController = new AbortController();

            const execute = async () => {
                const openStream = () =>
                    fetch(`${this._apiUrl}/message/stream`, {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ content, conversationId }),
                        signal: abortController.signal,
                    });

                let response = await openStream();

                if (response.status === 401) {
                    const refreshRes = await fetch(`${AppConstants.domain}/auth/refresh`, {
                        method: 'POST',
                        credentials: 'include',
                        signal: abortController.signal,
                    });
                    if (!refreshRes.ok) {
                        this._authService.clearSession();
                        throw new Error('Your session has expired. Please sign in again.');
                    }
                    response = await openStream();
                }

                if (response.status === 429) {
                    const header = Number(response.headers.get('Retry-After'));
                    let seconds = Number.isFinite(header) && header > 0 ? header : 0;
                    if (!seconds) {
                        try {
                            const body = await response.json();
                            seconds = Number(body.retryAfter);
                        } catch { /* Use the default window if no retry time was supplied. */ }
                    }
                    throw new ChatRateLimitError(
                        Number.isFinite(seconds) && seconds > 0 ? Math.min(3600, Math.ceil(seconds)) : 60,
                    );
                }
                if (!response.ok || !response.body) {
                    let message = 'Unable to send your message right now.';
                    try {
                        const errBody = await response.json();
                        if (typeof errBody?.message === 'string') {
                            message = errBody.message;
                        }
                    } catch {
                        // Ignore non-JSON error body
                    }
                    throw new Error(message);
                }

                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';

                while (true) {
                    const { value, done } = await reader.read();
                    if (done) {
                        break;
                    }

                    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

                    let boundary = buffer.indexOf('\n\n');
                    while (boundary !== -1) {
                        const rawEvent = buffer.slice(0, boundary);
                        buffer = buffer.slice(boundary + 2);
                        boundary = buffer.indexOf('\n\n');

                        const parsed = this._parseSseBlock(rawEvent);
                        if (parsed) {
                            this._ngZone.run(() => subscriber.next(parsed));
                        }
                    }
                }

                if (buffer.trim()) {
                    const parsed = this._parseSseBlock(buffer);
                    if (parsed) {
                        this._ngZone.run(() => subscriber.next(parsed));
                    }
                }

                this._ngZone.run(() => subscriber.complete());
            };

            execute().catch((error: unknown) => {
                if (abortController.signal.aborted) {
                    this._ngZone.run(() => subscriber.complete());
                    return;
                }
                this._ngZone.run(() => subscriber.error(error));
            });

            return () => {
                abortController.abort();
            };
        }).pipe(tap({
            next: (event) => {
                if (event.event === 'done' || event.event === 'error') this._generationStatusChanged.next();
            },
            error: () => this._generationStatusChanged.next(),
        }));
    }

    renameConversation(id: number, title: string): Observable<IApiResponse<IChatConversation>> {
        return this._httpClient.patch<IApiResponse<IChatConversation>>(`${this._apiUrl}/conversations/${id}`, { title });
    }

    deleteConversation(id: number): Observable<IApiResponse<{ success: boolean }>> {
        return this._httpClient.delete<IApiResponse<{ success: boolean }>>(`${this._apiUrl}/conversations/${id}`);
    }

    private _parseSseBlock(rawBlock: string): IChatStreamEvent | null {
        let eventName = 'message';
        const dataLines: string[] = [];

        for (const line of rawBlock.split('\n')) {
            if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim());
            }
        }

        if (dataLines.length === 0) {
            return null;
        }

        try {
            const data = JSON.parse(dataLines.join('\n'));
            return { event: eventName, data } as IChatStreamEvent;
        } catch {
            return null;
        }
    }
}
