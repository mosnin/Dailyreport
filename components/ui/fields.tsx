"use client";

import { Field } from "@cloudflare/kumo/primitives/field";
import type { ComponentProps } from "react";

export { Input } from "@cloudflare/kumo/primitives/input";
export { Form } from "@cloudflare/kumo/primitives/form";
export { Textarea } from "@cloudflare/kumo/components/input";

// Preserve native mobile option pickers, keyboard typeahead and FormData
// with Kumo's field primitive. Complex menus use the Kumo Select popup.
export function Picker({ value, defaultValue, ...props }: ComponentProps<"select">) {
  return <Field.Control value={value} defaultValue={defaultValue} render={<select {...props} />} />;
}
