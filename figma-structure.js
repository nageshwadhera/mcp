import fetch from "node-fetch";
import fs from "fs";
import { config } from "dotenv";

// Load environment variables from .env
config();

/* ---------- CONFIG ---------- */

const FIGMA_TOKEN = process.env.FIGMA_TOKEN;

if (!FIGMA_TOKEN) {
  throw new Error("FIGMA_TOKEN missing. Set environment variable.");
}

/* ---------- HELPERS ---------- */

function extractFileKey(url) {
  // Support both /file/ and /design/ patterns
  let match = url.match(/\/design\/([a-zA-Z0-9]+)/);
  if (match && match[1]) return match[1];
  
  match = url.match(/\/file\/([a-zA-Z0-9]+)/);
  if (match && match[1]) return match[1];
  
  return null;
}

async function getFigmaFile(fileKey, retries = 5, delay = 5000) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`https://api.figma.com/v1/files/${fileKey}`, {
        headers: {
          "X-Figma-Token": FIGMA_TOKEN
        }
      });

      if (res.status === 429) {
        if (i < retries - 1) {
          const wait = delay * Math.pow(2, i);
          console.log(`⏳ Rate limited. Retrying in ${(wait/1000).toFixed(1)}s...`);
          await new Promise(resolve => setTimeout(resolve, wait));
          continue;
        }
      }

      if (!res.ok) {
        throw new Error(`Figma API Error: ${res.status}`);
      }

      return await res.json();
    } catch (error) {
      if (i === retries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i)));
    }
  }
}

/* ---------- EXTRACTION ---------- */

function extractLayout(node) {
  if (!node.layoutMode) return null;

  return {
    mode: node.layoutMode,
    gap: node.itemSpacing ?? 0,
    padding: [
      node.paddingTop ?? 0,
      node.paddingRight ?? 0,
      node.paddingBottom ?? 0,
      node.paddingLeft ?? 0
    ],
    width: node.width,
    height: node.height
  };
}

function extractConstraints(node) {
  if (!node.constraints) return null;

  return {
    horizontal: node.constraints.horizontal,
    vertical: node.constraints.vertical
  };
}

function buildNodeTree(node, depth = 0) {
  return {
    name: node.name,
    type: node.type,
    visible: node.visible !== false,
    layout: extractLayout(node),
    constraints: extractConstraints(node),
    fill: node.fills?.[0]?.color ? {
      type: node.fills[0].type,
      color: `rgba(${Math.round(node.fills[0].color.r * 255)}, ${Math.round(node.fills[0].color.g * 255)}, ${Math.round(node.fills[0].color.b * 255)}, ${node.fills[0].opacity ?? 1})`
    } : null,
    stroke: node.strokes?.[0] ? {
      width: node.strokeWeight,
      color: `rgba(${Math.round(node.strokes[0].color.r * 255)}, ${Math.round(node.strokes[0].color.g * 255)}, ${Math.round(node.strokes[0].color.b * 255)}, ${node.strokes[0].opacity ?? 1})`
    } : null,
    children: node.children?.map(child => buildNodeTree(child, depth + 1)) ?? []
  };
}

/* ---------- MARKDOWN GENERATOR ---------- */

function nodeToMarkdown(node, depth = 0) {
  const indent = "  ".repeat(depth);
  const visibilityIcon = node.visible ? "👁️" : "🙈";

  let md = `${indent}- **${node.name}** \`${node.type}\` ${visibilityIcon}\n`;

  if (node.layout) {
    md += `${indent}  📐 **Layout:**\n`;
    md += `${indent}    - Mode: \`${node.layout.mode}\`\n`;
    md += `${indent}    - Gap: ${node.layout.gap}px\n`;
    md += `${indent}    - Padding: \`${node.layout.padding.join(", ")}\`px\n`;
    if (node.layout.width) md += `${indent}    - Size: ${node.layout.width}x${node.layout.height}px\n`;
  }

  if (node.constraints) {
    md += `${indent}  📌 **Constraints:**\n`;
    md += `${indent}    - Horizontal: \`${node.constraints.horizontal}\`\n`;
    md += `${indent}    - Vertical: \`${node.constraints.vertical}\`\n`;
  }

  if (node.fill) {
    md += `${indent}  🎨 **Fill:** \`${node.fill.color}\`\n`;
  }

  if (node.stroke) {
    md += `${indent}  🖌️ **Stroke:** \`${node.stroke.color}\` (${node.stroke.width}px)\n`;
  }

  node.children.forEach(child => {
    md += nodeToMarkdown(child, depth + 1);
  });

  return md;
}

function generateJSON(node) {
  return JSON.stringify(node, null, 2);
}

/* ---------- MAIN ---------- */

async function generateStructure(url) {
  try {
    const fileKey = extractFileKey(url);

    if (!fileKey) {
      throw new Error("Invalid Figma URL");
    }

    console.log("📥 Fetching Figma file...");
    const figmaData = await getFigmaFile(fileKey);

    console.log("🔨 Building node tree...");
    const tree = buildNodeTree(figmaData.document);

    console.log("📝 Generating documentation...");

    // Generate markdown
    let markdown = `# ${figmaData.name} - Structure\n\n`;
    markdown += `**Generated:** ${new Date().toLocaleDateString()}\n\n`;
    markdown += `## 📋 Node Tree\n\n`;
    markdown += nodeToMarkdown(tree);

    // Write markdown
    fs.writeFileSync("figma-structure.md", markdown);
    console.log("✓ Saved: figma-structure.md");

    // Write JSON
    const jsonOutput = {
      fileName: figmaData.name,
      generatedAt: new Date().toISOString(),
      rootNode: tree
    };
    fs.writeFileSync("figma-structure.json", generateJSON(jsonOutput));
    console.log("✓ Saved: figma-structure.json");

    console.log("\n✅ Structure extraction complete!");
    console.log(`\n📊 Summary:`);
    console.log(`   • File: ${figmaData.name}`);
    console.log(`   • Total pages: ${figmaData.pages?.length ?? 1}`);
    
  } catch (error) {
    console.error("❌ Error:", error.message);
    process.exit(1);
  }
}

/* ---------- RUN ---------- */

const FIGMA_URL = process.argv[2];

if (!FIGMA_URL) {
  console.error("❌ Provide Figma URL");
  console.error("Usage: node figma-structure.js <url>");
  console.error(`Example: node figma-structure.js "https://www.figma.com/design/Z4qdTcf..."`);
  process.exit(1);
}

generateStructure(FIGMA_URL);
