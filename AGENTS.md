<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Share photo/video masonry and accessible media lightboxes through `MediaMasonry` so Party and Events use consistent media handling.
- Render full Events and Party archives with `GalleryArchive` and `MediaMasonry` on unnested gallery routes so the existing content pages do not need to become layouts; reuse the same manifests to include all saved media.
- Persist Events and Party gallery manifests and uploads in separate `galleries/{variant}/` folders in existing `site-media` storage; reuse its public-read/admin-write policies rather than adding duplicate content tables.
- Mount route-aware, reduced-motion-aware scroll reveals once in the root; exclude admin and dialogs, use viewport-entry observation and fixed-size clipping so long content sections cannot stay hidden.
- Keep independent device hero uploads on existing `site-media` storage and `site_media` settings (`hero_video_url` for desktop, `mobile_hero_video_url` for mobile); share device selection through `hero-video` and expose both uploaders in Homepage navigation to preserve existing videos and avoid duplicate contracts.
- Keep `/wifi` as a standalone, privacy-first captive-portal screen; only the selected venue Wi-Fi provider can authorize guest network access.
- Load the Wi-Fi headline font from a local font package through global CSS so the captive portal makes no third-party font requests.
- Keep UniFi controller configuration server-only behind verified admin functions; encrypt credentials with Web Crypto and never return them to browsers, because controller keys grant network access.
- Use Ubiquiti's fixed cloud connector origin for UniFi admin connectivity checks; never send stored keys to arbitrary admin-supplied URLs, because this prevents credential exfiltration and private-network requests.
- Authorize Wi-Fi only through the official cloud connector after an exact trusted-edge venue IP match and live wireless GUEST/access-point verification; redirect parameters alone are forgeable.
- Store Wi-Fi guest names/email in admin-only `wifi_guests` only after access is granted, with optional unticked email and SMS consents (each with exact wording + timestamp as proof) never gating access; gate activation on admin privacy review, since provider retention cannot be guaranteed by website settings.
