/* A node:test reporter that lists the test files that failed, as JSON: ["tests/draw.test.mjs"]. scripts/test-ci.mjs
   runs those once more, so one flaky test doesn't fail a CI machine. */
import { relative, sep } from "node:path";

export default async function* failed(source) {
  const out = new Set();
  for await (const ev of source) {
    if (ev.type !== "test:fail") {
      continue;
    }
    const file = ev.data.file && relative(process.cwd(), ev.data.file).split(sep).join("/");
    if (file) {
      out.add(file);
    }
  }
  yield JSON.stringify([...out]) + "\n";
}
