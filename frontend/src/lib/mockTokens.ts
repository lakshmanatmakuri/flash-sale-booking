/** The backend's MockPaymentProvider outcomes. A real provider SDK would produce a token in the browser instead. */
export const MOCK_TOKENS = [
    { value: 'tok_success', label: 'Succeeds' },
    { value: 'tok_declined', label: 'Card declined' },
    { value: 'tok_processing', label: 'Pending: provider finishes later' },
    { value: 'tok_timeout_charged', label: 'Provider timeout, but the money WAS charged' },
    { value: 'tok_timeout_lost', label: 'Provider timeout, request was lost' },
] as const