"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Sparkles, Undo2 } from "lucide-react";
import { enhancePrompt, templates, type Template } from "../lib/prompt-enhancer";
import { pick, type Locale } from "../lib/routes";
import "./prompt-enhancer.css";

type Props={locale:Locale; prompt:string; limit:number; onApply:(text:string)=>void};

export function PromptEnhancer({locale,prompt,limit,onApply}:Props) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const [preview,setPreview]=useState<{source:string;template:Template}>();
  const [undo,setUndo]=useState<{original:string;applied:string;template:Template}>();
  const previous=undo?.applied===prompt?undo:undefined;
  return <div className="prompt-tools">
    <button className="field-action" type="button" aria-haspopup="dialog" disabled={!prompt.trim()}
      onClick={()=>setPreview({source:prompt,template:previous?.template??"photo"})}>
      <Sparkles size={15}/>{t("Enhance Prompt","تحسين الوصف")}
    </button>
    {previous && <button className="field-action" type="button" onClick={()=>{
      setUndo(undefined);
      onApply(previous.original);
    }}><Undo2 size={15}/>{t("Restore Original","استعادة الأصل")}</button>}
    {preview && preview.source===prompt && createPortal(
      <PromptPreview locale={locale} prompt={prompt} limit={limit} initial={preview.template} original={previous?.original}
        cancel={()=>setPreview(undefined)} onApply={(text,template)=>{
          setPreview(undefined);
          setUndo({original:previous?.original??prompt,applied:text,template});
          onApply(text);
        }}/>,document.body)}
  </div>;
}

function PromptPreview({locale,prompt,limit,initial,original,cancel,onApply}:Omit<Props,"onApply"> & {
  initial:Template; original?:string; cancel:()=>void; onApply:(text:string,template:Template)=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const title=useId();
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const [template,setTemplate]=useState(initial);
  const [draft,setDraft]=useState(()=>original===undefined?enhancePrompt(prompt,initial,locale,limit):prompt);
  const [edited,setEdited]=useState(()=>original!==undefined && enhancePrompt(original,initial,locale,limit)!==prompt);
  const tooLong=draft.length>limit;
  useEffect(()=>{
    const node=dialog.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog className="prompt-preview" ref={dialog} aria-labelledby={title} dir={locale==="ar"?"rtl":"ltr"}
    onCancel={cancel} onChange={e=>e.stopPropagation()}>
    <div className="prompt-sheet">
      <header>
        <small><Sparkles size={15}/>{t("Local rules · 0 credits","قواعد محلية · دون استهلاك رصيد")}</small>
        <h2 id={title}>{t("Enhance Prompt","تحسين الوصف")}</h2>
        <p>{t("Review the structure and any suggested direction before applying.",
          "راجع ترتيب الوصف وأي اقتراحات فنية قبل التطبيق.")}</p>
      </header>
      <label>{t("Template","القالب")}
        <select value={template} disabled={edited} onChange={e=>{
          const next=e.target.value as Template;
          setTemplate(next);
          setDraft(enhancePrompt(original??prompt,next,locale,limit));
        }}>
          {(Object.keys(templates) as Template[]).map(id=><option key={id} value={id}>{t(templates[id][0],templates[id][1])}</option>)}
        </select>
      </label>
      <label>{t("Editable preview","معاينة قابلة للتعديل")}
        <textarea dir="auto" rows={7} value={draft} aria-invalid={tooLong} onChange={e=>{
          setDraft(e.target.value);
          setEdited(true);
        }}/>
      </label>
      <div className="prompt-count">
        <span role="status">{tooLong?t("Shorten the preview before applying.","اختصر النص قبل التطبيق."):
          edited?t("Manual edits lock the template.","ثُبّت القالب لحماية تعديلاتك."):
          draft===prompt?t("Already organized.","الوصف مرتّب بالفعل."):""}</span>
        <bdi>{draft.length} / {limit}</bdi>
      </div>
      <footer>
        <button type="button" className="button secondary" onClick={cancel}>{t("Cancel","إلغاء")}</button>
        <button type="button" className="button primary" disabled={!draft.trim() || tooLong || draft===prompt}
          onClick={()=>onApply(draft,template)}>{t("Apply","تطبيق")}</button>
      </footer>
    </div>
  </dialog>;
}
