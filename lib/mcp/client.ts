import {Client, StreamableHTTPClientTransport, type FetchLike} from "@modelcontextprotocol/client";

export async function connectCommerce(endpoint: URL, token: string, transportFetch?:FetchLike) {
  const client = new Client({name: "twiggy-commerce-client", version: "1.0.0"});
  const transport = new StreamableHTTPClientTransport(endpoint, {
    requestInit: {headers: {Authorization: "Bearer " + token}, redirect: "error"},
    fetch:transportFetch,
  });
  try {
    await client.connect(transport);
    return client;
  } catch (error) {
    await client.close();
    throw error;
  }
}
