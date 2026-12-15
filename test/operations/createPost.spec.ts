import { db } from "../../src/db";
import { createPost } from "../../src/toolbox/operations/createPost";
import { createTestData, dropTables } from "../util";
import { hashString } from "../../src/util";
import { None } from "../../src/types/option";

describe("createPost", () => {
	const ip = "spammer";
	let info: { boxId: string; posterId: number; emailId: string };

	beforeAll(async () => {
		await dropTables();
		info = await createTestData("owner@bobs-server.net", ip);
		await db.box.update({ where: { id: info.boxId }, data: { filter: "casino" } });
	});
	afterEach(async () => {
		await db.post.deleteMany();
		await db.poster.update({ where: { id: info.posterId }, data: { karma: 0 } });
	});

	const post = (content: string) => createPost(info.boxId, { content, from: "bob", email: None() }, hashString(ip));
	const getKarma = () => db.poster.findUniqueOrThrow({ where: { id: info.posterId } }).then(({ karma }) => karma);

	it("should hurt the karma of a poster who trips the filter", async () => {
		await post("cheap casino");
		await post("c4sino");
		expect(await getKarma()).toBe(2);
	});

	it("should not hurt the karma of a clean poster", async () => {
		await post("hello");
		expect(await getKarma()).toBe(0);
	});

	it("should not tell the poster that their post was killed", async () =>
		expect(await post("casino")).toEqual(
			expect.not.objectContaining({ value: expect.objectContaining({ dead: true }) }),
		));
});
