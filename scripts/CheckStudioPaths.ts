// Fails when a studio change touches a file the studio may not: reads one path per line on stdin and prints each one
// `isAllowedPath` rejects. The studio workflow runs a copy of this script and of `Studio.ts`, kept outside the
// checkout, so Claude can't edit its own guard. Run it with `git diff --name-only main | node scripts/CheckStudioPaths.ts`.
import { text } from 'node:stream/consumers';
import { isAllowedPath } from '../src/utils/Studio.ts';

const input = await text(process.stdin);
const paths = input.split('\n').filter((path) => path !== '');
const blocked = paths.filter((path) => !isAllowedPath(path));

if (blocked.length > 0) {
  console.error(`The studio may not change:\n${blocked.join('\n')}`);
  process.exitCode = 1;
} else {
  console.log(`${paths.length} changed paths, all allowed.`);
}
