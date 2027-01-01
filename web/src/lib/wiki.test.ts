import { describe, expect, it } from "vitest";
import { DEFAULT_WIKI_URL, extractWikiLinks, internalWikiFindPath, normalizeWikiUrl, wikiFindUrl, wikiHomeUrl } from "./wiki";

describe("wiki helpers", () => {
  it("defaults wiki URL to empty and validates external URLs", () => {
    expect(DEFAULT_WIKI_URL).toBe("");
    expect(normalizeWikiUrl()).toBe("");
    expect(normalizeWikiUrl(null)).toBe("");
    expect(normalizeWikiUrl("")).toBe("");
    expect(normalizeWikiUrl("https://wiki.example.com///")).toBe("https://wiki.example.com");
    expect(normalizeWikiUrl("javascript:alert(1)")).toBe("");
  });

  it("routes wiki lookups to internal workspace wiki by default or explicit external URL", () => {
    expect(wikiHomeUrl(undefined)).toBeNull();
    expect(wikiHomeUrl("https://wiki.example.com")).toBe("https://wiki.example.com/wiki");
    expect(internalWikiFindPath("personal", "김대리")).toBe(
      "/w/personal/wiki?find=%EA%B9%80%EB%8C%80%EB%A6%AC",
    );
    expect(wikiFindUrl(undefined, "Architecture", "personal")).toBe(
      "/w/personal/wiki?find=Architecture",
    );
    expect(wikiFindUrl("https://wiki.example.com/", "김대리", "personal")).toBe(
      "https://wiki.example.com/wiki/find?q=%EA%B9%80%EB%8C%80%EB%A6%AC",
    );
    expect(wikiFindUrl("", "   ", "personal")).toBeNull();
  });

  it("extracts unique [[wikilink]] targets from text", () => {
    expect(extractWikiLinks("[[민수]]에게 요청 · [[하늘상사|하늘]] 확인 · [[민수]]")).toEqual([
      "민수",
      "하늘상사",
    ]);
  });
});
