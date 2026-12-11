"use client";
import { useActionState, useState } from "react";
import { saveWorkflow } from "@/app/actions";
import { Field as FieldBox, FormMessage, Input, Select, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { STEP_LABEL, type Field, type Step, type StepType } from "@/lib/workflow";

type Init = { id: string; name: string; trigger: "form" | "webhook"; thankYou: string; fields: Field[]; steps: Step[] };
const NEW_STEP: Record<StepType, Step> = {
  email: { type: "email", to: "", subject: "", body: "", when: null },
  webhook: { type: "webhook", url: "https://", when: null },
  task: { type: "task", title: "Follow up with {{name}}", details: "", dueInDays: 1, when: null },
};
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "f_$1").slice(0, 40) || "field";
const small = "h-9 text-sm";

export function WorkflowEditor({ wf }: { wf: Init }) {
  const [state, action] = useActionState(saveWorkflow, undefined);
  const [fields, setFields] = useState<Field[]>(wf.fields);
  const [steps, setSteps] = useState<Step[]>(wf.steps);
  const setField = (i: number, p: Partial<Field>) => setFields((fs) => fs.map((f, j) => (j === i ? { ...f, ...p } : f)));
  const setStep = (i: number, p: Partial<Step>) => setSteps((ss) => ss.map((s, j) => (j === i ? ({ ...s, ...p } as Step) : s)));
  const move = (i: number, by: number) => setSteps((ss) => { const n = [...ss]; const [x] = n.splice(i, 1); n.splice(i + by, 0, x); return n; });
  const vars = wf.trigger === "form" ? fields.map((f) => `{{${f.key}}}`).join(" ") : "{{any_field_you_send}}";

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="id" value={wf.id} />
      <input type="hidden" name="fields" value={JSON.stringify(fields)} />
      <input type="hidden" name="steps" value={JSON.stringify(steps)} />
      <FieldBox label="Workflow name"><Input name="name" required maxLength={100} defaultValue={wf.name} /></FieldBox>

      {wf.trigger === "form" && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Form fields</h3>
          {fields.map((f, i) => (
            <div key={i} className="grid grid-cols-[1fr_7rem_auto_auto] gap-2 items-center">
              <Input aria-label="Field label" className={small} value={f.label} onChange={(e) => setField(i, { label: e.target.value, ...(wf.fields[i]?.key === f.key && wf.fields.length > i ? {} : { key: slug(e.target.value) }) })} />
              <Select aria-label="Field type" className={small} value={f.type} onChange={(e) => setField(i, { type: e.target.value as Field["type"] })}>
                <option value="text">Text</option><option value="email">Email</option><option value="phone">Phone</option><option value="number">Number</option><option value="textarea">Long text</option>
              </Select>
              <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={f.required} onChange={(e) => setField(i, { required: e.target.checked })} className="accent-brand" />Required</label>
              <button type="button" aria-label="Remove field" onClick={() => setFields((fs) => fs.filter((_, j) => j !== i))} className="text-ink-3 hover:text-down px-1">✕</button>
              <span className="col-span-4 -mt-1 text-xs text-ink-3 num">{`{{${f.key}}}`}</span>
            </div>
          ))}
          <button type="button" className="text-sm text-brand underline" onClick={() => setFields((fs) => [...fs, { key: `field_${fs.length + 1}`, label: "New field", type: "text", required: false }])}>+ Add field</button>
          <FieldBox label="Message after sending"><Input name="thankYou" maxLength={500} defaultValue={wf.thankYou} /></FieldBox>
        </section>
      )}
      {wf.trigger === "webhook" && <input type="hidden" name="thankYou" value={wf.thankYou} />}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Then do this</h3>
        <p className="text-xs text-ink-3">Use these anywhere below: <span className="num">{vars}</span></p>
        {steps.map((st, i) => (
          <div key={i} className="rounded-lg border border-line p-4 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium">{i + 1}. {STEP_LABEL[st.type]}</span>
              <span className="flex gap-1 text-ink-3">
                <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="px-1 disabled:opacity-30">↑</button>
                <button type="button" aria-label="Move down" disabled={i === steps.length - 1} onClick={() => move(i, 1)} className="px-1 disabled:opacity-30">↓</button>
                <button type="button" aria-label="Remove step" onClick={() => setSteps((ss) => ss.filter((_, j) => j !== i))} className="px-1 hover:text-down">✕</button>
              </span>
            </div>
            {st.type === "email" && (<>
              <FieldBox label="To" hint="An address, or a field like {{email}} to reply to the sender. Up to 5, comma-separated."><Input className={small} value={st.to} onChange={(e) => setStep(i, { to: e.target.value })} /></FieldBox>
              <FieldBox label="Subject"><Input className={small} value={st.subject} onChange={(e) => setStep(i, { subject: e.target.value })} /></FieldBox>
              <FieldBox label="Message"><Textarea rows={4} value={st.body} onChange={(e) => setStep(i, { body: e.target.value })} /></FieldBox>
            </>)}
            {st.type === "webhook" && (
              <FieldBox label="Send the data to (URL)" hint="We POST JSON: {workflow, run, data}. Public https addresses only."><Input className={small} value={st.url} onChange={(e) => setStep(i, { url: e.target.value })} /></FieldBox>
            )}
            {st.type === "task" && (<>
              <FieldBox label="Task"><Input className={small} value={st.title} onChange={(e) => setStep(i, { title: e.target.value })} /></FieldBox>
              <div className="grid grid-cols-[1fr_8rem] gap-2">
                <FieldBox label="Details"><Input className={small} value={st.details} onChange={(e) => setStep(i, { details: e.target.value })} /></FieldBox>
                <FieldBox label="Due in (days)"><Input className={small} type="number" min={0} max={365} value={st.dueInDays ?? ""} onChange={(e) => setStep(i, { dueInDays: e.target.value === "" ? null : Number(e.target.value) })} /></FieldBox>
              </div>
            </>)}
            <label className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
              <input type="checkbox" className="accent-brand" checked={!!st.when} onChange={(e) => setStep(i, { when: e.target.checked ? { field: fields[0]?.key ?? "", equals: "" } : null })} />
              Only if
              {st.when && (<>
                <Input aria-label="Condition field" className="h-8 w-32 text-xs" value={st.when.field} onChange={(e) => setStep(i, { when: { field: e.target.value, equals: st.when!.equals } })} placeholder="field" />
                equals
                <Input aria-label="Condition value" className="h-8 w-32 text-xs" value={st.when.equals} onChange={(e) => setStep(i, { when: { field: st.when!.field, equals: e.target.value } })} placeholder="value" />
              </>)}
            </label>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          {(Object.keys(NEW_STEP) as StepType[]).map((t) => (
            <button key={t} type="button" disabled={steps.length >= 10} onClick={() => setSteps((ss) => [...ss, { ...NEW_STEP[t] }])} className="text-sm rounded-md border border-line-2 px-3 h-8 hover:bg-paper disabled:opacity-40">+ {STEP_LABEL[t]}</button>
          ))}
        </div>
      </section>
      <FormMessage state={state} />
      <Submit pending="Saving…">Save workflow</Submit>
    </form>
  );
}
