"use client";

import type { ReactNode } from "react";

export default function ShowStepLink({ href, focus, className, children }: {
  href: string;
  focus?: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <a href={href} className={className} onClick={(event) => {
      if (!href.startsWith("#") || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const section = document.getElementById(href.slice(1));
      if (!section) return;

      event.preventDefault();
      for (let element: HTMLElement | null = section; element; element = element.parentElement) {
        if (element instanceof HTMLDetailsElement) element.open = true;
      }
      const target = (focus ? (section.matches(focus) ? section : section.querySelector<HTMLElement>(focus)) : null)
        ?? section.querySelector<HTMLElement>("summary");
      window.history.replaceState(window.history.state, "", href);
      (target ?? section).scrollIntoView({ block: "center" });
      target?.focus({ preventScroll: true });
    }}>{children}</a>
  );
}
