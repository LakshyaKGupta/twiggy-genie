import { identity, HttpError } from "@/lib/auth";
import { commerceHandler } from "@/lib/mcp/server";
import { sql } from "@/db/client";

async function handle(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin)
    return Response.json({error: "Origin is not allowed"}, {status: 403});
  try {
    const user = await identity(req, true);
    let now: Date | undefined;
    if (process.env.TWIGGY_EVAL_MODE === "1" && !process.env.VERCEL && process.env.EVAL_NOW) {
      const [row] = await sql`select is_eval from users where id=${user}`;
      if (row?.is_eval) now = new Date(process.env.EVAL_NOW);
    }
    return await commerceHandler(user, now).fetch(req);
  } catch (e) {
    return Response.json({error: e instanceof HttpError ? e.message : "Request failed"},
      {status: e instanceof HttpError ? e.status : 500});
  }
}
export {handle as GET, handle as POST, handle as DELETE};
