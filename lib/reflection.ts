export type CustomQuestion = { id: string; title: string };
export type CustomResponse = CustomQuestion & { answer: string };
export type ReportOptions = { focus: boolean; hidden: number[]; questions: CustomQuestion[] };

export const defaultReport: ReportOptions = { focus: false, hidden: [], questions: [] };
export const optionalLabels = [
  "People and goals",
  "Energy",
  "Open problems",
  "Problems solved",
  "Personal practice",
];
export const optionalIds = optionalLabels.map((_, i) => i + 2);

export function isQuestion(q: unknown): q is CustomQuestion {
  return (
    !!q &&
    typeof q === "object" &&
    "id" in q &&
    typeof q.id === "string" &&
    !!q.id &&
    "title" in q &&
    typeof q.title === "string" &&
    !!q.title.trim()
  );
}
export function customResponses(raw: unknown): CustomResponse[] {
  return Array.isArray(raw)
    ? raw.filter((r) => isQuestion(r) && "answer" in r && typeof r.answer === "string")
    : [];
}
export function readReportOptions(raw: Partial<ReportOptions> | null): ReportOptions {
  return {
    focus: raw?.focus === true,
    hidden: optionalIds.filter((id) => Array.isArray(raw?.hidden) && raw.hidden.includes(id)),
    questions: Array.isArray(raw?.questions) ? raw.questions.filter(isQuestion) : [],
  };
}
export function mergeQuestions(templates: CustomQuestion[], answers: CustomResponse[]) {
  const merged = new Map(templates.map((q) => [q.id, { ...q, answer: "" }]));
  for (const q of answers) if (q.answer.trim() || merged.has(q.id)) merged.set(q.id, q);
  return Array.from(merged.values());
}
