/**
 * Next.js calls onRequestError for every error thrown while rendering a page
 * or running a route or action on the server. Each one goes to the error log
 * (System Health in the console). Redirects and Not Found are not errors and
 * never arrive here.
 */
export async function onRequestError(
  err: unknown,
  request: { path: string; method: string },
  context: { routePath?: string; routeType?: string },
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logError } = await import("./lib/server/error-log");
  await logError("server", err, { path: context.routePath ? `${request.method} ${request.path}` : request.path });
}
