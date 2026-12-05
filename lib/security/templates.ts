const ALLOWED_VARIABLES = [
  "student_name",
  "college_name",
  "campaign_name",
  "registration_link",
] as const;

export type TemplateVariableKey = (typeof ALLOWED_VARIABLES)[number];

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Safe fixed-token template substitution. Only replaces documented {{variables}}
 * without evaluating expressions or executing code.
 */
export function renderTextTemplate(
  template: string,
  variables: Partial<Record<TemplateVariableKey, string>>
): string {
  return template.replace(
    /\{\{\s*(student_name|college_name|campaign_name|registration_link)\s*\}\}/g,
    (_, key: TemplateVariableKey) => variables[key] ?? ""
  );
}

export function renderSafeEmailHtmlPreview(
  template: string,
  variables: Partial<Record<TemplateVariableKey, string>>
): string {
  const escapedVars: Partial<Record<TemplateVariableKey, string>> = {};
  for (const key of ALLOWED_VARIABLES) {
    if (variables[key] !== undefined) {
      escapedVars[key] = escapeHtml(variables[key] ?? "");
    }
  }
  const escapedTemplate = escapeHtml(template);
  const rendered = renderTextTemplate(escapedTemplate, escapedVars);
  return rendered.replace(/\r?\n/g, "<br />");
}
