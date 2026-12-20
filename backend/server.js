import { createServer } from "node:http";

const port = Number(process.env.PORT || 8080);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port.");
}

const server = createServer((request, response) => {
  if (request.method === "GET" && request.url === "/health") {
    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8"
    });
    response.end(JSON.stringify({ status: "ok" }));
    return;
  }

  const isHealthPath = request.url === "/health";
  const headers = { "Content-Type": "application/json; charset=utf-8" };
  if (isHealthPath) headers.Allow = "GET";
  response.writeHead(isHealthPath ? 405 : 404, headers);
  response.end(JSON.stringify({ error: isHealthPath ? "Method not allowed" : "Not found" }));
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Celestudy API listening on port ${port}.`);
});
