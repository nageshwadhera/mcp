#!/usr/bin/env node

import { config } from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Load environment variables
config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FIGMA_TOKEN = process.env.FIGMA_TOKEN;

if (!FIGMA_TOKEN) {
  console.error("❌ FIGMA_TOKEN not found in .env file");
  process.exit(1);
}

async function generateAll(figmaUrl) {
  console.log("🎨 Figma Design System Generator\n");

  // Run test-figma.js
  console.log("1️⃣  Generating Design Tokens...");
  try {
    const { spawnSync } = await import("child_process");
    const result = spawnSync("node", ["test-figma.js"], {
      cwd: __dirname,
      encoding: "utf-8"
    });
    if (result.status !== 0) {
      console.error(result.stderr);
      process.exit(1);
    }
    console.log(result.stdout);
  } catch (error) {
    console.error("Error running test-figma.js:", error.message);
    process.exit(1);
  }

  // Wait before next API call to avoid rate limiting
  console.log("\n⏳ Waiting before next API request...");
  await new Promise(resolve => setTimeout(resolve, 3000));

  // Run figma-structure.js
  console.log("2️⃣  Generating Layout Structure...");
  try {
    const { spawnSync } = await import("child_process");
    const result = spawnSync("node", ["figma-structure.js", figmaUrl], {
      cwd: __dirname,
      encoding: "utf-8",
      timeout: 30000
    });
    if (result.status !== 0) {
      console.error(result.stderr);
      process.exit(1);
    }
    console.log(result.stdout);
  } catch (error) {
    console.error("Error running figma-structure.js:", error.message);
    process.exit(1);
  }

  // Summary
  console.log("\n📦 All Files Generated:");
  const files = [
    "positivus-landing-page-design-(community).md",
    "theme.config.js",
    "components.spec.js",
    "design-tokens.css",
    "figma-structure.md",
    "figma-structure.json"
  ];

  files.forEach((file) => {
    const filePath = path.join(__dirname, file);
    if (fs.existsSync(filePath)) {
      const size = fs.statSync(filePath).size;
      const sizeKB = (size / 1024).toFixed(1);
      console.log(`   ✓ ${file} (${sizeKB}K)`);
    }
  });

  console.log("\n✅ Design system generation complete!\n");
  console.log("📚 Next steps:");
  console.log("   1. Copy files to your project:");
  console.log("      cp *.js src/design/");
  console.log("      cp *.css src/design/");
  console.log("      cp *.md docs/design/");
  console.log("\n   2. Import in your app:");
  console.log("      import { designTheme } from '@/design/theme.config.js';");
  console.log("      import { componentSpecs } from '@/design/components.spec.js';");
  console.log("\n   3. Use in components:");
  console.log("      <ThemeProvider theme={designTheme}>");
}

const FIGMA_URL = process.argv[2] || "https://www.figma.com/design/Z4qdTcfwHwL0be34LJCiOj/Positivus-Landing-Page-Design--Community-?node-id=330-762&t=etV3P5LvAUIHxy4v-0";

generateAll(FIGMA_URL).catch((error) => {
  console.error("❌ Error:", error.message);
  process.exit(1);
});
