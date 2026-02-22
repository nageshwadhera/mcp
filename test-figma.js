import fetch from 'node-fetch';
import fs from 'fs';
import { config } from 'dotenv';

config();

const FIGMA_URL = 'https://www.figma.com/design/Z4qdTcfwHwL0be34LJCiOj/Positivus-Landing-Page-Design--Community-?node-id=330-762&t=etV3P5LvAUIHxy4v-0';
const FIGMA_TOKEN = process.env.FIGMA_TOKEN;

if (!FIGMA_TOKEN) {
  console.error('❌ FIGMA_TOKEN not found in environment');
  process.exit(1);
}

// Extract file key from URL
function extractFileKey(url) {
  let match = url.match(/\/design\/([a-zA-Z0-9]+)/);
  if (match && match[1]) return match[1];
  match = url.match(/\/file\/([a-zA-Z0-9]+)/);
  if (match && match[1]) return match[1];
  return null;
}

// Get Figma file data with retry logic
async function getFigmaFile(fileKey, retries = 5, delay = 5000) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`https://api.figma.com/v1/files/${fileKey}`, {
        headers: { "X-Figma-Token": FIGMA_TOKEN }
      });
      if (res.status === 429) {
        if (i < retries - 1) {
          const wait = delay * Math.pow(2, i);
          console.log(`⏳ Rate limited. Retrying in ${(wait/1000).toFixed(1)}s...`);
          await new Promise(resolve => setTimeout(resolve, wait));
          continue;
        }
      }
      if (!res.ok) throw new Error(`Figma API Error: ${res.status}`);
      return await res.json();
    } catch (error) {
      if (i === retries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i)));
    }
  }
}

