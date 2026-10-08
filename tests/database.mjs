import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const bootstrap = `create role anon; create role authenticated;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;`;
const sql = [bootstrap, readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'), readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')].join('\n');
const result = spawnSync('docker', ['run', '--rm', '-i', '--network', 'none', '--memory', '256m', '--cpus', '1', '--user', 'postgres', '--tmpfs', '/tmp:rw,nosuid,size=192m', '--entrypoint', 'sh', 'postgres:17-alpine', '-c', 'set -e\ninitdb -D /tmp/pgdata -A trust >/dev/null\npg_ctl -D /tmp/pgdata -o "-k /tmp -c listen_addresses=\'\'" -w start >/dev/null\npsql -h /tmp -U postgres -v ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8', timeout: 180000 });
process.stdout.write(result.stdout || '');
process.stderr.write(result.stderr || '');
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);