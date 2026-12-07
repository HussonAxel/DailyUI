import { createAuth } from "@DailyUI/auth";
import { createDb } from "@DailyUI/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
