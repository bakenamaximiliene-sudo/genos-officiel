import { describe, expect, it } from "vitest";
import { translate, translateContentType } from "@/lib/language";

describe("GENOS language selection", () => {
  it("provides French and English labels for the app navigation", () => {
    expect(translate("fr", "nav.movieBox")).toBe("Movie Box");
    expect(translate("en", "nav.movieBox")).toBe("Movie Box");
    expect(translate("en", "home.feed")).toBe("The GENOS feed");
  });

  it("translates known content types without changing unknown values", () => {
    expect(translateContentType("anime", "en")).toBe("Anime");
    expect(translateContentType("unlisted-type", "fr")).toBe("unlisted-type");
  });
});
