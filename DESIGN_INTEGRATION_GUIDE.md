# 🎨 How the Codebase Understands the Design

## The Problem You Asked About

**How will the codebase understand how the UI is going to look?**

The answer is through **generated design tokens and configuration files** that bridge Figma and your application code!

---

## 📦 Generated Files Explained

### 1. **theme.config.js** - Material UI Theme
```javascript
import { designTheme } from './theme.config.js';
import { ThemeProvider, createTheme } from '@mui/material/styles';

const theme = createTheme(designTheme);

<ThemeProvider theme={theme}>
  <App />
</ThemeProvider>
```

**What it does:**
- Exports Material UI theme configuration
- Defines primary/secondary colors from Figma
- Sets typography (font sizes, weights, line heights)
- Makes colors available: `colors.green`, `colors.grey`, etc.

**How components use it:**
```jsx
const Button = styled('button')(({ theme }) => ({
  backgroundColor: theme.palette.primary.main,  // Green #00B74A
  fontSize: theme.typography.h4.fontSize,        // 20px
}));
```

---

### 2. **design-tokens.css** - CSS Variables
```css
:root {
  --color-green: #00B74A;
  --color-grey: #999999;
  --font-size-h1: 48px;
  --spacing-md: 16px;
  --radius-md: 8px;
}
```

**What it does:**
- Exports design tokens as CSS variables
- Can be used directly in CSS/SCSS

**How components use it:**
```css
.button {
  background-color: var(--color-green);
  padding: var(--spacing-md) var(--spacing-lg);
  border-radius: var(--radius-md);
  font-size: var(--font-size-body);
}
```

---

### 3. **components.spec.js** - Component Variants
```javascript
export const componentSpecs = {
  company: {
    name: 'Company',
    variants: [
      { name: 'Amazon', fullName: 'Company=Amazon' },
      { name: 'Dribbble', fullName: 'Company=Dribbble' },
      // ... 38 component variants
    ]
  },
  property1: {
    name: 'Property 1',
    variants: [
      { name: 'ButtonPrimary', fullName: 'Property 1=Button primary' },
      { name: 'ButtonSecondary', fullName: 'Property 1=Button secondary' },
      // ...
    ]
  }
}
```

**What it does:**
- Lists all available components and their variants
- Provides specifications for each component

**How components use it:**
```javascript
import { componentSpecs } from './components.spec.js';

// Get all available button variants
const buttonVariants = componentSpecs.property1.variants;
// Output: Array of button styles (primary, secondary, tertiary)

// Render a button based on spec
buttonVariants.forEach(variant => {
  console.log(`Available: ${variant.name}`);
});
```

---

### 4. **positivus-landing-page-design-(community).md** - Design Documentation
Markdown file with:
- Architecture overview
- Color palette with keys
- Typography styles
- Component list grouped by category

**Use case:** Designer/developer reference for building UI

---

## 🔄 The Complete Flow

```
Figma Design File
       ↓
 Figma API
       ↓
  Extract:
  • Colors (#00B74A, #999999, etc.)
  • Typography (h1: 48px, h2: 36px, etc.)
  • Components (Button, Icons, Company logos, etc.)
       ↓
Generate Code Files:
  • theme.config.js      (Material UI config)
  • design-tokens.css    (CSS variables)
  • components.spec.js   (Component specs)
  • design.md           (Documentation)
       ↓
Your React/Next.js App
       ↓
Codebase knows:
  ✓ All colors available
  ✓ Font sizes and weights
  ✓ Spacing scale
  ✓ Component variants
  ✓ Border radius values
```

---

## 💻 Practical Example: Building a Button

**From Figma:** Button component with variants (primary, secondary, tertiary)

**Generated spec:**
```javascript
property1: {
  variants: [
    { name: 'ButtonPrimary', fullName: 'Property 1=Button primary' },
    { name: 'ButtonSecondary', fullName: 'Property 1=Button secondary' },
    { name: 'ButtonTertiary', fullName: 'Property 1=Button tertiary' }
  ]
}
```

**Your component code:**
```jsx
import { useTheme } from '@mui/material/styles';
import { componentSpecs } from '@/design/components.spec.js';

const Button = ({ variant = 'primary', children }) => {
  const theme = useTheme();
  
  const getButtonStyle = (variant) => {
    // variant comes from componentSpecs.property1.variants
    switch(variant) {
      case 'primary':
        return {
          backgroundColor: theme.palette.primary.main,     // #00B74A
          color: theme.palette.common.white,
          fontSize: theme.typography.body1.fontSize,       // 16px
          padding: `${theme.spacing(1.5)} ${theme.spacing(3)}`,
        };
      case 'secondary':
        return {
          backgroundColor: theme.palette.secondary.main,   // #999999
          // ...
        };
      default:
        return {};
    }
  };

  return (
    <button style={getButtonStyle(variant)}>
      {children}
    </button>
  );
};
```

---

## 🚀 How to Use in Your Project

### Option 1: Copy Files Directly
```bash
# In your Next.js project
cp figma-mcp/*.js src/design/
cp figma-mcp/*.css src/design/
```

### Option 2: Import from MCP Server
```javascript
// The MCP server provides this data programmatically
import { get_figma_dev_data } from 'mcp-server';

const designData = await get_figma_dev_data(figmaUrl);
// Returns all generated code and specs
```

### Option 3: Auto-update on Design Changes
```bash
# Re-run generation when Figma changes
npm run sync-figma-design
# Regenerates all files from Figma
```

---

## ✅ Summary

The codebase now understands the design through:

| File | Purpose | Usage |
|------|---------|-------|
| **theme.config.js** | Material UI theme | Wrap app with ThemeProvider |
| **design-tokens.css** | CSS variables | Use in CSS/SCSS |
| **components.spec.js** | Component registry | Reference available components |
| **design.md** | Documentation | Designer/dev reference |

**Result:** Your application **looks exactly like the Figma design** because all colors, fonts, spacing, and components are defined in code! 🎯

