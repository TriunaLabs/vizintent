#!/usr/bin/env node
import { startStdioServer } from './mcp.mjs';
import { version } from './version.mjs';
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--version')
    console.log(version);
else if (args.length === 1 && args[0] === '--help')
    console.log('vizintent-mcp [--version | --help]\nStarts the local VizIntent MCP server over stdin/stdout.');
else if (args.length) {
    console.error('Unexpected arguments. Run vizintent-mcp --help.');
    process.exitCode = 2;
}
else {
    await startStdioServer().catch(error => {
        console.error('Unable to start VizIntent MCP server.', error.message);
        process.exitCode = 1;
    });
}
