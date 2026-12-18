import { describe, it, expect } from "vitest"
import { hasCyrillic, transliterate } from "../lib/dy/translit"

// Scheme notes: Russian names use the RU passport table (г→g, и→i);
// names containing Ukrainian-only letters (і, ї, є, ґ) use the UA table
// (г→h, и→y). Ambiguous names default to the RU/international spelling.

describe("hasCyrillic", () => {
  it("detects Cyrillic letters", () => {
    expect(hasCyrillic("Гончаренко")).toBe(true)
    expect(hasCyrillic("Ігор")).toBe(true)
    expect(hasCyrillic("John O'Brien")).toBe(false)
    expect(hasCyrillic("Müller")).toBe(false)
    expect(hasCyrillic("")).toBe(false)
  })
})

describe("transliterate — Russian", () => {
  it("transliterates full names", () => {
    expect(transliterate("Гончаренко Игорь")).toBe("Goncharenko Igor")
    expect(transliterate("Шевченко Жанна")).toBe("Shevchenko Zhanna")
    expect(transliterate("Хаджиев Ринат")).toBe("Khadzhiev Rinat")
    expect(transliterate("Ольга Мельник")).toBe("Olga Melnik")
  })

  it("handles digraph capitals and rare letters", () => {
    expect(transliterate("Емельянов Щербаков")).toBe("Emelianov Shcherbakov")
    expect(transliterate("Эдуард Ёлкин")).toBe("Eduard Elkin")
    expect(transliterate("Крыжова")).toBe("Kryzhova")
  })

  it("keeps ALL-CAPS names fully uppercase", () => {
    expect(transliterate("ШУРОВА")).toBe("SHUROVA")
    expect(transliterate("ЩУКИН")).toBe("SHCHUKIN")
  })
})

describe("transliterate — Ukrainian", () => {
  it("uses the UA table when Ukrainian-only letters are present", () => {
    expect(transliterate("Дмитрішин")).toBe("Dmytrishyn")
    expect(transliterate("Гнатюк Ігор")).toBe("Hnatiuk Ihor")
    expect(transliterate("Євген Кравець")).toBe("Yevhen Kravets")
    expect(transliterate("Марія")).toBe("Mariia")
  })

  it("uses Ye/Yi/Y/Yu/Ya at the start of a word (KMU 2010)", () => {
    expect(transliterate("Володимир Єлізаров")).toBe("Volodymyr Yelizarov")
    expect(transliterate("Юрій Кривой")).toBe("Yurii Kryvoi")
    expect(transliterate("Юлія Хоске")).toBe("Yuliia Khoske")
    expect(transliterate("Ярослав Їжак")).toBe("Yaroslav Yizhak")
    expect(transliterate("Йосип Ярославів")).toBe("Yosyp Yaroslaviv")
    // Hyphenated parts start a new word; inside a word the short form stays.
    expect(transliterate("Анна-Юлія Ковалів")).toBe("Anna-Yuliia Kovaliv")
    expect(transliterate("Андрій Сукіясов")).toBe("Andrii Sukiiasov")
    expect(transliterate("ЄЛІЗАРОВ")).toBe("YELIZAROV")
  })

  it("applies the word-start Y to names without Ukrainian markers too", () => {
    // Sports listings write Yatsenko / Yakovlev, not the MID passport Ia-.
    expect(transliterate("Артем Яценко")).toBe("Artem Yatsenko")
    expect(transliterate("Юрий Яковлев")).toBe("Yurii Yakovlev")
    expect(transliterate("Ильин Майя")).toBe("Ilin Maiia")
  })

  it("drops apostrophes between Cyrillic letters", () => {
    expect(transliterate("Дем'ян")).toBe("Demian")
  })

  it("defaults ambiguous names to the international spelling", () => {
    // No і/ї/є/ґ markers — treated as Russian (г→g), the dominant
    // international spelling for both languages.
    expect(transliterate("Гончарук Богдан")).toBe("Goncharuk Bogdan")
  })
})

describe("transliterate — passthrough", () => {
  it("leaves non-Cyrillic text unchanged", () => {
    expect(transliterate("John O'Brien")).toBe("John O'Brien")
    expect(transliterate("Fernando Alonso 3")).toBe("Fernando Alonso 3")
  })

  it("transliterates only the Cyrillic part of mixed names", () => {
    expect(transliterate("Иван Smirnoff")).toBe("Ivan Smirnoff")
  })

  it("trims and collapses whitespace", () => {
    expect(transliterate("  Гончаренко   Игорь ")).toBe("Goncharenko Igor")
    expect(transliterate("   ")).toBe("")
  })
})
