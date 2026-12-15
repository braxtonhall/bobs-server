import { db } from "../../src/db";
import boxes from "../../src/toolbox/storage/boxes";
import { createTestData, dropTables } from "../util";
import { randomUUID } from "crypto";
import { Err, Ok } from "../../src/types/result";
import { Failure } from "../../src/types/failure";
import { None, Some } from "../../src/types/option";

describe("boxes", () => {
	let info: { boxId: string; emailId: string };

	beforeAll(async () => {
		await dropTables();
		info = await createTestData("owner@bobs-server.net");
	});

	describe("setFilter", () => {
		const filter = { filter: "giveaway\ncas*" };
		const addMaintainer = (address: string, canSetFilter: boolean) =>
			boxes.setMaintainer({
				userId: info.emailId,
				boxId: info.boxId,
				address,
				permissions: {
					canSetFilter,
					canKill: true,
					canDelete: false,
					canSetDetails: false,
					canSetPermissions: false,
				},
			});
		const getFilter = () => db.box.findUniqueOrThrow({ where: { id: info.boxId }, select: { filter: true } });

		afterEach(() => db.box.update({ where: { id: info.boxId }, data: { filter: "" } }));

		it("should let the owner set the filter", async () => {
			expect(await boxes.setFilter(info.boxId, info.emailId, filter)).toEqual(Ok());
			expect(await getFilter()).toEqual(filter);
		});

		it("should let a maintainer with permission set the filter", async () => {
			await addMaintainer("filter@bobs-server.net", true);
			const { id } = await db.email.findUniqueOrThrow({ where: { address: "filter@bobs-server.net" } });
			expect(await boxes.setFilter(info.boxId, id, filter)).toEqual(Ok());
			expect(await getFilter()).toEqual(filter);
		});

		it("should forbid a maintainer without permission", async () => {
			await addMaintainer("moderator@bobs-server.net", false);
			const { id } = await db.email.findUniqueOrThrow({ where: { address: "moderator@bobs-server.net" } });
			expect(await boxes.setFilter(info.boxId, id, filter)).toEqual(Err(Failure.FORBIDDEN));
			expect(await getFilter()).toEqual({ filter: "" });
		});

		it("should fail if the box does not exist", async () =>
			expect(await boxes.setFilter(randomUUID(), info.emailId, filter)).toEqual(Err(Failure.MISSING_DEPENDENCY)));
	});

	describe("getDetails", () => {
		it("should give a filter-only maintainer access to the box", async () => {
			await boxes.setMaintainer({
				userId: info.emailId,
				boxId: info.boxId,
				address: "filter-only@bobs-server.net",
				permissions: {
					canSetFilter: true,
					canKill: false,
					canDelete: false,
					canSetDetails: false,
					canSetPermissions: false,
				},
			});
			const { id } = await db.email.findUniqueOrThrow({ where: { address: "filter-only@bobs-server.net" } });
			expect(await boxes.getDetails(info.boxId, id, 1)).toEqual(Some(expect.objectContaining({ filter: "" })));
		});

		it("should hide the box from a stranger", async () => {
			const { id } = await db.email.create({ data: { address: "stranger@bobs-server.net" } });
			expect(await boxes.getDetails(info.boxId, id, 1)).toEqual(None());
		});
	});
});
