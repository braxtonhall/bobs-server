import { db } from "../../src/db";
import * as email from "../../src/email";
import posts from "../../src/toolbox/storage/posts";
import { informParents } from "../../src/toolbox/operations/informParents";
import { createTestData, dropTables } from "../util";
import { unsafeUnwrap } from "../../src/types/result";
import { DateTime, DurationLike } from "luxon";
import Config from "../../src/Config";

describe("informParents", () => {
	const address = "parent@bobs-server.net";
	let info: { boxId: string; posterId: number; emailId: string };
	let enqueue: jest.SpyInstance;

	beforeAll(async () => {
		await dropTables();
		info = await createTestData(address, "replier");
		await db.box.update({ where: { id: info.boxId }, data: { filter: "casino" } });
	});
	beforeEach(() => (enqueue = jest.spyOn(email, "enqueue").mockResolvedValue()));
	afterEach(async () => {
		enqueue.mockRestore();
		await db.post.deleteMany({ where: { parentId: { not: null } } });
		await db.post.deleteMany();
	});

	const reply = async (content: string, age: DurationLike = { minutes: Config.DELETION_TIME_MIN + 1 }) => {
		const create = (content: string, emailId?: string, parentId?: string) =>
			posts
				.create({ boxId: info.boxId, content, from: "bob", posterId: info.posterId, emailId, parentId })
				.then(unsafeUnwrap);
		const parent = await create("hello", info.emailId);
		const { id } = await create(content, undefined, parent.id);
		await db.post.update({ where: { id }, data: { createdAt: DateTime.now().minus(age).toJSDate() } });
		return id;
	};
	const getNotified = (id: string) => db.post.findUniqueOrThrow({ where: { id } }).then(({ notified }) => notified);

	it("should email the parent about an old reply", async () => {
		const id = await reply("hi back", { days: 30 });
		await informParents();
		expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ address }));
		expect(await getNotified(id)).toBe(true);
	});

	it("should not email the parent about spam", async () => {
		const id = await reply("casino");
		await informParents();
		expect(enqueue).not.toHaveBeenCalled();
		expect(await getNotified(id)).toBe(false);
	});

	it("should email the parent once spam is unhidden", async () => {
		const id = await reply("casino", { days: 30 });
		await informParents();
		await posts.setDeadAndGetPosterId(id, info.emailId, false);
		await informParents();
		expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ address }));
		expect(await getNotified(id)).toBe(true);
	});

	it("should not email the parent twice", async () => {
		const id = await reply("hi back");
		await informParents();
		await informParents();
		expect(enqueue).toHaveBeenCalledTimes(1);
		expect(await getNotified(id)).toBe(true);
	});
});
