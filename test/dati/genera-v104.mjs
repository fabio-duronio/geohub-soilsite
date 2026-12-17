import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { uscite } from "./casi-v104.mjs";
const u = await uscite(pathToFileURL(resolve(process.argv[2]) + "/"));
writeFileSync(new URL("./riferimento-v104.json", import.meta.url), JSON.stringify(u) + "\n");
