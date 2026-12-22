// Shared with the Express host so each pack has a stable URL and metadata.
export const packs = [
  {
    slug: 'travel', title: 'Travel essentials', paper: '#fae7da',
    description: 'Plan a travel checklist with artwork for identity checks, luggage tracking and getting online away from home.',
    keys: ['travel-id', 'bag-tracker', 'pocket-router', 'location-pin', 'public-wifi', 'device-lock'],
  },
  {
    slug: 'shopping', title: 'Online shopping', paper: '#e2eee7',
    description: 'Walk through a purchase from spotting a suspicious storefront to paying and keeping the receipt.',
    keys: ['fake-store', 'tap-to-pay', 'digital-receipt', 'suspicious-link', 'phishing', 'two-factor'],
  },
  {
    slug: 'work', title: 'Remote work', paper: '#e4e9fa',
    description: 'Put together a team handbook covering video meetings, private messages, file transfers and backups.',
    keys: ['video-meeting', 'secure-chat', 'external-drive', 'file-transfer', 'cloud-backup', 'webcam-cover'],
  },
  {
    slug: 'social', title: 'Social privacy', paper: '#f4ebcf',
    description: 'Illustrate a privacy workshop about profile visibility, conversations and everyday sharing choices.',
    keys: ['hidden-profile', 'vanishing-message', 'muted-mic', 'anonymous', 'cookie-controls', 'spam-call'],
  },
];

export const packPath = pack => '/packs/' + pack.slug;
