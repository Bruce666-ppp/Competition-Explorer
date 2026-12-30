import { readFileSync } from "node:fs";
import { dataset } from "../src/model";
const data = dataset.parse(
  JSON.parse(readFileSync(process.argv[2] || "public/data.json", "utf8")),
);
console.log(
  JSON.stringify({
    version: data.version,
    events: data.events.length,
    roles: data.roles.length,
  }),
);
