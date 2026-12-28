export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="mb-8 flex gap-2" aria-label="Progress">
      {steps.map((step, index) => (
        <li key={step} aria-current={index === current ? "step" : undefined} className="flex-1">
          <div className={`h-1 rounded-full transition-colors ${index <= current ? "bg-accent" : "bg-line"}`} />
          <span className={`mt-2 block text-xs ${index === current ? "text-cream" : "text-muted"}`}>{step}</span>
        </li>
      ))}
    </ol>
  );
}
