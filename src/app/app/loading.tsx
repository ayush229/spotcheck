export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse px-4 pt-12 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-56 rounded-xl bg-fill-strong" />
      <div className="mt-8 space-y-3">
        {[0, 1, 2].map((n) => (
          <div key={n} className="h-24 rounded-3xl bg-fill" />
        ))}
      </div>
    </div>
  );
}
