// A parked request returns when a shared revision changes. Keep the cursor
// private to each subscription so a reconnect catches changes made in between.
export function boardUpdates(sources, onChange) {
  let connection;
  const cursors = new Map();
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function listen(source, signal) {
    let retry = 1000;
    while (!signal.aborted) {
      const request = new AbortController();
      const abort = () => request.abort();
      signal.addEventListener('abort',abort,{once:true});
      const timeout = setTimeout(abort,24000);
      try {
        const url = new URL(source.url, location.href);
        const since = cursors.get(url.href);
        const key = url.href;
        if (since) url.searchParams.set('since', since);
        const response = await fetch(url, {headers:source.headers, cache:'no-store',
          credentials:url.origin === location.origin ? 'same-origin' : 'omit',
          signal:request.signal});
        if (!response.ok) throw new Error('Change feed unavailable');
        const {cursor} = await response.json();
        if (signal.aborted) break;
        if (typeof cursor !== 'string' || !cursor) throw new Error('Missing change cursor');
        if (cursor !== since) {
          cursors.set(key, cursor);
          onChange();
        }
        retry = 1000;
      } catch {
        if (signal.aborted) break;
        await delay(retry);
        retry = Math.min(retry * 2, 8000);
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener('abort',abort);
      }
    }
  }
  return function connect(enabled) {
    if (!enabled) {
      connection?.abort();
      connection = null;
      return;
    }
    if (connection || !sources.length) return;
    connection = new AbortController();
    for (const source of sources) listen(source, connection.signal);
  };
}
