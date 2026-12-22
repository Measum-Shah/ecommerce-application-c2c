import { useEffect, useState } from "react";

/**
 * Email links carry their token after "#", which browsers never send to a
 * server. Null until the page has started, then empty if there is no token.
 * It is remembered, because sending the form clears the address bar.
 */
export function useLinkToken() {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setToken((known) => location.hash.slice(1) || known || "");
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  return token;
}
