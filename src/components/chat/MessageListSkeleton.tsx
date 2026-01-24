import { cn } from '@/lib/utils';

/**
 * Skeleton loading state for message list during conversation switches
 */
export function MessageListSkeleton() {
  return (
    <div className="max-w-3xl mx-auto py-8 sm:py-12 space-y-8 sm:space-y-10 px-4 sm:px-6 animate-in fade-in duration-200">
      {/* User message skeleton */}
      <div className="flex justify-end">
        <div className="max-w-[75%]">
          <div className="h-12 w-64 rounded-2xl bg-foreground/[0.04] animate-pulse" />
        </div>
      </div>

      {/* Assistant message skeleton */}
      <div className="flex justify-start">
        <div className="w-full max-w-2xl space-y-3">
          <div className="h-4 w-24 rounded bg-white/[0.03] animate-pulse" />
          <div className="space-y-2">
            <div className="h-4 w-full rounded bg-white/[0.03] animate-pulse" />
            <div className="h-4 w-[90%] rounded bg-white/[0.03] animate-pulse" />
            <div className="h-4 w-[75%] rounded bg-white/[0.03] animate-pulse" />
          </div>
          <div className="space-y-2 pt-2">
            <div className="h-4 w-full rounded bg-white/[0.03] animate-pulse" />
            <div className="h-4 w-[85%] rounded bg-white/[0.03] animate-pulse" />
          </div>
        </div>
      </div>

      {/* Another user message */}
      <div className="flex justify-end">
        <div className="max-w-[75%]">
          <div className="h-10 w-48 rounded-2xl bg-foreground/[0.04] animate-pulse" />
        </div>
      </div>

      {/* Another assistant response */}
      <div className="flex justify-start">
        <div className="w-full max-w-2xl space-y-3">
          <div className="space-y-2">
            <div className="h-4 w-full rounded bg-white/[0.03] animate-pulse" />
            <div className="h-4 w-[95%] rounded bg-white/[0.03] animate-pulse" />
            <div className="h-4 w-[80%] rounded bg-white/[0.03] animate-pulse" />
            <div className="h-4 w-[70%] rounded bg-white/[0.03] animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
