# ASTRA Design System

Celestial Night: #050915, #121d32, #e9ca90. Celestial Dawn: #f7f8fc, #fff, #79571d, #345889. Semantic CSS custom properties control backgrounds, text, focus, borders, spacing and shadows. Original World Tree and fruit assets remain unchanged. Tree frame blends the artwork without inversion. System typography, sticky header, mobile disclosure below 1200px, existing 3/2/1 gallery breakpoints. Reduced motion rules retained. WCAG 2.2 AA is a target, not certification; manual contrast and screen reader review pending.

Review fixes: focus uses theme tokens with explicit selector specificity (orb focus retains a dark halo and bright ring). Body-wide horizontal clipping removed; decorative ring constrained. Header height is observed to keep anchor clearance accurate. Browser bounds, touch, keyboard and 640px equivalent reflow checks supplement the six-view regression. Actual browser zoom and full WCAG audit are separate manual checks.
