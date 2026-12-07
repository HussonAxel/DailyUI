import type { Session } from "@DailyUI/auth";
import type { Database } from "@DailyUI/db";

export type Context = {
  session: Session | null;
  db: Database;
};
