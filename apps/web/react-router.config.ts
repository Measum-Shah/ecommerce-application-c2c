import type { Config } from "@react-router/dev/config";

// Pages are rendered on the server so search engines and shared links can read them.
export default { ssr: true } satisfies Config;
