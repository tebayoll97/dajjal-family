# Agent Dajjal Tools — Public Routing

## Canonical public routes

- Tools directory: \`/id/tools\` and \`/en/tools\`
- Image Compressor: \`/id/tools/image-compressor\` and \`/en/tools/image-compressor\`
- Background Remover: \`/id/tools/background-remover\` and \`/en/tools/background-remover\`
- Vocal & Instrument Separator: \`/id/tools/music-separator\` and \`/en/tools/music-separator\`\n- Auto Tap Macro: \`/id/tools/auto-tap\` and \`/en/tools/auto-tap\`

The public URL deliberately does not expose the internal \`df/agent-dajjal\` namespace. Tool implementations remain in their current App Router source directories and are rendered by concise public routes under \`app/tools\`.

## Compatibility

Former localized routes remain temporary HTTP 307 redirects:

- \`/id/df/agent-dajjal\` → \`/id/tools\`
- \`/id/df/agent-dajjal/tools\` → \`/id/tools\`
- \`/id/df/agent-dajjal/tools/image-compressor\` → \`/id/tools/image-compressor\`
- \`/id/df/agent-dajjal/tools/background-remover\` → \`/id/tools/background-remover\`
- \`/id/df/agent-dajjal/tools/music-separator\` → \`/id/tools/music-separator\`

The same redirects apply to \`/en\`. Query parameters are preserved. Keep these aliases during migration so existing bookmarks and external links continue to work.

## SEO and navigation

- Canonical and hreflang metadata point only to concise localized URLs.
- Sitemap lists published tool pages, not legacy redirect aliases.
- The tools directory and each tool's back link use the current explicit locale.
- Tool processing, worker paths, model caching, and local-file privacy behavior are documented per tool.
- Auto Tap configuration is sent to the native Android companion via `dajjalautotap://configure`; the website cannot send taps into another Android app by itself. The debug-signed preview APK is published as the rolling GitHub prerelease asset `auto-tap-preview` and is available from the Auto Tap page for controlled sideload testing.
