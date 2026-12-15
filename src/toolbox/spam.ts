const lookalikes: Record<string, string> = {
	"@": "a",
	"4": "a",
	"8": "b",
	"(": "c",
	"3": "e",
	"9": "g",
	"1": "i",
	"!": "i",
	"|": "i",
	l: "i",
	"0": "o",
	"5": "s",
	$: "s",
	"7": "t",
	// cyrillic
	а: "a",
	в: "b",
	с: "c",
	е: "e",
	н: "h",
	і: "i",
	ј: "j",
	к: "k",
	м: "m",
	о: "o",
	р: "p",
	ѕ: "s",
	т: "t",
	х: "x",
	у: "y",
	// greek
	α: "a",
	ε: "e",
	ι: "i",
	κ: "k",
	ν: "v",
	ο: "o",
	ρ: "p",
	τ: "t",
};

// anything that is not a letter, digit, or lookalike
const separator = /[^\p{L}\p{N}@$(!|]+/u;
const wildcardSeparator = /[^\p{L}\p{N}@$(!|*]+/u;

// a run is a letter and how many times it repeats, so "caaasino" can match "casino" but "as" never matches "ass"
type Run = [string, number];

const fold = (text: string): string => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

const toRuns = (token: string): Run[] =>
	(token.match(/(.)\1*/gsu) ?? [])
		.map((run): Run => {
			const chars = Array.from(run);
			return [lookalikes[chars[0]] ?? chars[0], chars.length];
		})
		.filter(([char]) => /[\p{L}\p{N}]/u.test(char));

const trim = (token: string): string => token.replace(/^[^\p{L}\p{N}*]+|[^\p{L}\p{N}*]+$/gu, "");

// "(asino" is casino, but "hello!" is still hello
const toWords = (text: string): Run[][][] =>
	fold(text)
		.split(separator)
		.map((token) => [toRuns(token), toRuns(trim(token))].filter((word) => word.length))
		.filter((forms) => forms.length);

// each word is split on *, so cas* is [cas, nothing]
const toPhrase = (line: string): Run[][][] | null => {
	const phrase = fold(line)
		.split(wildcardSeparator)
		.map((token) => trim(token).split("*").map(toRuns))
		.filter((pieces) => pieces.length > 1 || pieces[0].length);
	return phrase.some((pieces) => pieces.some((piece) => piece.length)) ? phrase : null;
};

const fits = (word: Run[], piece: Run[], at: number): boolean =>
	piece.every(([char, count], offset) => word[at + offset]?.[0] === char && word[at + offset][1] >= count);

const matches = (pieces: Run[][], word: Run[]): boolean => {
	if (pieces.length === 1) {
		return pieces[0].length === word.length && fits(word, pieces[0], 0);
	}
	const [first, ...middle] = pieces;
	const last = middle.pop() as Run[];
	const end = word.length - last.length;
	if (end < first.length || !fits(word, first, 0) || !fits(word, last, end)) {
		return false;
	}
	let index = first.length;
	for (const piece of middle) {
		while (index + piece.length <= end && !fits(word, piece, index)) {
			index++;
		}
		if (index + piece.length > end) {
			return false;
		}
		index += piece.length;
	}
	return true;
};

const contains = (words: Run[][][], phrase: Run[][][]): boolean =>
	words.some((_, start) =>
		phrase.every((pieces, offset) => words[start + offset]?.some((word) => matches(pieces, word))),
	);

export const toLines = (filter: string): string[] =>
	filter
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => line !== "");

export const isSpam = (box: { filter: string }, texts: string[]): boolean => {
	const words = texts.map(toWords);
	return toLines(box.filter)
		.map(toPhrase)
		.some((phrase) => phrase !== null && words.some((text) => contains(text, phrase)));
};
