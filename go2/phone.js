// Keep the WebGL viewport, touch coordinates and media queries in one landscape
// coordinate system even when the OS refuses orientation.lock (e.g. Safari).
if (window === window.top && (matchMedia('(pointer:coarse)').matches ||
    navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 900)) {
  const shell = new URL('./landscape.html', location.href)
  shell.searchParams.set('page', location.pathname.endsWith('/winter.html') ? 'winter' : 'island')
  shell.searchParams.set('query', location.search)
  shell.hash = location.hash
  location.replace(shell)
}
