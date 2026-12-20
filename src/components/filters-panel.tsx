/** Filters: a sidebar of buttons on wide screens; dropdowns (passed in) on phones and tablets. */
export function FiltersPanel({ children, dropdowns }: { children: React.ReactNode; dropdowns: React.ReactNode }) {
  return (
    <aside className="w-full lg:w-60" aria-label="Filters">
      {dropdowns}
      <div className="hidden flex-col gap-6 rounded-2xl border border-line bg-panel/90 p-5 backdrop-blur lg:flex">{children}</div>
    </aside>
  );
}
