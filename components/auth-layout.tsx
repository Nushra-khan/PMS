import { ReactNode } from "react";
import { MessageSquareText, Target, TimerReset } from "lucide-react";

import { BrandMark } from "@/components/brand-mark";

// Shown to people who aren't signed in, so keep this to general product
// features: no names, tasks, dates or anything that looks like someone's data.
const features = [
  { icon: Target, title: "Goals", detail: "Set goals, get them approved and track progress." },
  { icon: MessageSquareText, title: "Reviews", detail: "Bring self reviews and manager feedback together." },
  { icon: TimerReset, title: "Probation check-ins", detail: "Keep each check-in and its feedback on track." }
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen bg-canvas text-ink lg:grid-cols-[1.05fr_1fr]">
      <section className="hidden bg-sidebar px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between lg:gap-10">
        <BrandMark />

        <div className="max-w-md">
          <h2 className="text-4xl font-semibold leading-tight">
            Reviews, goals and check-ins, without the chasing.
          </h2>
          <p className="mt-4 text-white/60">
            One place to set goals, share feedback and keep reviews moving.
          </p>

          <ul className="mt-10 divide-y divide-white/10 border-y border-white/10">
            {features.map(({ icon: Icon, title, detail }) => (
              <li key={title} className="flex items-center gap-4 py-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-canvas text-brand">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="mt-0.5 block text-sm text-white/60">{detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-white/40">For employees, managers and HR.</p>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <BrandMark tone="onLight" className="mb-8 lg:hidden" />
          {children}
        </div>
      </section>
    </main>
  );
}
