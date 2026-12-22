import { describe, expect, it } from "vitest";
import {
  extractTemplateLinks,
  extractTitle,
  extractVideoUrls,
  isAllowedVideoUrl,
  isCapCutPageUrl,
} from "@/lib/capcut/extract";

const PAGE = `
<html><head><title>Template Anime - CapCut</title>
<meta property="og:title" content="Edit Anime &amp; Shake">
<meta property="og:video" content="https://v16-capcutcdn.com/preview/abc.mp4?x=1&amp;y=2">
</head><body>
<a href="https://www.capcut.com/template-detail/anime-edit/123456">a</a>
<a href="https://www.capcut.com/template-detail/anime-edit/123456">doublon</a>
<a href="https://www.capcut.com/templates/velocity/789">b</a>
<a href="https://evil.example/template-detail/x/1">non</a>
<script>{"play":"https:\\/\\/v19.tiktokcdn.com\\/v\\/xyz.mp4"}</script>
</body></html>`;

describe("capcut extract", () => {
  it("trouve les templates connus, dédupliqués, capcut.com seulement", () => {
    expect(extractTemplateLinks(PAGE)).toEqual([
      "https://www.capcut.com/template-detail/anime-edit/123456",
      "https://www.capcut.com/templates/velocity/789",
    ]);
  });
  it("trouve la vidéo d'aperçu og:video puis les mp4 du HTML", () => {
    const v = extractVideoUrls(PAGE);
    expect(v[0]).toContain("v16-capcutcdn.com/preview/abc.mp4");
    expect(v.some((u) => u.includes("tiktokcdn.com"))).toBe(true);
  });
  it("refuse les hôtes non autorisés (anti-SSRF)", () => {
    expect(isCapCutPageUrl("https://www.capcut.com/template")).toBe(true);
    expect(isCapCutPageUrl("https://capcut.com.evil.example/template")).toBe(false);
    expect(isCapCutPageUrl("http://www.capcut.com/template")).toBe(false);
    expect(isAllowedVideoUrl("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isAllowedVideoUrl("https://v16-capcutcdn.com/a.mp4")).toBe(true);
  });
  it("lit le titre", () => {
    expect(extractTitle(PAGE)).toBe("Edit Anime & Shake");
  });
});
