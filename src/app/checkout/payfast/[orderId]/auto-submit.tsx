"use client";

import { useEffect, useRef } from "react";

/** Posts the signed form to PayFast as soon as the page loads. The button is a fallback. */
export function AutoSubmit({ action, fields }: { action: string; fields: [string, string][] }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.submit();
  }, []);
  return (
    <form ref={form} action={action} method="post">
      {fields.map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" className="btn-gold">Continue to PayFast</button>
    </form>
  );
}
