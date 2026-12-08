# Play Chess Online for Free with Friends & Family

## Mission
Create implementation-ready, token-driven UI guidance for Play Chess Online for Free with Friends & Family that is optimized for consistency, accessibility, and fast delivery across dashboard web app.

## Brand
- Product/brand: Play Chess Online for Free with Friends & Family
- URL: https://www.chess.com/play
- Audience: authenticated users and operators
- Product surface: dashboard web app

## Style Foundations
- Visual style: minimal, utility-first, accessibility-prioritized
- Main font style: `font.family.primary=-apple-system`, `font.family.stack=-apple-system, BlinkMacSystemFont, Segoe UI, system-ui, Helvetica, Arial, sans-serif`, `font.size.base=14px`, `font.weight.base=600`, `font.lineHeight.base=15.9992px`
- Typography scale: `font.size.xs=14px`, `font.size.sm=31px`
- Color palette: `color.text.primary=#ffffff`, `color.text.secondary=#312e2b`, `color.surface.base=#000000`, `color.surface.muted=#302e2b`
- Spacing scale: `space.1=4px`, `space.2=8px`, `space.3=12px`, `space.4=16px`, `space.5=24px`, `space.6=182px`
- Radius/shadow/motion tokens: `radius.xs=5px`, `radius.sm=10px` | `shadow.1=rgba(255, 255, 255, 0.08) 0px 1px 0px 0px inset, rgba(0, 0, 0, 0.14) 0px 1px 2px 0px, rgba(0, 0, 0, 0.1) 0px 2px 4px 0px`, `shadow.2=color(srgb 0.698039 0.878431 0.407843 / 0.4) 0px 1px 0px 0px inset, rgb(69, 117, 60) 0px -1px 0px 0px inset, color(srgb 0.698039 0.878431 0.407843 / 0.5) 0px 2px 4px 0px inset, color(srgb 0.270588 0.458824 0.235294 / 0.5) 0px -2px 4px 0px inset, rgba(0, 0, 0, 0.14) 0px 1px 2px 0px, rgba(0, 0, 0, 0.1) 0px 2px 4px 0px` | `motion.duration.instant=300ms`

## Accessibility
- Target: WCAG 2.2 AA
- Keyboard-first interactions required.
- Focus-visible rules required.
- Contrast constraints required.

## Writing Tone
Concise, confident, implementation-focused.

## Rules: Do
- Use semantic tokens, not raw hex values, in component guidance.
- Every component must define states for default, hover, focus-visible, active, disabled, loading, and error.
- Component behavior should specify responsive and edge-case handling.
- Interactive components must document keyboard, pointer, and touch behavior.
- Accessibility acceptance criteria must be testable in implementation.

## Rules: Don't
- Do not allow low-contrast text or hidden focus indicators.
- Do not introduce one-off spacing or typography exceptions.
- Do not use ambiguous labels or non-descriptive actions.
- Do not ship component guidance without explicit state rules.

## Guideline Authoring Workflow
1. Restate design intent in one sentence.
2. Define foundations and semantic tokens.
3. Define component anatomy, variants, interactions, and state behavior.
4. Add accessibility acceptance criteria with pass/fail checks.
5. Add anti-patterns, migration notes, and edge-case handling.
6. End with a QA checklist.

## Required Output Structure
- Context and goals.
- Design tokens and foundations.
- Component-level rules (anatomy, variants, states, responsive behavior).
- Accessibility requirements and testable acceptance criteria.
- Content and tone standards with examples.
- Anti-patterns and prohibited implementations.
- QA checklist.

## Component Rule Expectations
- Include keyboard, pointer, and touch behavior.
- Include spacing and typography token requirements.
- Include long-content, overflow, and empty-state handling.
- Include known page component density: buttons (95), links (23), navigation (2).

- Extraction diagnostics: Low sample size: fewer than 30 visible elements were extracted. Limited typography variety detected; size scale may need manual refinement. Audience and product surface inference confidence is low; verify generated brand context.

## Quality Gates
- Every non-negotiable rule must use "must".
- Every recommendation should use "should".
- Every accessibility rule must be testable in implementation.
- Teams should prefer system consistency over local visual exceptions.
