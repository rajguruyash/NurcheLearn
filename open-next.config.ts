import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No incremental or tag cache: every page depends on the signed-in user and is rendered per request,
// so there is nothing to keep between requests. If you add static or revalidated pages, set a cache up:
// https://opennext.js.org/cloudflare/caching
export default defineCloudflareConfig({});
