import {Client, StreamableHTTPClientTransport} from "@modelcontextprotocol/client";

export async function connectCommerce(endpoint: URL, token: string) {
  const client = new Client({name: "twiggy-commerce-client", version: "1.0.0"});
  const transport = new StreamableHTTPClientTransport(endpoint, {
    requestInit: {headers: {Authorization: "Bearer " + token}, redirect: "error"},
  });
  try {
    await client.connect(transport);
    return client;
  } catch (error) {
    await client.close();
    throw error;
  }
}
