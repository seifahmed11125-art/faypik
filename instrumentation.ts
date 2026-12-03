import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (error) => {
  if (process.env.NEXT_RUNTIME !== "edge") (await import("./lib/server/monitoring")).reportError("next", error);
};
