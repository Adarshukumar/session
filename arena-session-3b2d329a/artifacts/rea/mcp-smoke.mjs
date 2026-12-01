#!/usr/bin/env node
// Start the session-local Rea MCP server and verify real client discovery.
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const sessionDir = resolve(scriptDir, '../..');
const reaDir = join(sessionDir, 'third_party/rea');
const sdkDir = join(reaDir, 'node_modules/@modelcontextprotocol/client/dist');
const nodePath = join(sessionDir, 'runtime/node/node_modules/node/bin/node');
const outputPath = process.argv[2]
  ? resolve(process.argv[2])
  : join(scriptDir, 'reports/mcp-smoke.json');

const { Client } = await import(pathToFileURL(join(sdkDir, 'index.mjs')).href);
const { StdioClientTransport } = await import(pathToFileURL(join(sdkDir, 'stdio.mjs')).href);

const transport = new StdioClientTransport({
  command: nodePath,
  args: [join(reaDir, 'scripts/rea.mjs'), 'mcp'],
  cwd: reaDir,
  env: Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== undefined)),
  stderr: 'pipe',
  maxBufferSize: 64 * 1024 * 1024,
});
let stderr = '';
transport.stderr?.on('data', (chunk) => {
  stderr += chunk.toString('utf8');
});

const client = new Client(
  { name: 'rea-session-smoke', version: '1.0.0' },
  { capabilities: {}, listMaxPages: 128 },
);
const report = {
  ok: false,
  rea_dir: reaDir,
  node_path: nodePath,
  server: null,
  tool_count: 0,
  tools_sha256: null,
  tool_names: [],
  prompt_count: 0,
  prompt_names: [],
  binary_session: null,
  errors: [],
  stderr: '',
};

try {
  await client.connect(transport);
  report.server = client.getServerVersion() ?? null;
  const [{ tools }, { prompts }] = await Promise.all([
    client.listTools(),
    client.listPrompts(),
  ]);
  report.tool_names = tools.map((tool) => tool.name).sort();
  report.tool_count = report.tool_names.length;
  report.tools_sha256 = createHash('sha256')
    .update(report.tool_names.join('\n'))
    .digest('hex');
  report.prompt_names = prompts.map((prompt) => prompt.name).sort();
  report.prompt_count = report.prompt_names.length;

  try {
    const result = await client.callTool({ name: 'binary_session', arguments: {} });
    report.binary_session = result.structuredContent ?? {
      content: result.content,
      isError: result.isError ?? false,
    };
  } catch (error) {
    report.errors.push({
      operation: 'binary_session',
      message: error instanceof Error ? error.message : String(error),
    });
  }

  report.ok = report.tool_count > 0 && report.errors.length === 0;
} catch (error) {
  report.errors.push({
    operation: 'connect_or_discovery',
    message: error instanceof Error ? error.stack ?? error.message : String(error),
  });
} finally {
  report.stderr = stderr;
  await client.close().catch((error) => {
    report.errors.push({
      operation: 'close',
      message: error instanceof Error ? error.message : String(error),
    });
    report.ok = false;
  });
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
}

console.log(JSON.stringify({
  ok: report.ok,
  server: report.server,
  tool_count: report.tool_count,
  tools_sha256: report.tools_sha256,
  prompt_count: report.prompt_count,
  binary_session_observed: report.binary_session !== null,
  errors: report.errors,
  stderr: report.stderr,
  report: outputPath,
}, null, 2));

if (!report.ok) process.exitCode = 1;
