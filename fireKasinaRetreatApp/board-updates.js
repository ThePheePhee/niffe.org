export function boardUpdates(sources, onChange) {
  let connection;
  const cursors = /* @__PURE__ */ new Map();
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  async function listen(source, signal) {
    let retry = 1e3;
    while (!signal.aborted) {
      const request = new AbortController();
      const abort = () => request.abort();
      signal.addEventListener("abort", abort, { once: true });
      const timeout = setTimeout(abort, 24e3);
      try {
        const url = new URL(source.url, location.href);
        const since = cursors.get(url.href);
        const key = url.href;
        if (since) url.searchParams.set("since", since);
        const response = await fetch(url, {
          headers: source.headers,
          cache: "no-store",
          credentials: url.origin === location.origin ? "same-origin" : "omit",
          signal: request.signal
        });
        if (!response.ok) throw new Error("Change feed unavailable");
        const { cursor } = await response.json();
        if (signal.aborted) break;
        if (typeof cursor !== "string" || !cursor) throw new Error("Missing change cursor");
        if (cursor !== since) {
          cursors.set(key, cursor);
          onChange();
        }
        retry = 1e3;
      } catch {
        if (signal.aborted) break;
        await delay(retry);
        retry = Math.min(retry * 2, 8e3);
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener("abort", abort);
      }
    }
  }
  return function connect(enabled) {
    if (!enabled) {
      connection == null ? void 0 : connection.abort();
      connection = null;
      return;
    }
    if (connection || !sources.length) return;
    connection = new AbortController();
    for (const source of sources) listen(source, connection.signal);
  };
}
