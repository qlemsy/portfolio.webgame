export const config = {
  name: 'Andy',
  role: 'Software and web developer',
  intro: 'I build clean interfaces and open-source tools.',
  about: [
    'I am a software and web developer based in Europe.',
    'I make clean interfaces and open-source tools. Cookies help me work.',
  ],
  help: ['Websites', 'Web apps and interfaces', 'Software tools'],

  telegram: 'andybtl',
  email: 'batalandrij@gmail.com',

  links: [
    { id: 'telegram', label: 'Telegram', handle: '@andybtl', url: 'https://t.me/andybtl' },
    { id: 'email', label: 'Email', handle: 'batalandrij@gmail.com', url: 'mailto:batalandrij@gmail.com', color: '#FFCF3F' },
    { id: 'github', label: 'GitHub', handle: 'qlemsy', url: 'https://github.com/qlemsy', color: '#FFFFFF' },
    { id: 'x', label: 'X', handle: '@Batyalaan', url: 'https://x.com/Batyalaan', color: '#FF9C8A' },
    { id: 'bluesky', label: 'Bluesky', handle: 'batalandrij.bsky.social', url: 'https://bsky.app/profile/batalandrij.bsky.social', color: '#A9C1FF' },
    { id: 'reddit', label: 'Reddit', handle: 'u/AndyBtl', url: 'https://www.reddit.com/user/AndyBtl', color: '#FFCF3F' },
  ],

  // Shown first. Public GitHub repositories are added after these automatically.
  projects: [
    {
      name: 'This portfolio',
      desc: 'A small 3D game made with Three.js: a quilt, a fluffy dog and a laptop you can walk on. Every model is generated in code.',
      lang: 'JavaScript',
      url: 'https://github.com/qlemsy/portfolio.webgame',
    },
  ],

  github: {
    user: 'qlemsy',
    showRepos: true,
    hide: ['qlemsy', 'portfolio.webgame'],
  },
};
