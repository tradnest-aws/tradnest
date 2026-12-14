'use client';

import { useEffect } from 'react';

export function HtmlLangSetter({
  lang = "he-IL",
  dir = "rtl",
}: {
  lang?: string
  dir?: "rtl" | "ltr"
}) {
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = dir;
      document.body.dir = dir;
    }
  }, [lang, dir]);

  return null;
}