// Transform to dev model
function transformToDevModel(figmaData) {
  return {
    fileName: figmaData.name,
    tokens: {
      colors: figmaData.styles
        ? Object.values(figmaData.styles)
            .filter((s) => s.styleType === "FILL")
            .map(s => ({ name: s.name, key: s.key }))
        : [],
      text: figmaData.styles
        ? Object.values(figmaData.styles)
            .filter((s) => s.styleType === "TEXT")
            .map(s => ({ name: s.name, key: s.key }))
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

// Generate markdown
function generateMarkdown(devModel) {
  const date = new Date().toLocaleDateString();
  let md = `# ${devModel.fileName}\n\n**Generated:** ${date}\n\n---\n\n`;

  md += `## 🏗️ Architecture\n\n### Overview\nThis design system includes:\n`;
  md += `- **${devModel.tokens.colors.length}** Color Styles\n`;
  md += `- **${devModel.tokens.text.length}** Typography Styles\n`;
  md += `- **${devModel.components.length}** Components\n\n`;

  md += `## 🎨 Colors\n\n`;
  if (devModel.tokens.colors.length > 0) {
    md += `| Color Name | Key |\n|---|---|\n`;
    devModel.tokens.colors.forEach((color) => {
      md += `| ${color.name} | \`${color.key}\` |\n`;
    });
  } else {
    md += `No color styles found.\n`;
  }
  md += `\n`;

  md += `## 📝 Typography\n\n`;
  if (devModel.tokens.text.length > 0) {
    md += `| Style Name | Key |\n|---|---|\n`;
    devModel.tokens.text.forEach((text) => {
      md += `| ${text.name} | \`${text.key}\` |\n`;
    });
  } else {
    md += `No typography styles found.\n`;
  }
  md += `\n`;

  md += `## 🧩 Components\n\n`;
  if (devModel.components.length > 0) {
    const grouped = {};
    devModel.components.forEach((comp) => {
      const category = comp.name.split('=')[0] || 'Other';
      if (!grouped[category]) grouped[category] = [];
      grouped[category].push(comp);
    });

    Object.keys(grouped).sort().forEach((category) => {
      const items = grouped[category];
      if (items) {
        md += `### ${category}\n\n| Component | Description |\n|---|---|\n`;
        items.forEach((comp) => {
          md += `| ${comp.name} | ${comp.description || '—'} |\n`;
        });
        md += `\n`;
      }
    });
  } else {
    md += `No components found.\n`;
  }

  md += `---\n\n**Last Updated:** ${date}\n`;
  return md;
}

// Generate theme config
function generateThemeConfig(devModel) {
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
      fontFamily: '"Segoe UI", "Roboto", "Oxygen", "Ubuntu", "Cantarell"',
      h1: { fontSize: '48px', fontWeight: 700, lineHeight: 1.2 },
      h2: { fontSize: '36px', fontWeight: 700, lineHeight: 1.3 },
      h3: { fontSize: '28px', fontWeight: 600, lineHeight: 1.4 },
      h4: { fontSize: '20px', fontWeight: 600, lineHeight: 1.5 },
      body1: { fontSize: '16px', fontWeight: 400, lineHeight: 1.6 },
      body2: { fontSize: '14px', fontWeight: 400, lineHeight: 1.5 }
    }
  };

  return `// Material UI Theme Configuration - Auto-generated
export const designTheme = ${JSON.stringify(theme, null, 2)};

export const colors = {
  green: '${colorMap['Green']}',
  grey: '${colorMap['Grey']}',
  dark: '${colorMap['Dark']}',
  black: '${colorMap['Black']}'
};

export const typography = {
  h1: { fontSize: '48px', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '36px', fontWeight: 700, lineHeight: 1.3 },
  h3: { fontSize: '28px', fontWeight: 600, lineHeight: 1.4 },
  h4: { fontSize: '20px', fontWeight: 600, lineHeight: 1.5 },
  body1: { fontSize: '16px', fontWeight: 400, lineHeight: 1.6 },
  body2: { fontSize: '14px', fontWeight: 400, lineHeight: 1.5 }
};
`;
}

// Generate component specs
function generateComponentSpec(devModel) {
  const componentGroups = {};
  devModel.components.forEach((comp) => {
    const category = comp.name.split('=')[0] || 'Other';
    if (!componentGroups[category]) componentGroups[category] = [];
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

// Generate CSS variables
function generateCSSVariables(devModel) {
  return `:root {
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
}
`;
}

async function main() {
  try {
    console.log('📥 Extracting file key from URL...');
    const fileKey = extractFileKey(FIGMA_URL);
    console.log(`✓ File Key: ${fileKey}`);

    console.log('\n🔄 Fetching Figma file data...');
    const figmaData = await getFigmaFile(fileKey);
    console.log(`✓ Retrieved file: ${figmaData.name}`);

    console.log('\n🎨 Transforming to dev model...');
    const devModel = transformToDevModel(figmaData);

    console.log('\n📝 Generating files...');
    const markdown = generateMarkdown(devModel);
    const themeConfig = generateThemeConfig(devModel);
    const componentSpec = generateComponentSpec(devModel);
    const cssVariables = generateCSSVariables(devModel);

    console.log('\n💾 Writing files...');
    const baseName = devModel.fileName.replace(/\s+/g, '-').toLowerCase();
    
    fs.writeFileSync(`${baseName}.md`, markdown);
    console.log(`✓ Saved: ${baseName}.md`);
    
    fs.writeFileSync(`theme.config.js`, themeConfig);
    console.log(`✓ Saved: theme.config.js`);
    
    fs.writeFileSync(`components.spec.js`, componentSpec);
    console.log(`✓ Saved: components.spec.js`);
    
    fs.writeFileSync(`design-tokens.css`, cssVariables);
    console.log(`✓ Saved: design-tokens.css`);

    console.log('\n✅ All files generated successfully!');
    console.log('\n📚 Files created:');
    console.log(`   • ${baseName}.md - Design documentation`);
    console.log(`   • theme.config.js - Theme configuration for Material UI`);
    console.log(`   • components.spec.js - Component specifications`);
    console.log(`   • design-tokens.css - CSS variables`);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
