import { z } from "zod";
import Config from "../../Config";
import { toLines } from "../spam";

export const filterSchema = z.object({
	filter: z
		.string()
		.max(Config.FILTER_MAX_LENGTH)
		.transform((filter) => toLines(filter).join("\n")),
});

export type Filter = z.infer<typeof filterSchema>;
