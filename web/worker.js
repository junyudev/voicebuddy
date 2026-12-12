// voicebuddy.jyu.app: the static site in public/, and the /download/ links,
// which follow the current release's files on the download host
// (docs/features/release.md), so publishing a release never redeploys the site.
const DOWNLOADS = "https://dl.voicebuddy.jyu.app";
const desktop = (target) => ["voicebuddy/desktop/stable.json", (manifest) => manifest.release?.targets?.[target]?.url];
const FILES = {
  "/download/mac": desktop("macos-arm64-dmg"),
  "/download/windows": desktop("windows-x64-setup"),
  "/download/windows-arm64": desktop("windows-arm64-setup"),
  "/download/android": ["voicebuddy/android/stable.json", (manifest) => manifest.apk?.url],
};

export default {
  async fetch(request, env) {
    const file = FILES[new URL(request.url).pathname.replace(/\/$/, "")];
    if (!file) return env.ASSETS.fetch(request);
    const [key, url] = file;
    const manifest = await env.RELEASES.get(key);
    const target = manifest && url(await manifest.json());
    if (!target) {
      return new Response("VoiceBuddy can't be downloaded right now. Try again soon.", { status: 503 });
    }
    return Response.redirect(new URL(target, `${DOWNLOADS}/${key}`).href, 302);
  },
};
