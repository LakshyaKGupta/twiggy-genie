type Problem = { message?: string; hint?: string; error?: string | { message: string; hint?: string } };

export async function checkResponse(response: Response) {
  if (response.ok) return;
  if (response.status === 401) {
    location.assign("/login");
    throw new Error("Sign in to continue.");
  }
  const body: Problem = await response.json().catch(() => ({}));
  if (typeof body.error === "string") throw new Error(body.error);
  const problem = body.error ?? body;
  throw new Error([problem.message, problem.hint].filter(Boolean).join(" ") || "Could not complete the request.");
}

export async function commerce<T>(tool: string, args: object = {}): Promise<T> {
  const response = await fetch("/api/commerce/" + tool, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(args),
  });
  await checkResponse(response);
  return response.json();
}
export const rupees = (paise: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0,
}).format(paise / 100);
export const errorText = (error: unknown) => error instanceof Error ? error.message : "Request failed.";
