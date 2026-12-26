import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { CommerceError, inputSchemas, invoke, outputSchemas, toolNames, type ToolName } from "../core";

const descriptions: Record<ToolName, string> = {
  search_restaurants: "Find open restaurants with safe dishes. Prices and explicit user budgets are in rupees.",
  get_menu: "Read reviewed menu labels, paise prices and dataset dietary tags for one restaurant.",
  add_to_cart: "Set the absolute quantity of a dish. Zero removes it. Only replace the cart on explicit request.",
  view_cart: "Read the user's shared cart, current restrictions, total in paise and ETA.",
  preview_order: "Check the exact cart and return a ten-minute confirmation for the customer to review.",
  place_order: "Consume the confirmation after the customer approves. High-value orders need a second approval.",
  track_order: "Read the current status and timeline for one of the user's orders.",
  cancel_order: "Cancel the user's order while it is placed or accepted.",
};

export function commerceHandler(user: string, now?: Date) {
  return createMcpHandler(() => {
    const server = new McpServer({ name: "twiggy-genie", version: "1.0.0" });
    for (const name of toolNames) {
      server.registerTool(name, {
        description: descriptions[name], inputSchema: inputSchemas[name], outputSchema: outputSchemas[name],
      }, async (args: unknown) => {
        try {
          const result = await invoke(user, name, args, { now });
          return { structuredContent: result, content: [{ type: "text" as const, text: JSON.stringify(result) }] };
        } catch (err) {
          if (!(err instanceof CommerceError)) console.error("Commerce handler failed", err instanceof Error ? err.message : "Unknown error");
          const error = err instanceof CommerceError ? {code: err.code, message: err.message, hint: err.hint}
            : {code: "INTERNAL_ERROR", message: "Commerce request failed.", hint: "Try again later."};
          return {isError: true, structuredContent: error, content: [{ type: "text" as const, text: JSON.stringify(error) }]};
        }
      });
    }
    return server;
  }, { legacy: "stateless", responseMode: "json", maxRequestBodySize: 64 * 1024 });
}
