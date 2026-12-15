import { isSpam } from "../../src/toolbox/spam";
import { filterSchema } from "../../src/toolbox/schema/filter";

describe("spam", () => {
	const box = (filter: string) => ({ filter });

	describe("disguises", () => {
		it.each([
			["Giveaway"],
			["g1veaway"],
			["giiiveaaaway"],
			["gïvéàwày"],
			["ｇｉｖｅａｗａｙ"],
			["GIVEAWAY!!!"],
			["(giveaway)"],
			["giveaway.com"],
			["win a giveaway"],
		])("should catch %s", (text) => expect(isSpam(box("giveaway"), [text])).toBe(true));

		it.each([["(asino"], ["c@$!n0"], ["саsіnо"], ["C4S|N0"]])("should catch %s as casino", (text) =>
			expect(isSpam(box("casino"), [text])).toBe(true),
		);

		it("should treat l like i", () => expect(isSpam(box("lottery"), ["1ottery"])).toBe(true));

		it("should catch letters from other scripts", () => expect(isSpam(box("スパム"), ["スパム!"])).toBe(true));
	});

	describe("words", () => {
		it("should only match whole words", () => expect(isSpam(box("ass"), ["a classy assessment"])).toBe(false));

		it("should catch repeated letters", () => expect(isSpam(box("casino"), ["caaasssino"])).toBe(true));

		it("should not catch fewer repeated letters", () => expect(isSpam(box("ass"), ["as it is"])).toBe(false));

		it("should not catch a spaced out word", () => expect(isSpam(box("casino"), ["c a s i n o"])).toBe(false));

		it("should match a phrase of consecutive words", () =>
			expect(isSpam(box("free money"), ["get FREE, money!"])).toBe(true));

		it("should not match a phrase of separated words", () =>
			expect(isSpam(box("free money"), ["free hugs, no money"])).toBe(false));
	});

	describe("wildcards", () => {
		it.each([
			["cas*", "casinos"],
			["cas*", "cas"],
			["*ino", "casino"],
			["c*s*o", "casino"],
			["free * money", "free easy money"],
		])("should match %s against %s", (filter, text) => expect(isSpam(box(filter), [text])).toBe(true));

		it.each([
			["*ino", "casinos"],
			["c*s*o", "cosy"],
			["*ino*", "casin"],
			["free * money", "free money"],
		])("should not match %s against %s", (filter, text) => expect(isSpam(box(filter), [text])).toBe(false));

		it("should ignore a line that is only wildcards", () => expect(isSpam(box("* *"), ["anything"])).toBe(false));

		it("should not treat regex syntax as special", () => expect(isSpam(box("c.*o"), ["casino"])).toBe(false));

		it("should be quick with many wildcards", () => {
			const start = Date.now();
			isSpam(box("*a*a*a*a*a*a*a*a*b\n".repeat(200)), ["a".repeat(2000)]);
			expect(Date.now() - start).toBeLessThan(1000);
		});
	});

	describe("isSpam", () => {
		it("should not flag anything with an empty filter", () =>
			expect(isSpam(box(""), ["casino", '<a href="x">'])).toBe(false));

		it("should flag a phrase in any text", () => expect(isSpam(box("casino"), ["hello", "casino bob"])).toBe(true));

		it("should flag a phrase on any line", () =>
			expect(isSpam(box("giveaway\r\n\n  casino  \n"), ["casino"])).toBe(true));

		it("should not flag clean text", () => expect(isSpam(box("giveaway\ncasino"), ["hello there"])).toBe(false));

		it("should ignore a phrase with nothing left after normalising", () =>
			expect(isSpam(box("..."), ["hello"])).toBe(false));

		it.each(['<a href="https://example.com">hi</a>', "< A HREF=x>", "<p href = 'x'>"])(
			"should flag the link %s with href",
			(text) => expect(isSpam(box("href"), [text])).toBe(true),
		);

		it.each(["a b", "<abbr>", "hrefs"])("should not flag %s with href", (text) =>
			expect(isSpam(box("href"), [text])).toBe(false),
		);
	});

	describe("filterSchema", () => {
		it("should trim and drop empty lines", () =>
			expect(filterSchema.parse({ filter: "  giveaway \r\n\ncas*\n" })).toEqual({
				filter: "giveaway\ncas*",
			}));

		it("should reject a filter that is too long", () =>
			expect(filterSchema.safeParse({ filter: "a".repeat(100000) }).success).toBe(false));
	});
});
