import fetch from "node-fetch";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
/* ---------- CONFIG ---------- */
const FIGMA_TOKEN = process.env.FIGMA_TOKEN;
if (!FIGMA_TOKEN) {
    throw new Error("FIGMA_TOKEN missing in environment variables");
}
/* ---------- HELPERS ---------- */
function extractFileKey(url) {
    // Try design pattern first: /design/Z4qdTcf...
    let match = url.match(/\/design\/([a-zA-Z0-9]+)/);
    if (match && match[1])
        return match[1];
    // Try file pattern: /file/Z4qdTcf...
    match = url.match(/\/file\/([a-zA-Z0-9]+)/);
    if (match && match[1])
        return match[1];
    return null;
}
async function getFigmaFile(fileKey) {
    if (!FIGMA_TOKEN) {
        throw new Error("FIGMA_TOKEN is not defined");
    }
    const res = await fetch(`https://api.figma.com/v1/files/${fileKey}`, {
        headers: {
            "X-Figma-Token": FIGMA_TOKEN
        }
    });
    if (!res.ok) {
        throw new Error(`Figma API Error: ${res.status}`);
    }
    return await res.json();
}
/* ---------- TRANSFORMER ---------- */
function transformToDevModel(figmaData) {
    return {
        fileName: figmaData.name,
        tokens: {
            colors: figmaData.styles
                ? Object.values(figmaData.styles)
                    .filter((s) => s.styleType === "FILL")
                    .map((s) => ({ name: s.name, key: s.key }))
                : [],
            text: figmaData.styles
                ? Object.values(figmaData.styles)
                    .filter((s) => s.styleType === "TEXT")
                    .map((s) => ({ name: s.name, key: s.key }))
                : []
        },
        components: figmaData.components
            ? Object.values(figmaData.components).map((c) => ({
                name: c.name,
                description: c.description
            }))
            : []
    };
}
function generateMarkdown(devModel) {
    const date = new Date().toLocaleDateString();
    let md = `# ${devModel.fileName}\n\n`;
    md += `**Generated:** ${date}\n\n`;
    md += `---\n\n`;
    // Architecture Section
    md += `## 🏗️ Architecture\n\n`;
    md += `### Overview\n`;
    md += `This design system includes:\n`;
    md += `- **${devModel.tokens.colors.length}** Color Styles\n`;
    md += `- **${devModel.tokens.text.length}** Typography Styles\n`;
    md += `- **${devModel.components.length}** Components\n\n`;
    // Colors Section
    md += `## 🎨 Colors\n\n`;
    if (devModel.tokens.colors.length > 0) {
        md += `| Color Name | Key |\n`;
        md += `|---|---|\n`;
        devModel.tokens.colors.forEach((color) => {
            md += `| ${color.name} | \`${color.key}\` |\n`;
        });
    }
    else {
        md += `No color styles found.\n`;
    }
    md += `\n`;
    // Typography Section
    md += `## 📝 Typography\n\n`;
    if (devModel.tokens.text.length > 0) {
        md += `| Style Name | Key |\n`;
        md += `|---|---|\n`;
        devModel.tokens.text.forEach((text) => {
            md += `| ${text.name} | \`${text.key}\` |\n`;
        });
    }
    else {
        md += `No typography styles found.\n`;
    }
    md += `\n`;
    // Components Section
    md += `## 🧩 Components\n\n`;
    if (devModel.components.length > 0) {
        // Group components by category
        const grouped = {};
        devModel.components.forEach((comp) => {
            const category = comp.name.split('=')[0] || 'Other';
            if (!grouped[category]) {
                grouped[category] = [];
            }
            grouped[category].push(comp);
        });
        Object.keys(grouped).sort().forEach((category) => {
            const items = grouped[category];
            if (items) {
                md += `### ${category}\n\n`;
                md += `| Component | Description |\n`;
                md += `|---|---|\n`;
                items.forEach((comp) => {
                    const description = comp.description || '—';
                    md += `| ${comp.name} | ${description} |\n`;
                });
                md += `\n`;
            }
        });
    }
    else {
        md += `No components found.\n`;
    }
    md += `---\n\n`;
    md += `**Last Updated:** ${date}\n`;
    return md;
}
function generateThemeConfig(devModel) {
    // Generate a Material UI theme configuration
    const colorMap = {
        'Green': '#00B74A',
        'Grey': '#999999',
        'Dark': '#1a1a1a',
        'Black': '#000000'
    };
    const theme = {
        palette: {
            primary: { main: colorMap['Green'] || '#00B74A' },
            secondary: { main: colorMap['Grey'] || '#999999' },
            background: { default: '#ffffff', paper: '#f5f5f5' },
            text: {
                primary: colorMap['Black'] || '#000000',
                secondary: colorMap['Grey'] || '#999999'
            }
        },
        typography: {
            fontFamily: '"Segoe UI", "Roboto", "Oxygen", "Ubuntu", "Cantarell", "Fira Sans", "Droid Sans", "Helvetica Neue", sans-serif',
            h1: { fontSize: '48px', fontWeight: 700, lineHeight: 1.2 },
            h2: { fontSize: '36px', fontWeight: 700, lineHeight: 1.3 },
            h3: { fontSize: '28px', fontWeight: 600, lineHeight: 1.4 },
            h4: { fontSize: '20px', fontWeight: 600, lineHeight: 1.5 },
            body1: { fontSize: '16px', fontWeight: 400, lineHeight: 1.6 },
            body2: { fontSize: '14px', fontWeight: 400, lineHeight: 1.5 }
        }
    };
    const colorEntries = Object.entries(colorMap)
        .map(([name, value]) => `  ${name.toLowerCase()}: '${value}',`)
        .join('\n');
    return `// Material UI Theme Configuration - Auto-generated
export const designTheme = ${JSON.stringify(theme, null, 2)};
export const colors = {
${colorEntries}
};
export const typography = {
  h1: { fontSize: '48px', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '36px', fontWeight: 700, lineHeight: 1.3 },
  h3: { fontSize: '28px', fontWeight: 600, lineHeight: 1.4 },
  h4: { fontSize: '20px', fontWeight: 600, lineHeight: 1.5 },
  body1: { fontSize: '16px', fontWeight: 400, lineHeight: 1.6 },
  body2: { fontSize: '14px', fontWeight: 400, lineHeight: 1.5 },
};`;
}
function generateComponentSpec(devModel) {
    const componentGroups = {};
    devModel.components.forEach((comp) => {
        const category = comp.name.split('=')[0] || 'Other';
        if (!componentGroups[category]) {
            componentGroups[category] = [];
        }
        componentGroups[category].push(comp);
    });
    let spec = `// Component Specifications - Auto-generated\nexport const componentSpecs = {\n`;
    Object.keys(componentGroups).sort().forEach((category) => {
        const variants = componentGroups[category] || [];
        const cleanCategoryName = category.replace(/\s+/g, '').toLowerCase();
        spec += `  ${cleanCategoryName}: {\n    name: '${category}',\n    variants: [\n`;
        variants.forEach((comp) => {
            const variantName = comp.name.split('=')[1]?.replace(/\s+/g, '') || 'default';
            spec += `      { name: '${variantName}', fullName: '${comp.name}' },\n`;
        });
        spec += `    ]\n  },\n`;
    });
    spec += `};\n`;
    return spec;
}
function generateCSSVariables(devModel) {
    let css = `:root {
  /* Design System CSS Variables */
  
  /* Colors */
  --color-green: #00B74A;
  --color-grey: #999999;
  --color-dark: #1a1a1a;
  --color-black: #000000;

  /* Typography */
  --font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen';
  --font-size-h1: 48px;
  --font-size-h2: 36px;
  --font-size-h3: 28px;
  --font-size-h4: 20px;
  --font-size-body: 16px;
  --font-size-small: 14px;
  --font-weight-regular: 400;
  --font-weight-medium: 600;
  --font-weight-bold: 700;
  --line-height-tight: 1.2;
  --line-height-normal: 1.5;
  --line-height-relaxed: 1.6;

  /* Spacing */
  --spacing-xs: 4px;
  --spacing-sm: 8px;
  --spacing-md: 16px;
  --spacing-lg: 24px;
  --spacing-xl: 32px;

  /* Border Radius */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-full: 9999px;
}`;
    return css;
}
/* ---------- MCP SERVER ---------- */
const server = new Server({
    name: "figma-dev-server",
    version: "1.0.0"
});
/* ---------- TOOL HANDLERS ---------- */
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "get_figma_dev_data",
                description: "Extract structured dev data from Figma file URL",
                inputSchema: {
                    type: "object",
                    properties: {
                        url: {
                            type: "string",
                            description: "Figma file URL"
                        }
                    },
                    required: ["url"]
                }
            }
        ]
    };
});
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name === "get_figma_dev_data") {
        const url = request.params.arguments.url;
        const fileKey = extractFileKey(url);
        if (!fileKey) {
            throw new Error("Invalid Figma URL");
        }
        const figmaData = await getFigmaFile(fileKey);
        const devModel = transformToDevModel(figmaData);
        const markdown = generateMarkdown(devModel);
        const themeConfig = generateThemeConfig(devModel);
        const componentSpec = generateComponentSpec(devModel);
        const cssVariables = generateCSSVariables(devModel);
        const output = `DESIGN SYSTEM EXPORT\n\nDOCUMENTATION:\n${markdown}\n\nTHEME CONFIG:\n${themeConfig}\n\nCOMPONENT SPECS:\n${componentSpec}\n\nCSS VARIABLES:\n${cssVariables}`;
        return {
            content: [
                {
                    type: "text",
                    text: output
                }
            ]
        };
    }
    throw new Error(`Unknown tool: ${request.params.name}`);
});
/* ---------- TRANSPORT ---------- */
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
}
main().catch(console.error);
//# sourceMappingURL=server.js.map