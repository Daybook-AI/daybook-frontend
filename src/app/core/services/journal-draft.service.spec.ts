import { EMPTY_JOURNAL_DOCUMENT, extractJournalText } from './journal-draft.service';
import { IJournalDocument } from '../shared/interfaces/journal-document.interface';

describe('extractJournalText', () => {
  it('extracts text nested in journal document nodes', () => {
    const document: IJournalDocument = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'A thought' }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'continues here.' }],
        },
      ],
    };

    expect(extractJournalText(document)).toBe('A thought continues here.');
  });

  it('returns an empty string for an empty document', () => {
    expect(extractJournalText(EMPTY_JOURNAL_DOCUMENT)).toBe('');
  });
});
