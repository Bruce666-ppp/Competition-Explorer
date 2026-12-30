import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const port = 4192;
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json; charset=utf-8",
};
createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  if (
    req.headers.host !== "127.0.0.1:" + port ||
    req.method !== "GET" ||
    !/^\/(?:index\.html|data\.json|assets\/[a-zA-Z0-9_.-]+\.(?:js|mjs|css))?$/.test(
      path,
    )
  ) {
    res.writeHead(404).end();
    return;
  }
  const name = path === "/" ? "/index.html" : path;
  try {
    const body = await readFile(new URL("./dist" + name, import.meta.url));
    res.writeHead(200, {
      "Content-Type": types[extname(name)],
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log(
    "Opportunity Explorer   http://127.0.0.1:" + port + "/   (Ctrl+C to stop)",
  ),
);
