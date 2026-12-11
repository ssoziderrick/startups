"use client";
import { useActionState, useEffect, useRef } from "react";
import { saveArticle } from "@/app/actions";
import { Field, FormMessage, Input, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function ArticleForm({ assistantId, article }: { assistantId: string; article?: { id: string; title: string; content: string } }) {
  const [state, action] = useActionState(saveArticle, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && !article) ref.current?.reset(); }, [state, article]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="assistantId" value={assistantId} />
      {article && <input type="hidden" name="articleId" value={article.id} />}
      <Field label="Title / question"><Input name="title" defaultValue={article?.title} required maxLength={200} placeholder="What are your opening hours?" /></Field>
      <Field label="Answer"><Textarea name="content" defaultValue={article?.content} required rows={article ? 4 : 6} maxLength={20000} placeholder="We're open Monday to Saturday, 8am to 6pm…" /></Field>
      <FormMessage state={state} />
      <Submit variant={article ? "secondary" : "primary"} size={article ? "sm" : "md"} pending="Saving…">{article ? "Update article" : "Add article"}</Submit>
    </form>
  );
}
