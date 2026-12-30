#!/usr/bin/env bun
/** Check that `litfass` is still a real git submodule (mode 160000), not a
 * plain directory committed by accident after a reset or merge. */
import { execFileSync } from 'node:child_process';

const line = execFileSync('git', ['ls-files', '-s', 'litfass'], {
	encoding: 'utf8'
}).trim();
const [mode, sha] = line.split(/\s+/);
if (mode !== '160000' || !/^[0-9a-f]{40}$/.test(sha ?? '')) {
	console.error(
		`ERROR litfass is not a git submodule: expected mode 160000, got ${line || '(missing)'}`
	);
	process.exit(1);
}
const status = execFileSync('git', ['-C', 'litfass', 'status', '--porcelain'], {
	encoding: 'utf8'
}).trim();
if (status) {
	console.error(`ERROR litfass submodule has uncommitted changes:\n${status}`);
	process.exit(1);
}
console.log(`litfass submodule ok at ${sha}`);
