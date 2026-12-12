// Starts the site preview and the web editor together.
// Run with: npm run cms   then open http://localhost:8080/admin/
import { spawn } from "node:child_process";

const run = (cmd, env = {}) => spawn(cmd, { shell: true, stdio: "inherit", env: { ...process.env, ...env } });
const procs = [run("npx decap-server", { PORT: "8081" }), run("npx @11ty/eleventy --serve --port=8080")];

console.log("\n  Site preview:  http://localhost:8080/\n  Web editor:    http://localhost:8080/admin/\n  Press Ctrl+C to stop.\n");
process.on("SIGINT", () => { procs.forEach(p => p.kill()); process.exit(); });
