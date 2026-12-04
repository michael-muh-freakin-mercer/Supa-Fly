// Fails when a Nuitee key prefix shows up in what the browser gets: the client bundle, and the HTML and RSC payloads
// of prerendered pages. Every Nuitee call runs on the server, so `sand_` or `prod_` in any of them means a key leaked.
// `sandbox_` counts only with a key-length id after it: the page messages carry keys such as `sandbox_card`.
// Run it after a build: `npm run check:keys`, or `node scripts/CheckClientKeys.ts <build dir>`.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const KEY_PREFIX = /(?:sand|prod)_|sandbox_[\dA-Za-z-]{16,}/u;
const buildDir = process.argv[2] ?? '.next';

// The folders the browser is served from, and which of their files it reads.
const SERVED = [
  { dir: path.join(buildDir, 'static'), served: () => true },
  {
    dir: path.join(buildDir, 'server', 'app'),
    served: (file: string) => file.endsWith('.html') || file.endsWith('.rsc'),
  },
];

/**
 * Lists the files under a folder the browser gets, or none when the folder isn't there.
 * @param root - The folder and which of its files are served.
 * @returns The files' paths.
 */
const servedFiles = async (root: (typeof SERVED)[number]) => {
  const entries = await readdir(root.dir, { recursive: true, withFileTypes: true }).catch(() => []);

  return entries
    .filter((entry) => entry.isFile() && root.served(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name));
};

const listed = await Promise.all(SERVED.map(servedFiles));
const files = listed.flat();
const checked = await Promise.all(
  files.map(async (file) => (KEY_PREFIX.test(await readFile(file, 'utf-8')) ? file : undefined)),
);
const leaks = checked.filter((file) => file !== undefined);

if (files.length === 0) {
  process.stderr.write(`No client files under ${buildDir}. Build first.\n`);
  process.exitCode = 1;
} else if (leaks.length > 0) {
  process.stderr.write(`A Nuitee key prefix is in the client files:\n${leaks.join('\n')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`No Nuitee key prefix in ${files.length} client files.\n`);
}
