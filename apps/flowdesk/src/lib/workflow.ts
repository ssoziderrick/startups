import { z } from "zod";

/** Shared (client + server) shapes for a workflow's fields and steps. */
export const fieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, "Field keys use lowercase letters, numbers and _ (e.g. full_name)."),
  label: z.string().trim().min(1, "Every field needs a label.").max(80),
  type: z.enum(["text", "email", "phone", "textarea", "number"]),
  required: z.boolean(),
});

const when = z.object({ field: z.string().max(40), equals: z.string().max(200) }).nullable();

export const stepSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("email"),
    to: z.string().trim().min(1, "Email steps need a recipient.").max(300),
    subject: z.string().trim().min(1, "Email steps need a subject.").max(200),
    body: z.string().max(5000),
    when,
  }),
  z.object({
    type: z.literal("webhook"),
    url: z.string().trim().min(1, "Webhook steps need a URL.").max(500),
    when,
  }),
  z.object({
    type: z.literal("task"),
    title: z.string().trim().min(1, "Task steps need a title.").max(200),
    details: z.string().max(2000),
    dueInDays: z.number().int().min(0).max(365).nullable(),
    when,
  }),
]);

export type Field = z.infer<typeof fieldSchema>;
export type Step = z.infer<typeof stepSchema>;
export type StepType = Step["type"];
export const STEP_LABEL: Record<StepType, string> = { email: "Send an email", webhook: "Send to a webhook", task: "Create a task" };

/** Replaces {{key}} with values from the submission. Unknown keys become empty. */
export function render(template: string, input: Record<string, string>) {
  return template.replace(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g, (_, k: string) => input[k] ?? "");
}
