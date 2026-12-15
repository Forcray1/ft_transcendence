// Tailwind class lists shared by several components, so the same element looks
// the same everywhere. Change a look here, not in each component.
// Colors and fonts come from the design system in src/styles.css.

export const h1 = "font-display text-3xl text-fg";

// Card that holds a form or a block of content.
export const panel = "rounded-3xl border-2 border-line bg-panel p-6 sm:p-8";

// Buttons press down when clicked: the hard shadow shrinks and the button moves down.
const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-xl transition " +
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lilac " +
  "active:translate-y-[3px] disabled:pointer-events-none disabled:opacity-50";

// Main action of a screen: Play, Log in, Save...
export const button =
  `${buttonBase} h-12 px-6 bg-primary font-display text-white ` +
  "shadow-[0_5px_0_var(--color-primary-deep)] hover:brightness-110 " +
  "active:shadow-[0_2px_0_var(--color-primary-deep)]";

// Other actions: Join with code, Remove, Cancel...
export const buttonSecondary =
  `${buttonBase} h-12 px-5 border-2 border-line bg-panel font-medium text-fg ` +
  "shadow-[0_5px_0_var(--color-ink-deep)] hover:bg-raised " +
  "active:shadow-[0_2px_0_var(--color-ink-deep)]";

// Discreet action, without a frame, next to bigger buttons: Block on a profile.
export const buttonQuiet =
  `${buttonBase} h-12 px-3 text-sm font-medium text-muted hover:text-danger`;

// Smaller secondary button, for the navbar and tight rows.
export const buttonSmall =
  `${buttonBase} h-10 px-4 border-2 border-line bg-panel text-sm font-medium text-fg ` +
  "shadow-[0_4px_0_var(--color-ink-deep)] hover:bg-raised " +
  "active:shadow-[0_1px_0_var(--color-ink-deep)]";

// Smaller main action, for tight rows: Add, Accept...
export const buttonSmallPrimary =
  `${buttonBase} h-10 px-4 bg-primary text-sm font-medium text-white ` +
  "shadow-[0_4px_0_var(--color-primary-deep)] hover:brightness-110 " +
  "active:shadow-[0_1px_0_var(--color-primary-deep)]";

// Section title inside a page (below the h1).
export const h2 = "font-display text-xl text-fg";

// Text inputs and textareas.
export const input =
  "w-full rounded-xl border-2 border-line bg-ink-deep px-4 py-3 text-fg placeholder:text-muted " +
  "transition focus:border-primary focus:outline-none aria-invalid:border-danger";

// A label above its input; the label is styled from here.
export const field = "flex flex-col gap-2 [&>label]:text-sm [&>label]:font-medium [&>label]:text-muted";

export const link = "text-lilac underline underline-offset-4 hover:text-fg";

export const muted = "text-muted";

// Text of an error message (role="alert") and of a success message (role="status").
export const errorText = "text-danger";
export const successText = "text-success";

// Vertical stack of form fields.
export const form = "flex flex-col gap-5";
