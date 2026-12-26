import {expect,it,vi} from "vitest";
import {readTurn} from "../app/reply";

it("returns the completed reply without waiting for the connection to close",async()=>{
  const encoder=new TextEncoder();
  const reply={text:"Order placed.",orderId:"test-order"};
  const response=new Response(new ReadableStream({
    start(controller){
      controller.enqueue(encoder.encode(JSON.stringify({type:"done",reply})+"\n"));
    },
  }),{headers:{"content-type":"application/x-ndjson"}});
  await expect(readTurn(response,vi.fn())).resolves.toEqual(reply);
});
