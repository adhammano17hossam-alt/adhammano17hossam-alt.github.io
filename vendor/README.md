# Vendor

Local third-party bundles served directly from the site (no runtime CDN dependency).

| File | Version | Source | License |
| --- | --- | --- | --- |
| `supabase-js-2.121.0.min.js` | `@supabase/supabase-js@2.121.0` | `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js` | MIT |

`supabase-js-2.121.0.min.js` is the official UMD build. It is loaded with a plain `<script>` tag before the page scripts and exposes the global `supabase` namespace (`createClient`, etc.), which `supabase-client.js` uses. The file is unmodified apart from a license header comment.

To upgrade: download the new UMD build for the target version, save it here as `supabase-js-<version>.min.js`, update the `<script>` tags in the HTML pages and the import note in `supabase-client.js`.
