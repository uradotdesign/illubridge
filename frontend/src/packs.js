// Shared with the Express host so each pack has a stable URL and metadata.
export const packs = [
  {
    slug: 'classroom', title: 'Digital classroom', paper: '#fae7ca',
    description: 'Put together a lesson about joining a class, taking notes, working in groups and checking sources.',
    keys: ['digital-notes', 'online-course', 'classroom-code', 'study-group', 'class-schedule', 'false-source'],
  },
  {
    slug: 'gaming', title: 'Online gaming', paper: '#dceaf8',
    description: 'Illustrate the online gaming experience from setting up a profile to chatting with teammates and reporting a player.',
    keys: ['player-card', 'gamepad', 'voice-chat', 'party-invite', 'game-save', 'report-player'],
  },
  {
    slug: 'identity', title: 'Account access', paper: '#e8e5fb',
    description: 'Explain sign-in options with a fingerprint scan, access badge, PIN pad and account recovery tools.',
    keys: ['access-pass', 'fingerprint', 'pin-pad', 'password-manager', 'security-key', 'account-recovery'],
  },
  {
    slug: 'home', title: 'Smart home', paper: '#f9e9ce',
    description: 'Map out a connected home with speakers, doorbells, lighting and the network that ties them together.',
    keys: ['smart-speaker', 'video-doorbell', 'connected-light', 'secure-network', 'firewall', 'system-update'],
  },
  {
    slug: 'files', title: 'Data protection', paper: '#dceeea',
    description: 'Follow a file from a private inbox to a locked folder, a database or an archive.',
    keys: ['archive-box', 'locked-folder', 'database', 'file-shredding', 'data-vault', 'encrypted-mail'],
  },
  {
    slug: 'browsing', title: 'Everyday browsing', paper: '#f9e2df',
    description: 'Show how reader mode, pop-up controls and quiet hours change the experience of browsing the web.',
    keys: ['focus-mode', 'reader-mode', 'popup-blocker', 'private-browsing', 'malware', 'screen-time'],
  },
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
