import { ChatMessageComposerComponent } from './chat-message-composer';

describe('ChatMessageComposerComponent rate limits', () => {
  it('keeps the draft and prevents sending during the cooldown', () => {
    const composer = new ChatMessageComposerComponent();
    const send = jasmine.createSpy('send');
    composer.sendMessage.subscribe(send);
    composer.draft = 'My message';
    composer.retrySeconds = 8;
    composer.submitMessage();
    expect(send).not.toHaveBeenCalled();
    expect(composer.draft).toBe('My message');
    composer.retrySeconds = 0;
    composer.submitMessage();
    expect(send).toHaveBeenCalledWith('My message');
  });

  it('restores a rejected message without discarding an existing draft', () => {
    const composer = new ChatMessageComposerComponent();
    composer.draft = 'Another thought';
    composer.restoredDraft = { content: 'Original message' };
    composer.ngOnChanges({ restoredDraft: {} as any });
    expect(composer.draft).toBe('Original message\nAnother thought');
  });
});
