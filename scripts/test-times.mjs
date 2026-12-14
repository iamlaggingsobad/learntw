/* A node:test reporter that writes how long each test file took, as JSON: { "tests/draw.test.mjs": 66.8, … } seconds.
   CI runs it beside the usual TAP output and keeps the numbers, so the next run can split the files between machines
   by how long they really take (scripts/test-shards.mjs). A file's time counts from its start to its end, so the
   browser start and the local server count too, not only its tests. */
import { relative, sep } from "node:path";

export default async function* times(source) {
  const secs = {};
  for await (const ev of source) {
    // a file's run ends with one "complete" event, passed or failed
    if (ev.type !== "test:complete") {
      continue;
    }
    // the file itself shows up as a top-level test named after its path; its own tests are named after what they check
    const file = ev.data.file && relative(process.cwd(), ev.data.file).split(sep).join("/");
    if (ev.data.nesting !== 0 || !file || ev.data.name !== file) {
      continue;
    }
    secs[file] = Math.round(ev.data.details.duration_ms / 100) / 10;
  }
  yield JSON.stringify(secs, null, 2) + "\n";
}
