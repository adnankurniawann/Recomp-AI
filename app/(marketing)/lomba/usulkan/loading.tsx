export default function SuggestCompetitionLoading() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-col gap-2">
        <div className="h-3 w-16 animate-pulse rounded-sm bg-surface-2" />
        <div className="h-7 w-80 max-w-full animate-pulse rounded-md bg-surface-2" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="h-[32rem] animate-pulse rounded-xl bg-surface-2" />
        <div className="h-48 animate-pulse rounded-xl bg-surface-2" />
      </div>
    </main>
  );
}
