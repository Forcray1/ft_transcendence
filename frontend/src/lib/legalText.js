// Style shared by the legal pages (Privacy Policy, Terms of Service).
// Long text page: the [&_x] classes style every x element inside the article,
// so the text of the pages stays plain HTML.
export const LEGAL_TEXT = [
  "mx-auto max-w-3xl leading-relaxed",
  "[&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-lilac",
  "[&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:marker:text-primary",
  "[&_a]:text-lilac [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-fg",
  "[&_code]:rounded [&_code]:bg-raised [&_code]:px-1.5 [&_code]:font-mono [&_code]:text-sm",
  "[&_table]:w-full [&_table]:border-collapse [&_table]:text-sm",
  "[&_th]:border-2 [&_th]:border-line [&_th]:bg-panel [&_th]:p-3 [&_th]:text-left [&_th]:align-top",
  "[&_td]:border-2 [&_td]:border-line [&_td]:p-3 [&_td]:text-left [&_td]:align-top",
].join(" ");
