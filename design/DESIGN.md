---
name: Organized Living
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#404847'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#707977'
  outline-variant: '#bfc8c6'
  surface-tint: '#346762'
  primary: '#30635e'
  on-primary: '#ffffff'
  primary-container: '#4a7c77'
  on-primary-container: '#eafffb'
  inverse-primary: '#9dd0ca'
  secondary: '#944a00'
  on-secondary: '#ffffff'
  secondary-container: '#fc8f34'
  on-secondary-container: '#663100'
  tertiary: '#005f91'
  on-tertiary: '#ffffff'
  tertiary-container: '#0079b7'
  on-tertiary-container: '#f8faff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#b8ede6'
  primary-fixed-dim: '#9dd0ca'
  on-primary-fixed: '#00201e'
  on-primary-fixed-variant: '#194f4a'
  secondary-fixed: '#ffdcc5'
  secondary-fixed-dim: '#ffb783'
  on-secondary-fixed: '#301400'
  on-secondary-fixed-variant: '#713700'
  tertiary-fixed: '#cce5ff'
  tertiary-fixed-dim: '#92ccff'
  on-tertiary-fixed: '#001d31'
  on-tertiary-fixed-variant: '#004b73'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: '1.2'
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: '1.4'
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '600'
    lineHeight: '1.5'
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: '1.4'
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: '1.4'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 16px
  margin-mobile: 16px
  margin-desktop: 48px
---

## Brand & Style

The design system is centered on the concept of "Mindful Utility." It targets homeowners and organizers who seek a frictionless, calming experience while managing the chaos of household inventory. The brand personality is dependable, soft-spoken, and highly efficient—moving away from the frantic nature of "to-do" lists toward a serene "state of the home."

The visual style is **Modern/Corporate** with a **Tactile** softness. It prioritizes clarity and breathing room (whitespace), ensuring that even a dense list of 50 pantry items feels manageable. By using a muted, nature-inspired primary palette and soft-edged components, the UI transforms a chore into a moment of organized satisfaction.

## Colors

The palette uses a muted Teal/Sage (`#4A7C77`) as the grounding primary color to evoke a sense of calm and cleanliness. 

- **Categorical Accents:** Amber (`#E67E22`) is reserved for food/pantry items to stimulate appetite and warmth, while Soft Cyan (`#3498DB`) is used for cleaning and maintenance items to feel fresh and clinical.
- **Semantic Feedback:** High-saturation tones are avoided; instead, we use softened versions of Red and Green to communicate stock status without causing user anxiety.
- **Neutrals:** We utilize a "Cool Gray" scale with a slight teal tint to ensure the UI feels cohesive rather than sterile.

## Typography

This design system utilizes **Inter** for its exceptional legibility and neutral, modern character. 

- **Hierarchy:** We use tight tracking and bold weights for large titles to create a strong "anchor" for pages.
- **Readability:** Body text is set with generous line height (1.5) to prevent eye strain during long inventory audits.
- **Item Names:** Inventory items use `body-lg` (16px Bold) to ensure the primary object of interest is immediately scannable.
- **Meta-data:** Expiration dates, categories, and locations use `label-md` in a secondary neutral color to maintain clear information architecture.

## Layout & Spacing

The layout follows a **Fixed-Width Container** model on desktop and a **Fluid** model on mobile. 

- **Grid:** A 12-column grid is used for desktop (max-width: 1200px). On mobile, a single-column stack is preferred for inventory lists, switching to a 2-column grid for "category tiles."
- **Rhythm:** An 8pt spatial system governs all margins and padding. 
- **Adaptation:**
  - **Mobile:** Uses a bottom navigation bar for primary actions (Home, Scan, Add, Settings) to optimize for one-handed use.
  - **Desktop:** Transitions to a persistent left-hand sidebar for category navigation and global filters.

## Elevation & Depth

Depth in this design system is achieved through **Tonal Layering** and **Soft Ambient Shadows**. We avoid high-contrast shadows to maintain a "light" feel.

- **Level 0 (Base):** The page background (`background_light`).
- **Level 1 (Cards):** Inventory item cards use a white surface with a 1px border (`#E2E8F0`) and a very soft, diffused shadow (4px Blur, 2% Opacity).
- **Level 2 (Modals/Pickers):** Floating elements use a more pronounced shadow (12px Blur, 8% Opacity) to pull the user's focus forward.
- **Interactive States:** Buttons and interactive cards should appear to "lift" slightly on hover by increasing the shadow spread and reducing the border contrast.

## Shapes

The design system uses a **Rounded** shape language to reinforce the "friendly" and "approachable" brand personality. 

- **Standard Radius:** 0.5rem (8px) for small components like inputs and steppers.
- **Large Radius:** 1rem (16px) for inventory cards and container surfaces to create a soft, modern aesthetic.
- **Pill Shapes:** Used exclusively for "Status Chips" and "Quantity Steppers" to differentiate them from structural layout elements.

## Components

- **Inventory Cards:** These are high-fidelity containers. They must include a small image thumbnail (left), item name (top-bold), and a stock-level progress bar (bottom). The card background may have a subtle 5% tint of the category color (e.g., a faint orange tint for pantry).
- **Quantity Steppers:** Designed for touch. They feature a center numeric value flanked by large `-` and `+` buttons. The buttons should have a minimum tap target of 44x44px.
- **Stock Progress Bars:** A horizontal track showing current vs. ideal capacity. The bar color changes dynamically: Green (>50%), Amber (20-50%), Red (<20%).
- **Status Chips:** Small, rounded indicators for tags like "Low Stock," "Expired," or "Bulk." Use a semi-transparent background of the semantic color with high-contrast text.
- **Inputs:** Clean, outlined fields with 1px borders. When focused, the border transitions to the primary Teal color with a subtle 2px outer glow.
- **Buttons:** Primary buttons are solid Teal (`#4A7C77`) with white text. Secondary buttons use an outlined style.
