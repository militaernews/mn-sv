#!/usr/bin/env bun
/** Run the Postgres-backed data API tests (schema, migrations, SQL bindings)
 * against TEST_DATABASE_URL, or start an ephemeral Postgres container when it
 * is unset. */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const cargo =
	process.env.CARGO ??
	(existsSync(`${process.env.HOME}/.cargo/bin/cargo`)
		? `${process.env.HOME}/.cargo/bin/cargo`
		: 'cargo');

function available(binary: string): boolean {
	const result = spawnSync(binary, ['--version'], { stdio: 'ignore' });
	return result.status === 0;
}

const runtime = process.env.CONTAINER_RUNTIME ?? ['podman', 'docker'].find(available);
let url = process.env.TEST_DATABASE_URL ?? '';
let container = '';

function stopContainer() {
	if (!container || !runtime) return;
	spawnSync(runtime, ['stop', '-t', '1', container], { stdio: 'ignore' });
	spawnSync(runtime, ['rm', '-f', container], { stdio: 'ignore' });
	container = '';
}

if (!url) {
	if (!runtime) {
		console.error('TEST_DATABASE_URL is unset and neither podman nor docker is available');
		process.exit(1);
	}
	const name = `mn-pg-test-${process.pid}`;
	const started = spawnSync(
		runtime,
		[
			'run',
			'-d',
			'--rm',
			'--name',
			name,
			'-e',
			'POSTGRES_PASSWORD=test',
			'-p',
			'127.0.0.1::5432',
			process.env.POSTGRES_TEST_IMAGE ?? 'postgres:17-alpine'
		],
		{ encoding: 'utf8' }
	);
	if (started.status !== 0) {
		console.error(`Failed to start Postgres with ${runtime}: ${started.stderr.trim()}`);
		process.exit(1);
	}
	container = name;
	process.on('SIGINT', () => {
		stopContainer();
		process.exit(130);
	});
	process.on('SIGTERM', () => {
		stopContainer();
		process.exit(143);
	});
	process.on('exit', stopContainer);

	let ready = false;
	for (let attempt = 0; attempt < 120; attempt++) {
		const ping = spawnSync(runtime, ['exec', name, 'pg_isready', '-U', 'postgres'], {
			stdio: 'ignore'
		});
		if (ping.status === 0) {
			ready = true;
			break;
		}
		await Bun.sleep(250);
	}
	if (!ready) {
		console.error('Postgres test container did not become ready');
		stopContainer();
		process.exit(1);
	}
	const port = spawnSync(runtime, ['port', name, '5432/tcp'], { encoding: 'utf8' });
	const address = String(port.stdout).trim().split(/\s+/).at(-1) ?? '';
	const published = address.slice(address.lastIndexOf(':') + 1);
	if (port.status !== 0 || !/^\d+$/.test(published)) {
		console.error(`Could not read the container's Postgres port: ${address}`);
		stopContainer();
		process.exit(1);
	}
	url = `postgres://postgres:test@127.0.0.1:${published}/postgres`;
}

const result = spawnSync(
	cargo,
	[
		'test',
		'--manifest-path',
		'backend/Cargo.toml',
		'-p',
		'mn-data-api',
		'--test',
		'database',
		'--',
		'--nocapture'
	],
	{ stdio: 'inherit', env: { ...process.env, TEST_DATABASE_URL: url } }
);
stopContainer();
process.exit(result.status ?? 1);
