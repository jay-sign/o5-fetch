import { Toaster as Sonner, toast } from "sonner";
import { CheckCircle2, XCircle, AlertTriangle, Info, Loader2 } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      position="bottom-center"
      offset={24}
      gap={8}
      visibleToasts={3}
      duration={3000}
      closeButton
      className="toaster group"
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "group flex items-center gap-3 w-auto max-w-md px-4 py-3 rounded-xl bg-foreground/[0.08] backdrop-blur-xl border border-foreground/[0.08] shadow-[0_8px_32px_-8px_rgba(0,0,0,0.4)]",
          title: "text-sm font-medium text-foreground/90 leading-tight",
          description: "text-xs text-foreground/60 leading-tight mt-0.5",
          actionButton:
            "text-xs font-medium text-primary hover:text-primary/80 transition-colors ml-2",
          cancelButton:
            "text-xs font-medium text-foreground/50 hover:text-foreground/70 transition-colors",
          closeButton:
            "!bg-transparent !border-0 !text-foreground/40 hover:!text-foreground/70 !p-0 !w-4 !h-4 !right-3 !top-1/2 !-translate-y-1/2",
          success: "!border-emerald-500/20 [&>svg]:text-emerald-400",
          error: "!border-red-500/20 [&>svg]:text-red-400",
          warning: "!border-amber-500/20 [&>svg]:text-amber-400",
          info: "!border-blue-500/20 [&>svg]:text-blue-400",
          loading: "!border-foreground/10 [&>svg]:text-foreground/50",
        },
      }}
      icons={{
        success: <CheckCircle2 className="w-4 h-4 shrink-0" />,
        error: <XCircle className="w-4 h-4 shrink-0" />,
        warning: <AlertTriangle className="w-4 h-4 shrink-0" />,
        info: <Info className="w-4 h-4 shrink-0" />,
        loading: <Loader2 className="w-4 h-4 shrink-0 animate-spin" />,
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
