const paths = {
  settings: 'M4 7h3m5 0h8M4 17h8m5 0h3M7 4v6m10 4v6',
  profile: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-1a8 8 0 0 1 16 0v1',
  close: 'M6 6l12 12M18 6 6 18',
  left: 'm14 6-6 6 6 6',
  right: 'm10 6 6 6-6 6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  update: 'M20 7v5h-5m5 0a8 8 0 0 0-13-6M4 17v-5h5m-5 0a8 8 0 0 0 13 6',
  signIn: 'M14 4h6v16h-6M4 12h11m-4-4 4 4-4 4',
  lock: 'M6 10V8a6 6 0 0 1 12 0v2m-13 0h14v11H5z',
  clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
};

export function Icon({ name }: { name: keyof typeof paths | 'play' | 'blue' }) {
  if (name === 'blue') return <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 1.5c2.6 6.7 5.7 9.8 12.5 12.5-6.8 2.7-9.9 5.8-12.5 12.5C13.4 19.8 10.3 16.7 3.5 14 10.3 11.3 13.4 8.2 16 1.5Z"/><circle cx="26.2" cy="24.7" r="3" fill="currentColor"/></svg>;
  if (name === 'play') return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.8a1 1 0 0 0-1 1v12.4a1 1 0 0 0 1.5.9l11-6.2a1 1 0 0 0 0-1.8l-11-6.2a1 1 0 0 0-.5-.1Z"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
