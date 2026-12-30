export default function ProtectedLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
      <div className="ios-glass rounded-3xl p-6">
        <div className="h-7 w-56 rounded-xl bg-slate-300/60" />
        <div className="mt-3 h-4 w-96 max-w-full rounded-lg bg-slate-200/70" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="ios-glass rounded-3xl p-5">
            <div className="h-3 w-24 rounded bg-slate-300/60" />
            <div className="mt-3 h-7 w-16 rounded-lg bg-slate-300/60" />
            <div className="mt-2 h-3 w-32 rounded bg-slate-200/70" />
          </div>
        ))}
      </div>

      <div className="ios-glass rounded-3xl p-6">
        <div className="h-5 w-48 rounded-lg bg-slate-300/60" />
        <div className="mt-4 space-y-3">
          <div className="h-10 w-full rounded-xl bg-slate-200/70" />
          <div className="h-10 w-full rounded-xl bg-slate-200/70" />
          <div className="h-10 w-full rounded-xl bg-slate-200/70" />
        </div>
      </div>
    </div>
  );
}
