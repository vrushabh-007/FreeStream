const { exec } = require("pkg");
const path = require("path");

async function run() {
  console.log("Compiling Node.js files to Windows executable...");
  const entryPoint = path.join(__dirname, "dist", "server.js");
  const outputPath = path.join(__dirname, "..", "FreeStreamService.exe");

  try {
    await exec([
      entryPoint,
      "--target", "node18-win-x64",
      "--output", outputPath,
      "--public", // allows bundling assets and makes module resolution public
    ]);
    console.log(`\nSUCCESS: Windows executable built at: ${outputPath}\n`);
  } catch (err) {
    console.error("Build failed:", err);
    process.exit(1);
  }
}

run();
