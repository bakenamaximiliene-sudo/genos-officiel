import { describe, expect, it } from "vitest";
import { resolveGenres, stylesFor } from "@/lib/studio-options";
describe("studio options", () => {
  it("types depend on category", () => {
    expect(stylesFor("drama")).toEqual(["3D", "Cartoon", "Cinématique"]);
    expect(stylesFor("anime")).toEqual(["Japonais", "3D", "Cartoon"]);
    expect(stylesFor("cartoon")).toEqual(["Cartoon", "3D", "Lego"]);
  });
  it("Mixte means every genre", () => {
    expect(resolveGenres(["Mixte"])).toEqual(["Aventure", "Crime", "Action", "Passion", "Amour et trahison"]);
    expect(resolveGenres(["Crime"])).toEqual(["Crime"]);
  });
});
